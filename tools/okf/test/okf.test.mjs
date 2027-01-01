import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import yaml from 'js-yaml';
import * as okf from '../lib.mjs';

const docs = path.join(import.meta.dirname, 'fixture/docs');
const read = (n) => yaml.load(fs.readFileSync(path.join(docs, n), 'utf8'));
const features = read('features.yaml');
const arch = () => structuredClone(read('architecture.yaml'));
const chart = (image) => `apiVersion: v1\nkind: Service\nmetadata: {name: s}\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata: {name: example}\nspec: {template: {spec: {containers: [{name: c, image: "${image}"}]}}}\n`;

test('the example bundle passes', () => {
  assert.deepEqual(okf.checkPages(docs), []);
  assert.deepEqual(okf.checkFeatures(docs, features), []);
  assert.deepEqual(okf.checkArchitecture(arch(), chart('ghcr.io/acme/example:1.0')), []);
  assert.ok(okf.svgIsCurrent(fs.readFileSync(path.join(docs, 'architecture.svg'), 'utf8'), fs.readFileSync(path.join(docs, 'architecture.yaml'), 'utf8')));
});

test('features: schema, duplicate id and missing doc', () => {
  const f = (o) => ({ component: 'example', features: [{ ...features.features[1], ...o }] });
  assert.match(okf.checkFeatures(docs, f({ levels: ['smoke'] }))[0], /levels/);
  assert.match(okf.checkFeatures(docs, f({ doc: 'nope.md' }))[0], /does not exist/);
  assert.match(okf.checkFeatures(docs, { component: 'example', features: [features.features[1], features.features[1]] })[0], /duplicate/);
});

test('image references lose tag and digest but keep a registry port', () => {
  assert.equal(okf.imageRepo('ghcr.io/a/b:1.2'), 'ghcr.io/a/b');
  assert.equal(okf.imageRepo('localhost:5000/a/b'), 'localhost:5000/a/b');
  assert.equal(okf.imageRepo('localhost:5000/a/b:1@sha256:abc'), 'localhost:5000/a/b');
});

test('architecture: chart images and parts must agree in both directions', () => {
  const p = okf.checkArchitecture(arch(), chart('ghcr.io/acme/other:1.0'));
  assert.equal(p.length, 2);
  assert.match(p[0], /ghcr.io\/acme\/other, which is not a part/);
  assert.match(p[1], /not in the rendered chart/);
  assert.match(okf.checkArchitecture(arch(), 'kind: Service\n')[0], /no workloads/);
});

test('architecture: a flow to an unknown node is reported', () => {
  const a = arch(); a.flows[0].to = 'ghost';
  assert.match(okf.checkArchitecture(a)[0], /unknown to "ghost"/);
});

test('go results: attribute, log line, skip, and a test that never finished', () => {
  const ev = (o) => JSON.stringify({ Package: 'p', ...o });
  const t = okf.parseGo([
    ev({ Action: 'attr', Test: 'TestA', Key: 'okf-feature', Value: 'create-example' }), ev({ Action: 'pass', Test: 'TestA' }),
    ev({ Action: 'output', Test: 'TestB', Output: '    b_test.go:9: okf-feature: read-status\n' }), ev({ Action: 'skip', Test: 'TestB' }),
    ev({ Action: 'run', Test: 'TestC' }), 'not json', ev({ Action: 'fail' }),
  ].join('\n'));
  assert.deepEqual(t.map((x) => [x.name, x.result, x.features]), [['p.TestA', 'pass', ['create-example']], ['p.TestB', 'skip', ['read-status']], ['p.TestC', 'fail', []]]);
});

test('junit results: name tag, suite tag, property and failure', () => {
  const t = okf.parseJUnit(`<testsuites><testsuite name="s [feature:read-status]"><testcase name="a [feature:create-example]"/><testcase name="b"><failure>x</failure></testcase><testcase name="c"><properties><property name="okf-feature" value="other"/></properties><skipped/></testcase></testsuite></testsuites>`);
  assert.deepEqual(t.map((x) => [x.result, x.features]), [['pass', ['read-status', 'create-example']], ['fail', ['read-status']], ['skip', ['read-status', 'other']]]);
});

test('report: declared levels with no run, or only skips, are untested; unknown ids are listed', () => {
  const run = (level, result, ...ids) => ({ level, tests: [{ name: 't', result, features: ids }] });
  const r = okf.buildReport(features, [run('unit', 'pass', 'create-example', 'typo'), run('unit', 'skip', 'read-status')]);
  assert.deepEqual(r.untested, [{ feature: 'create-example', level: 'kind' }, { feature: 'read-status', level: 'unit' }]);
  assert.deepEqual(r.unknown, ['typo']);
  assert.match(okf.reportMarkdown(r, features), /1 passed.*not run/);
});

test('a feature without tests is allowed and reported as such', () => {
  const f = { component: 'example', features: [{ ...features.features[1], levels: [] }] };
  assert.deepEqual(okf.checkFeatures(docs, f), []);
  const r = okf.buildReport(f, []);
  assert.deepEqual(r.untested, []);
  assert.match(okf.reportMarkdown(r, f), new RegExp(`No tests yet: \`${f.features[0].id}\``));
});

test('a partly tested feature names what is not covered', () => {
  const f = (o) => ({ component: 'example', features: [{ ...features.features[1], notCovered: 'a Job that never finishes', ...o }] });
  assert.deepEqual(okf.checkFeatures(docs, f()), []);
  assert.match(okf.checkFeatures(docs, f({ levels: [] }))[0], /notCovered is for a partly tested feature/);
  assert.match(okf.reportMarkdown(okf.buildReport(f(), []), f()), /`read-status` is partly tested. Not covered: a Job that never finishes/);
});

const tool = (n, ...args) => spawnSync(n.endsWith('.sh') ? 'bash' : 'node', [path.join(import.meta.dirname, '..', n), ...args], { encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: '', GITHUB_STEP_SUMMARY: '' } });
const withTmp = (fn) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'okf-test-')); try { fn(d); } finally { fs.rmSync(d, { recursive: true }); } };

test('a chart with release placeholders renders, and the original is untouched', { skip: spawnSync('helm', ['version']).status !== 0 && 'helm is not installed' }, () => withTmp((d) => {
  const c = path.join(d, 'chart'); fs.mkdirSync(path.join(c, 'templates'), { recursive: true });
  const meta = 'apiVersion: v2\nname: example\nversion: CHART_VERSION\nappVersion: APP_VERSION\n';
  fs.writeFileSync(path.join(c, 'Chart.yaml'), meta);
  fs.writeFileSync(path.join(c, 'templates/d.yaml'), chart('ghcr.io/acme/example:{{ .Chart.AppVersion }}'));
  const [out, err] = [path.join(d, 'out'), path.join(d, 'err')];
  assert.equal(tool('render-chart.sh', c, out, err).status, 0);
  assert.equal(fs.readFileSync(err, 'utf8'), '');
  assert.deepEqual(okf.checkArchitecture(arch(), fs.readFileSync(out, 'utf8')), []);
  assert.equal(fs.readFileSync(path.join(c, 'Chart.yaml'), 'utf8'), meta);
  assert.deepEqual(fs.readdirSync(d).sort(), ['chart', 'err', 'out']);
  // A chart that cannot be rendered is a problem, not a crash.
  fs.writeFileSync(path.join(c, 'templates/d.yaml'), '{{ fail "broken on purpose" }}');
  assert.equal(tool('render-chart.sh', c, out, err).status, 0);
  const check = (mode) => tool('check.mjs', '--docs', docs, '--rendered', out, '--render-error', err, '--mode', mode);
  assert.equal(check('warn').status, 0);
  assert.match(check('warn').stdout, /could not be rendered.*broken on purpose/);
  assert.equal(check('enforce').status, 1);
}));

test('a missing features.yaml fails the report only in enforce mode', () => withTmp((d) => {
  assert.equal(tool('report.mjs', '--docs', d, '--mode', 'warn').status, 0);
  assert.equal(tool('report.mjs', '--docs', d, '--mode', 'enforce').status, 1);
}));

test('features by file: folders, globs, and patterns that match nothing', () => {
  const unit = okf.parseJUnit('<testsuites><testsuite name="src/login/a.test.ts"><testcase classname="src/login/a.test.ts" name="x"/><testcase classname="src/login/a.test.ts" name="y"><failure/></testcase></testsuite><testsuite name="src/b.test.ts"><testcase classname="src/b.test.ts" name="z"/></testsuite></testsuites>');
  const browser = okf.parseJUnit('<testsuites><testsuite name="login.spec.ts"><testcase classname="login.spec.ts" name="x"/></testsuite></testsuites>');
  const runs = [{ level: 'unit', tests: unit, folder: 'ui' }, { level: 'browser', tests: browser, folder: 'ui/e2e' }];
  const unmatched = okf.tagByFile(runs, { unit: { 'sign-in': ['ui/src/login/**', 'ui/src/login/a.test.ts'], other: ['ui/src/gone/**', 'src/b.test.ts'] }, browser: { 'sign-in': 'ui/e2e/login*.spec.ts' } });
  assert.deepEqual(unmatched, ['unit: other: ui/src/gone/**', 'unit: other: src/b.test.ts']);
  const r = okf.buildReport({ component: 'c', features: [{ id: 'sign-in', name: 'Sign in', description: 'x', levels: ['unit', 'browser'] }] }, runs);
  assert.deepEqual(r.features['sign-in'].levels, { unit: { passed: 1, failed: 1, skipped: 0 }, browser: { passed: 1, failed: 0, skipped: 0 } });
  assert.throws(() => okf.tagByFile(runs, { e2e: {} }), /not a level/);
});
