#!/usr/bin/env node
// Check a component's docs/ bundle, and render its architecture diagram.
//   node check.mjs --docs path/to/docs [--rendered chart.yaml [--render-error error.txt]] [--mode warn|enforce]
//   node check.mjs --docs path/to/docs --render          (needs d2; writes docs/architecture.svg)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import yaml from 'js-yaml';
import { checkArchitecture, checkFeatures, checkPages, stampSvg, svgIsCurrent, toD2 } from './lib.mjs';

const { values: a } = parseArgs({ options: { docs: { type: 'string', default: 'docs' }, rendered: { type: 'string' }, 'render-error': { type: 'string' }, mode: { type: 'string', default: 'enforce' }, render: { type: 'boolean', default: false } } });
if (!['warn', 'enforce'].includes(a.mode)) throw new Error(`--mode must be warn or enforce, not "${a.mode}"`);
const file = (n) => path.join(a.docs, n);
const problems = [];
if (!fs.existsSync(a.docs)) { console.error(`${a.docs} does not exist`); process.exit(1); }
const load = (n) => { try { return yaml.load(fs.readFileSync(file(n), 'utf8')); } catch (e) { problems.push(`${n}: not valid YAML (${e.reason ?? e.message})`); return null; } };

problems.push(...checkPages(a.docs));
const renderError = a['render-error'] ? fs.readFileSync(a['render-error'], 'utf8').trim() : '';
if (renderError) problems.push(`the chart could not be rendered, so its images were not compared: ${renderError}`);
if (fs.existsSync(file('features.yaml'))) { const d = load('features.yaml'); if (d) problems.push(...checkFeatures(a.docs, d)); } else problems.push('docs/features.yaml is missing');
if (fs.existsSync(file('architecture.yaml'))) {
  const text = fs.readFileSync(file('architecture.yaml'), 'utf8');
  const d = load('architecture.yaml');
  const found = d ? checkArchitecture(d, a.rendered && !renderError ? fs.readFileSync(a.rendered, 'utf8') : undefined) : [];
  problems.push(...found);
  if (a.render) {
    if (!d || found.length) { console.error(found.join('\n')); console.error('fix architecture.yaml before rendering'); process.exit(1); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'okf-'));
    fs.writeFileSync(path.join(tmp, 'a.d2'), toD2(d));
    execFileSync('d2', [path.join(tmp, 'a.d2'), path.join(tmp, 'a.svg')], { stdio: 'inherit' });
    fs.writeFileSync(file('architecture.svg'), stampSvg(fs.readFileSync(path.join(tmp, 'a.svg'), 'utf8'), text));
    fs.rmSync(tmp, { recursive: true });
    console.log(`wrote ${file('architecture.svg')}`);
  } else if (!fs.existsSync(file('architecture.svg'))) problems.push('docs/architecture.svg is missing; render it from architecture.yaml');
  else if (!svgIsCurrent(fs.readFileSync(file('architecture.svg'), 'utf8'), text)) problems.push('docs/architecture.svg is out of date with architecture.yaml; render it again');
} else problems.push('docs/architecture.yaml is missing');

const gha = !!process.env.GITHUB_ACTIONS;
for (const p of problems) console.log(gha ? `::${a.mode === 'enforce' ? 'error' : 'warning'}::${p}` : `- ${p}`);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Docs bundle\n${problems.length ? problems.map((p) => `- ${p}`).join('\n') : 'No problems found.'}\n`);
console.log(problems.length ? `${problems.length} problem(s)` : 'docs bundle OK');
process.exit(problems.length && a.mode === 'enforce' ? 1 : 0);
