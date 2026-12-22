import assert from 'node:assert/strict';
import test from 'node:test';
import { featuresSection, levels, testSummary } from './features.mjs';

const pass = { passed: 3, failed: 0, skipped: 0 };
const list = [
  { id: 'full', name: 'Full', description: 'All of it is tested.', levels: ['unit'] },
  { id: 'part', name: 'Part', description: 'Some of it is tested.', levels: ['unit'], notCovered: 'a migration that waits for {approval}' },
  { id: 'none', name: 'None', description: 'Nothing is tested.', levels: [] },
];
const report = { features: { full: { levels: { unit: pass } }, part: { levels: { unit: pass } }, none: { levels: {} } } };

test('a passing feature says which part its tests do not cover', () => {
  assert.doesNotMatch(levels(list[0], report), /partly|Not covered/);
  assert.match(levels(list[1], report), /unit: 3 passed.*partly tested.*Not covered: a migration that waits for \\\{approval\\\}/);
  assert.match(levels(list[2], report), /not tested/);
});

test('the note is shown before there are any results', () => {
  assert.match(levels(list[1], null), /unit: no result.*Not covered/);
});

test('the summary counts partly tested features, but only if a test ran', () => {
  const s = testSummary(list, report);
  assert.match(s, /lv warn">2 of 3 tested/);
  assert.match(s, /1 only partly/);
  assert.doesNotMatch(s, /failures/);
  assert.doesNotMatch(testSummary(list, { features: { part: { levels: { unit: { passed: 0, failed: 0, skipped: 1 } } } } }), /partly/);
  assert.match(testSummary([list[0]], report), /lv ok">1 of 1 tested/);
});

test('a list collected by the docs team has no Tests column', () => {
  const c = { title: 'Example', repo: 'acme/example' };
  assert.doesNotMatch(featuresSection(c, '1.0.0', { own: false, list }, new Set(), '/c'), /Tests/);
  assert.match(featuresSection(c, '1.0.0', { own: true, report, list }, new Set(), '/c'), /\| Tests \|/);
});
