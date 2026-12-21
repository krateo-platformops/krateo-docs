import assert from 'node:assert/strict';
import fs from 'node:fs';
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
