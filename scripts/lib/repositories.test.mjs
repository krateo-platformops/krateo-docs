import test from 'node:test';
import assert from 'node:assert/strict';
import { joinRepos, repositoriesPage } from './repositories.mjs';

const list = { organizations: { o: 'The platform.' }, groups: [{ id: 'a', title: 'A', summary: 'First', repos: { 'o/two': 'Does two.', 'o/one': 'Does one.', 'o/secret': 'Was public once.' } }, { id: 'arch', title: 'Archived', summary: 'Read-only', repos: {} }] };
const repo = (x = {}) => ({ isArchived: false, description: null, pushedAt: '2027-01-01T10:00:00Z', primaryLanguage: null, latestRelease: null, ...x });
const live = new Map([['o/one', repo({ latestRelease: { tagName: '1.0.0' } })], ['o/two', repo({ isArchived: true })], ['o/three', repo({ description: 'Uses <T> {x}' })]]);

test('a listed repo that is not public any more is left out, and only counted', () => {
  const j = joinRepos(list, live);
  assert.equal(j.gone, 1);
  assert.ok(!JSON.stringify(j).includes('secret'));
});

test('archived and unlisted repos get their own groups', () => {
  const j = joinRepos(list, live);
  assert.deepEqual(j.rows.map((r) => [r.name, r.group]), [['o/two', 'arch'], ['o/one', 'a'], ['o/three', 'new']]);
  assert.deepEqual(j.groups.map((g) => g.id), ['a', 'new', 'arch']);
  assert.deepEqual(j.added, ['o/three']);
});

test('a repo with a private term is left out', () => {
  assert.ok(!joinRepos(list, live, (s) => s.includes('Uses')).rows.some((r) => r.name === 'o/three'));
});

test('the page is safe MDX and links the docs', () => {
  const md = repositoriesPage(list, joinRepos(list, live), { 'o/one': { to: '../x/one/index.md', uses: ['o/two'] } });
  assert.match(md, /\[one\]\(https:\/\/github\.com\/o\/one\).*Does one\. \[Docs\]\(\.\.\/x\/one\/index\.md\) \| 1\.0\.0 \| 1 Jan 2027/);
  assert.match(md, /Uses \\<T\\> \\\{x\\\}/);
});
