#!/usr/bin/env node
// Join test results with docs/features.yaml into okf-test-report.json.
//   node report.mjs --docs docs --go unit=unit.json --go envtest=envtest.json --junit kind=kind.xml [--mode warn|enforce]
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import yaml from 'js-yaml';
import { LEVELS, buildReport, checkFeatures, parseGo, parseJUnit, reportMarkdown } from './lib.mjs';

const { values: a } = parseArgs({ options: { docs: { type: 'string', default: 'docs' }, go: { type: 'string', multiple: true, default: [] }, junit: { type: 'string', multiple: true, default: [] }, out: { type: 'string', default: 'okf-test-report.json' }, mode: { type: 'string', default: 'enforce' } } });
if (!['warn', 'enforce'].includes(a.mode)) throw new Error(`--mode must be warn or enforce, not "${a.mode}"`);
let features, invalid;
try {
  features = yaml.load(fs.readFileSync(path.join(a.docs, 'features.yaml'), 'utf8'));
  invalid = checkFeatures(a.docs, features);
} catch (e) { invalid = [e.code === 'ENOENT' ? 'docs/features.yaml is missing' : `features.yaml: not valid YAML (${e.reason ?? e.message})`]; }
if (invalid.length) {
  for (const p of invalid) console.log(process.env.GITHUB_ACTIONS ? `::${a.mode === 'enforce' ? 'error' : 'warning'}::${p}` : `- ${p}`);
  console.log('no report written');
  process.exit(a.mode === 'enforce' ? 1 : 0);
}

const read = (kind, parse) => a[kind].map((spec) => {
  const [level, ...rest] = spec.split('='); const file = rest.join('=');
  if (!LEVELS.includes(level) || !file) throw new Error(`--${kind} expects <${LEVELS.join('|')}>=<file>, got "${spec}"`);
  const tests = parse(fs.readFileSync(file, 'utf8'));
  if (!tests.length) throw new Error(`${file} contains no test results`);
  return { level, tests };
});
const runs = [...read('go', parseGo), ...read('junit', parseJUnit)];
if (!runs.length) throw new Error('no result files given');

const e = process.env;
const report = buildReport(features, runs, {
  ...(e.GITHUB_SHA ? { commit: e.GITHUB_SHA } : {}),
  ...(e.GITHUB_RUN_ID ? { run: `${e.GITHUB_SERVER_URL}/${e.GITHUB_REPOSITORY}/actions/runs/${e.GITHUB_RUN_ID}` } : {}),
});
fs.writeFileSync(a.out, JSON.stringify(report, null, 2) + '\n');
const md = reportMarkdown(report, features);
if (e.GITHUB_STEP_SUMMARY) fs.appendFileSync(e.GITHUB_STEP_SUMMARY, md + '\n');
console.log(md);
const problems = report.untested.length + report.unknown.length;
if (problems && e.GITHUB_ACTIONS) console.log(`::${a.mode === 'enforce' ? 'error' : 'warning'}::${report.untested.length} untested feature levels, ${report.unknown.length} unknown feature ids`);
process.exit(problems && a.mode === 'enforce' ? 1 : 0);
