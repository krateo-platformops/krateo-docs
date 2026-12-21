import assert from 'node:assert/strict';
import test from 'node:test';
import { rank } from './rank.mjs';

const index = [
  { t: 'Install for production', k: 'how-to', x: 'helm install', d: 1 },
  { t: 'installer', k: 'Component', s: 'Installs the whole platform' },
  { t: 'InstallFailing', k: 'Ready reason', s: 'Composition · Ready=False', x: 'The first install failed three times' },
  { t: 'Usage', k: 'core-provider', h: 'Install · Upgrade' },
];
const titles = (q) => rank(index, q).map((e) => e.t);

test('an exact title comes first', () => assert.equal(titles('installfailing')[0], 'InstallFailing'));
test('every word must match', () => assert.deepEqual(titles('install failed'), ['InstallFailing']));
test('a finished page ranks above an outline', () => assert.ok(titles('install').indexOf('installer') < titles('install').indexOf('Install for production')));
test('headings are searched', () => assert.ok(titles('upgrade').includes('Usage')));
test('no words, no results', () => assert.deepEqual(titles('  '), []));
