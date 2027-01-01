import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import { XMLParser } from 'fast-xml-parser';
import yaml from 'js-yaml';

const here = path.dirname(fileURLToPath(import.meta.url));
const ajv = new Ajv({ allErrors: true });
const schema = (n) => ajv.compile(JSON.parse(fs.readFileSync(path.join(here, 'schemas', `${n}.schema.json`), 'utf8')));
const validators = { features: schema('features'), architecture: schema('architecture') };

export const LEVELS = ['unit', 'envtest', 'browser', 'kind', 'live'];
const schemaErrors = (name, data) => (validators[name](data) ? [] : validators[name].errors.map((e) => `${name}.yaml${e.instancePath}: ${e.message}${e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ''}`));
const duplicates = (ids) => [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];

export function frontmatter(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const fm = yaml.load(m[1]);
  return fm && typeof fm === 'object' ? fm : null;
}

// ---------- pages
export function checkPages(docsDir) {
  const problems = [];
  if (!fs.existsSync(path.join(docsDir, 'index.md'))) problems.push('docs/index.md is missing');
  for (const rel of fs.readdirSync(docsDir, { recursive: true }).map(String).filter((f) => f.endsWith('.md')).sort()) {
    let fm;
    try { fm = frontmatter(fs.readFileSync(path.join(docsDir, rel), 'utf8')); } catch (e) { problems.push(`docs/${rel}: frontmatter is not valid YAML (${e.reason ?? e.message})`); continue; }
    if (!fm) { problems.push(`docs/${rel}: no frontmatter`); continue; }
    if (fm.publish === false) continue;
    for (const k of ['title', 'description']) if (typeof fm[k] !== 'string' || !fm[k].trim()) problems.push(`docs/${rel}: frontmatter needs "${k}"`);
  }
  return problems;
}

// ---------- features
export function checkFeatures(docsDir, data) {
  const problems = schemaErrors('features', data);
  if (problems.length) return problems;
  for (const id of duplicates(data.features.map((f) => f.id))) problems.push(`features.yaml: duplicate id "${id}"`);
  for (const f of data.features) if (f.doc && !fs.existsSync(path.join(docsDir, f.doc.split('#')[0]))) problems.push(`features.yaml: ${f.id}: doc "${f.doc}" does not exist in docs/`);
  for (const f of data.features) if (f.notCovered && !f.levels.length) problems.push(`features.yaml: ${f.id}: notCovered is for a partly tested feature; "levels: []" already says that nothing is tested`);
  return problems;
}

// ---------- architecture
export const imageRepo = (ref) => {
  const s = String(ref).split('@')[0];
  const slash = s.lastIndexOf('/');
  const colon = s.indexOf(':', slash + 1);
  return colon > -1 ? s.slice(0, colon) : s;
};

const WORKLOADS = { Deployment: 'deployment', StatefulSet: 'statefulset', DaemonSet: 'daemonset', Job: 'job', CronJob: 'cronjob' };
export function renderedImages(manifests) {
  const out = [];
  for (const doc of yaml.loadAll(manifests)) {
    if (!doc || !WORKLOADS[doc.kind]) continue;
    const pod = doc.kind === 'CronJob' ? doc.spec?.jobTemplate?.spec?.template?.spec : doc.spec?.template?.spec;
    for (const c of [...(pod?.initContainers ?? []), ...(pod?.containers ?? [])]) if (c.image) out.push({ workload: `${doc.kind}/${doc.metadata?.name}`, image: imageRepo(c.image) });
  }
  return out;
}

export function checkArchitecture(data, manifests) {
  const problems = schemaErrors('architecture', data);
  if (problems.length) return problems;
  const nodes = [...data.parts, ...(data.resources ?? []), ...(data.peers ?? [])].map((n) => n.id);
  for (const id of duplicates(nodes)) problems.push(`architecture.yaml: duplicate id "${id}"`);
  const known = new Set(nodes);
  const parts = new Set(data.parts.map((p) => p.id));
  for (const f of data.flows) for (const k of ['from', 'to']) if (!known.has(f[k])) problems.push(`architecture.yaml: flow "${f.label}": unknown ${k} "${f[k]}"`);
  for (const p of data.parts) if (p.spawnedBy && !parts.has(p.spawnedBy)) problems.push(`architecture.yaml: ${p.id}: spawnedBy "${p.spawnedBy}" is not a part`);
  if (manifests === undefined) return problems;
  const rendered = renderedImages(manifests);
  if (!rendered.length) problems.push('the rendered chart has no workloads, so images could not be compared');
  const declared = new Set(data.parts.map((p) => p.image && imageRepo(p.image)).filter(Boolean));
  for (const r of rendered) if (!declared.has(r.image)) problems.push(`${r.workload} runs ${r.image}, which is not a part in architecture.yaml`);
  const running = new Set(rendered.map((r) => r.image));
  if (rendered.length) for (const p of data.parts) if (p.image && !p.spawnedBy && !['library', 'cli'].includes(p.runs) && !running.has(imageRepo(p.image))) problems.push(`architecture.yaml: ${p.id}: ${p.image} is not in the rendered chart (add spawnedBy if a controller creates it)`);
  return problems;
}

const q = (s) => JSON.stringify(String(s)).replace(/\$/g, '\\$');
export function toD2(data) {
  const L = [
    'vars: { d2-config: { layout-engine: elk; pad: 24 } }',
    'direction: right',
    'classes: {',
    '  part: { style: { fill: "#FFFFFF"; stroke: "#9E00FF"; stroke-width: 2; font-color: "#141414"; border-radius: 8 } }',
    '  spawned: { style: { fill: "#FFFFFF"; stroke: "#9E00FF"; stroke-width: 2; stroke-dash: 4; font-color: "#141414"; border-radius: 8 } }',
    '  resource: { style: { fill: "#F7F6FB"; stroke: "#5E5873"; font-color: "#141414" } }',
    '  peer: { style: { fill: "#FFFFFF"; stroke: "#CBC6DD"; font-color: "#5E5873"; border-radius: 8 } }',
    '}',
    `component: ${q(data.title)} { style: { fill: "#FFFFFF"; stroke: "#E5E2F0"; font-color: "#141414" } }`,
  ];
  const at = {};
  for (const p of data.parts) { at[p.id] = `component.${p.id}`; L.push(`${at[p.id]}: ${q(p.name)} { class: ${p.spawnedBy ? 'spawned' : 'part'}${p.description ? `; tooltip: ${q(p.description)}` : ''} }`); }
  for (const r of data.resources ?? []) { at[r.id] = `component.${r.id}`; L.push(`${at[r.id]}: ${q(r.name)} { class: resource; shape: page }`); }
  for (const p of data.peers ?? []) { at[p.id] = `peer-${p.id}`; L.push(`${at[p.id]}: ${q(p.name)} { class: peer }`); }
  for (const p of data.parts) if (p.spawnedBy) L.push(`${at[p.spawnedBy]} -> ${at[p.id]}: "creates" { style: { stroke: "#5E5873"; stroke-dash: 4 } }`);
  for (const f of data.flows) L.push(`${at[f.from]} -> ${at[f.to]}: ${q(f.label)} { style: { stroke: "#5E5873" } }`);
  return L.join('\n') + '\n';
}

// The rendered SVG carries the hash of its model, so a stale diagram is detected without re-rendering.
export const modelHash = (yamlText) => crypto.createHash('sha256').update(yamlText.replace(/\r\n/g, '\n')).digest('hex');
export const stampSvg = (svg, yamlText) => `${svg.trimEnd()}\n<!-- okf-architecture-sha256: ${modelHash(yamlText)} -->\n`;
export const svgIsCurrent = (svg, yamlText) => svg.match(/okf-architecture-sha256: ([0-9a-f]{64})/)?.[1] === modelHash(yamlText);

// ---------- test results: each parser returns [{ name, result, features: [id] }]
export function parseGo(text) {
  const tests = new Map();
  for (const line of text.split('\n')) {
    if (!line.startsWith('{')) continue;
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (!e.Test) continue;
    const key = `${e.Package}\u0000${e.Test}`;
    if (!tests.has(key)) tests.set(key, { name: `${e.Package}.${e.Test}`, result: null, features: new Set() });
    const t = tests.get(key);
    if (e.Action === 'attr' && e.Key === 'okf-feature') t.features.add(e.Value);
    if (e.Action === 'output') for (const m of e.Output.matchAll(/okf-feature: ([a-z0-9-]+)/g)) t.features.add(m[1]);
    if (['pass', 'fail', 'skip'].includes(e.Action)) t.result = e.Action;
  }
  // A test that started but never ended (panic, timeout) is a failure.
  return [...tests.values()].map((t) => ({ ...t, result: t.result ?? 'fail', features: [...t.features] }));
}

export function parseJUnit(text) {
  const list = (x) => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
  const doc = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@' }).parse(text);
  const out = [];
  const walk = (suite, inherited) => {
    const here = [...inherited, ...tags(suite['@name'])];
    for (const c of list(suite.testcase)) {
      const props = list(c.properties?.property).filter((p) => p['@name'] === 'okf-feature').map((p) => p['@value']);
      out.push({
        name: `${c['@classname'] ?? suite['@name'] ?? ''} ${c['@name']}`.trim(),
        file: String(c['@classname'] ?? suite['@name'] ?? ''), // Vitest and Playwright write the test file here
        result: c.failure !== undefined || c.error !== undefined ? 'fail' : c.skipped !== undefined ? 'skip' : 'pass',
        features: [...new Set([...here, ...tags(c['@name']), ...tags(c['@classname']), ...props])],
      });
    }
    for (const s of list(suite.testsuite)) walk(s, here);
  };
  const tags = (s) => [...String(s ?? '').matchAll(/\[feature:([a-z0-9-]+)\]/g)].map((m) => m[1]);
  if (doc.testsuites) walk(doc.testsuites, []);
  for (const s of list(doc.testsuite)) walk(s, []);
  return out;
}

/**
 * Gives tests their features by file, for a component that doesn't tag its tests. `map` is {level: {feature id: [globs]}},
 * with paths from the root of the repo. Returns the globs that match no result: the file was moved, or didn't run.
 */
export function tagByFile(runs, map) {
  const unmatched = [];
  for (const [level, features] of Object.entries(map ?? {})) {
    if (!LEVELS.includes(level)) throw new Error(`"${level}" is not a level: use ${LEVELS.join(', ')}`);
    const tests = runs.filter((r) => r.level === level).flatMap((r) => r.tests.map((t) => ({ t, file: path.posix.join(r.folder ?? '', t.file ?? '') })));
    for (const [id, globs] of Object.entries(features ?? {})) for (const g of [globs].flat()) {
      const hit = tests.filter((x) => path.matchesGlob(x.file, g));
      if (!hit.length) unmatched.push(`${level}: ${id}: ${g}`);
      for (const { t } of hit) if (!t.features.includes(id)) t.features.push(id);
    }
  }
  return unmatched;
}

export function buildReport(features, runs, meta = {}) {
  const known = new Map(features.features.map((f) => [f.id, f]));
  const report = { schema: 1, component: features.component, ...meta, features: {}, unknown: [], untested: [] };
  for (const f of features.features) report.features[f.id] = { name: f.name, levels: {} };
  const unknown = new Set();
  for (const { level, tests } of runs) for (const t of tests) for (const id of t.features) {
    if (!known.has(id)) { unknown.add(id); continue; }
    const l = (report.features[id].levels[level] ??= { passed: 0, failed: 0, skipped: 0 });
    l[{ pass: 'passed', fail: 'failed', skip: 'skipped' }[t.result]]++;
  }
  report.unknown = [...unknown].sort();
  // A level counts as tested only if something ran: all-skipped is untested.
  for (const f of features.features) for (const level of f.levels) {
    const l = report.features[f.id].levels[level];
    if (!l || l.passed + l.failed === 0) report.untested.push({ feature: f.id, level });
  }
  return report;
}

export function reportMarkdown(report, features) {
  const noTests = features.features.filter((f) => !f.levels.length && !Object.keys(report.features[f.id].levels).length);
  const cell = (f, l) => { const x = report.features[f.id].levels[l]; if (!x) return f.levels.includes(l) ? '**not run**' : ''; return x.failed ? `**${x.failed} failed**, ${x.passed} passed` : x.passed ? `${x.passed} passed` : 'skipped'; };
  return [`### Feature tests: ${report.component}`, '', `| Feature | ${LEVELS.join(' | ')} |`, `|---|${LEVELS.map(() => '---').join('|')}|`,
    ...features.features.map((f) => `| ${f.name} (\`${f.id}\`) | ${LEVELS.map((l) => cell(f, l)).join(' | ')} |`), '',
    ...(noTests.length ? [`No tests yet: ${noTests.map((f) => `\`${f.id}\``).join(', ')}`, ''] : []),
    ...features.features.filter((f) => f.notCovered).map((f) => `- \`${f.id}\` is partly tested. Not covered: ${f.notCovered}`),
    ...(features.features.some((f) => f.notCovered) ? [''] : []),
    ...(report.untested.length ? [`Declared but not tested: ${report.untested.map((u) => `\`${u.feature}\` (${u.level})`).join(', ')}`, ''] : []),
    ...(report.unknown.length ? [`Tests refer to ids that are not in features.yaml: ${report.unknown.map((u) => `\`${u}\``).join(', ')}`, ''] : [])].join('\n');
}
