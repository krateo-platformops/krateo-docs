import assert from 'node:assert/strict';
import test from 'node:test';
import { counts, table, text, wrap } from './mdx.mjs';

test('text is escaped outside code spans only', () => assert.equal(text('a {b} <c> `{d} <e>`'), 'a \\{b\\} \\<c\\> `{d} <e>`'));
test('a pipe never ends a cell, escaped or not', () => {
  for (const s of ['a|b', 'a\\|b', 'a\\\\|b']) assert.equal(table(['H'], [[s]]).split('\n')[2], '| a\\|b |');
});
test('a component wraps its Markdown with its properties', () => assert.equal(wrap('T', { n: 'x', f: [1], no: undefined }, 'y'), '<T n="x" f={[1]}>\n\ny\n\n</T>'));
test('values are counted in the order they appear', () => assert.deepEqual(counts(['b', 'a', 'b']), [['b', 2], ['a', 1]]));
