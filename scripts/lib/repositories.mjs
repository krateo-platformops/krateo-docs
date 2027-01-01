// The repository map: data/repositories.yaml says what each public repo is for, GitHub says the rest.
import { fetchOk } from './util.mjs';
import { table, text, wrap } from './mdx.mjs';

const QUERY = `query($org: String!, $after: String) { organization(login: $org) { repositories(first: 100, after: $after, privacy: PUBLIC, orderBy: {field: NAME, direction: ASC}) {
  pageInfo { hasNextPage endCursor } nodes { nameWithOwner visibility isArchived description pushedAt primaryLanguage { name } latestRelease { tagName } } } } }`;

/** Every public repo of the organizations, by name. Needs GITHUB_TOKEN: GitHub's GraphQL API has no anonymous access. */
export async function publicRepos(orgs) {
  const found = new Map();
  for (const org of orgs) {
    for (let after = null; ;) {
      const res = await fetchOk('https://api.github.com/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: QUERY, variables: { org, after } }) });
      const { data, errors } = await res.json();
      const page = data?.organization?.repositories;
      if (errors?.length || !page) throw new Error(`GitHub doesn't list the repos of ${org}: ${errors?.[0]?.message ?? 'no answer'}`);
      // The query asks for public repos only. Check again: the name of a private one must not get out.
      for (const r of page.nodes) if (r.visibility === 'PUBLIC') found.set(r.nameWithOwner, r);
      if (!page.pageInfo.hasNextPage) break;
      after = page.pageInfo.endCursor;
    }
  }
  return found;
}

/**
 * Joins the list with GitHub. A listed repo that GitHub doesn't show as public is left out, and only counted:
 * it may be private now. An archived repo moves to the group "archived".
 */
export function joinRepos(list, live, isPrivate = () => false) {
  const listed = new Map(list.groups.flatMap((g) => Object.entries(g.repos).map(([name, about]) => [name, { group: g.id, about }])));
  const gone = [...listed.keys()].filter((n) => !live.has(n)).length;
  const added = [];
  const rows = [];
  for (const [name, r] of live) {
    const about = listed.get(name)?.about ?? r.description ?? '';
    if (isPrivate(`${name} ${about}`)) continue;
    if (!listed.has(name)) added.push(name);
    rows.push({ name, about, group: r.isArchived ? 'arch' : listed.has(name) && listed.get(name).group !== 'arch' ? listed.get(name).group : 'new', release: r.latestRelease?.tagName ?? '', pushed: (r.pushedAt ?? '').slice(0, 10), language: r.primaryLanguage?.name ?? '' });
  }
  const order = [...listed.keys()];
  const at = (n) => { const i = order.indexOf(n); return i < 0 ? order.length : i; };
  rows.sort((a, b) => at(a.name) - at(b.name) || a.name.localeCompare(b.name));
  const groups = [...list.groups.filter((g) => g.id !== 'arch'), { id: 'new', title: 'New', summary: 'Not sorted yet' }, ...list.groups.filter((g) => g.id === 'arch')]
    .filter((g) => rows.some((r) => r.group === g.id)).map(({ id, title, summary }) => ({ id, title, summary }));
  return { groups, rows, gone, added };
}

/** The page's body. `docs` gives a component's page and its dependencies by repo name. */
export function repositoriesPage(list, { groups, rows }, docs) {
  const short = (n) => n.split('/')[1];
  const date = (d) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
  const map = rows.map((r) => ({ ...r, pushed: date(r.pushed), docs: docs[r.name]?.to, uses: docs[r.name]?.uses.map(short) }));
  const sections = groups.map((g) => wrap('RepoGroup', {}, `## ${g.title} {#${g.id}}\n\n${text(g.summary)}.\n\n${table(['Repository', 'What it does', 'Release', 'Last push'],
    map.filter((r) => r.group === g.id).map((r) => [`[${short(r.name)}](https://github.com/${r.name}) <small>${r.name.split('/')[0]}</small>`, `${text(r.about)}${r.docs ? ` [Docs](${r.docs})` : ''}`, r.release, r.pushed]))}`));
  return wrap('RepoMap', { organizations: list.organizations, groups: groups.map(({ id, title }) => ({ id, title })), repos: map }, sections.join('\n\n'));
}
