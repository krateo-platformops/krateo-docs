import assert from 'node:assert/strict';
import test from 'node:test';
import { correct } from './corrections.mjs';

test('a withdrawn sentence is replaced everywhere, word for word', () => assert.deepEqual(correct('| a (b) $& | a (b) |', [{ from: 'a (b)', to: '$& c' }]), { text: '| $& c $& | $& c |', unused: [] }));
test('an entry without a match changes nothing and is reported', () => {
  const c = { from: 'x', to: 'y' };
  assert.deepEqual(correct('abc', [c]), { text: 'abc', unused: [c] });
});
