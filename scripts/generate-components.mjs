// Build the Components section (the "components" docs instance) from each component repo.
//
// For every entry in data/components.yaml:
//   - resolve its version from generated/pins.json (or the fixed `version`);
//   - find the matching git tag;
//   - copy the reader-facing pages of its docs/ folder at that tag, rewriting links that point
//     outside docs/ to GitHub at the same tag;
//   - write an index page from the template: at a glance, charts, architecture, features and tests.
// Then writes pages that span components: the catalog, Ready reasons, kinds, charts and feature tests.
// Writes generated/components/ (the instance root), generated/components-sidebar.json,
// generated/search-extra.json and generated/components-report.json. With COMPONENTS_STRICT=1, any component that cannot be
// fetched fails the build; otherwise it gets a placeholder page and a warning.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { GEN, readYaml, readJson, writeFile, rawFile, treePaths, summary, mapLimit, privateTerms } from './lib/util.mjs';
import { readExamples, readFeatures, readKinds, readReasons, readRequires } from './lib/component-data.mjs';
import { cards, counts, table, text, wrap } from './lib/mdx.mjs';

const OUT = path.join(GEN, 'components');
const strict = process.env.COMPONENTS_STRICT === '1';
const reg = readYaml('data/components.yaml');
const areas = readYaml('data/capabilities.yaml').areas;
const AREA = Object.fromEntries(areas.map((a) => [a.slug, a]));
const pins = readJson('generated/pins.json');

// Which pages of a component's docs/ are published (see CONTRIBUTING.md, "Component docs"):
//   - the standard reader pages below, at the top of docs/;
//   - any page in a reader folder (how-to/, tutorials/, reference/, runbooks/, ...);
//   - any other page whose frontmatter says `publish: true`.
// A page with `publish: false`, or an internal `type`, is never published. Change logs, release
// process notes, design records and reviews stay in the component repo.
const READER_PAGES = new Set(['overview', 'quickstart', 'getting-started', 'usage', 'configuration', 'api', 'examples', 'architecture', 'troubleshooting', 'upgrading']);
const PUBLIC_DIRS = new Set(['how-to', 'howto', 'guides', 'tutorials', 'concepts', 'reference', 'providers', 'runbooks']);
const ASSET_DIRS = new Set(['img', 'images', 'assets', 'diagrams']);
const INTERNAL_TYPES = new Set(['internal', 'plan', 'review', 'design', 'adr', 'audit', 'proposal', 'log', 'release-process']);
const ORDER = ['overview', 'quickstart', 'getting-started', 'architecture', 'usage', 'configuration', 'api', 'examples', 'troubleshooting', 'upgrading'];

// Pages containing a private term are withheld and reported, never published.
const PRIVATE_TERMS = privateTerms();
const privateHit = (text) => { const l = text.toLowerCase(); return PRIVATE_TERMS.find((t) => l.includes(t)); };
const IMG = /\.(png|jpe?g|gif|svg|webp)$/i;

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(GEN, 'static'), { recursive: true }); // the search index goes here at build time

const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const stripPrefix = (seg) => seg.replace(/^\d+[-_.]/, '');
const titleCase = (s) => s.replace(/[-_]/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

/** "core-provider — overview" -> "Overview": inside a component's menu, its name is noise. */
function shortLabel(title, c) {
  const names = [c.id, c.title, c.repo.split('/')[1], ...(c.charts ?? [])].map((n) => n.toLowerCase());
  const m = String(title).match(/^(.+?)\s+[—–:-]\s+(.+)$/);
  const t = m && names.includes(m[1].toLowerCase().replace(/`/g, '')) ? m[2] : String(title);
  return t.replace(/`/g, '').replace(/^\w/, (x) => x.toUpperCase());
}

function splitFrontmatter(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return [{}, src];
  let fm = {};
  try { fm = yaml.load(m[1]) || {}; } catch { fm = {}; }
  return [typeof fm === 'object' ? fm : {}, src.slice(m[0].length)];
}

/** Rewrite links outside fenced code. `resolve(target)` returns the replacement or null to keep. */
function rewriteLinks(md, resolve) {
  const parts = md.split(/(^```[\s\S]*?^```|^~~~[\s\S]*?^~~~)/m);
  return parts.map((chunk, i) => {
    if (i % 2 === 1) return chunk;
    return chunk
      .replace(/(!?\[[^\]\n]*\]\()(<[^>]+>|[^)\s]+)((?:\s+"[^"]*")?\))/g, (all, a, t, b) => {
        const r = resolve(t.replace(/^<|>$/g, ''));
        return r === null ? all : `${a}${r}${b}`;
      })
      .replace(/^(\s{0,3}\[[^\]\n]+\]:\s*)(\S+)/gm, (all, a, t) => { const r = resolve(t); return r === null ? all : a + r; })
      .replace(/(\s(?:src|href)=")([^"]+)(")/g, (all, a, t, b) => { const r = resolve(t); return r === null ? all : a + r + b; });
  }).join('');
}

/** First tag pattern that exists; returns [tag, paths] with one API call per candidate. */
async function findTag(c, version) {
  const patterns = c.tagPattern ?? ['{v}', 'v{v}'];
  for (const p of patterns) {
    const tag = p.replace('{v}', version).replace('{pin}', c.pin ?? '');
    const paths = await treePaths(c.repo, `refs/tags/${tag}`);
    if (paths) return [tag, paths];
  }
  return [null, null];
}

const CONTRACT = 'https://github.com/krateo-platformops/krateo-docs/blob/main/CONTRIBUTING.md';
const STATUS = { True: 'ok', False: 'bad', Unknown: 'warn' };
const badge = (cls, t) => `<span className="lv ${cls}">${t}</span>`;
const needText = ([k, v]) => `${k} ${text(v)}`;
const pathOf = (c) => `/components/${c.capability}/${c.id}`;

function chartsSection(c) {
  if (!c.charts?.length) return '';
  const rows = c.charts.map((n) => {
    const p = pins.components[n] ?? pins.components[`bootstrap:${n}`];
    return [`\`${n}\``, p ? p.version : 'not pinned', p?.feature ? `\`features.${p.feature}\`` : ''];
  });
  return `\n## Charts in installer ${pins.installerVersion}\n\n${table(['Chart', 'Version', 'Installer feature flag'], rows)}\n`;
}

/** Test results of one feature, as badges. */
function levels(f, report) {
  const r = report?.features?.[f.id];
  const all = [...new Set([...(f.levels ?? []), ...Object.keys(r?.levels ?? {})])];
  if (!all.length) return badge('warn', 'not tested');
  return all.map((l) => {
    const x = r?.levels?.[l];
    if (!x) return badge('muted', report ? `${l}: not run at this version` : `${l}: no result`);
    if (!(x.passed + x.failed)) return badge('muted', `${l}: skipped`);
    return x.failed ? badge('bad', `${l}: ${x.failed} failed, ${x.passed} passed`) : badge('ok', `${l}: ${x.passed} passed`);
  }).join(' ');
}

function featuresSection(c, tag, f, files) {
  if (!f) return `\n## What it does\n\nThis component has not published its feature list yet. Once it does, every feature is listed here with its test results at this version. See [the feature test contract](${CONTRACT}#features-and-tests).\n`;
  const doc = (d) => { const [p] = d.split('#'); return files.has(`docs/${p}`) ? `[${p.replace(/\.md$/, '')}](https://github.com/${c.repo}/blob/${tag}/docs/${d})` : ''; };
  const grouped = f.list.some((x) => x.group);
  const head = !f.own
    ? `The docs team collected this list from ${c.title}'s docs. ${c.title} will replace it with its own list, which adds the test results of each feature.`
    : f.report ? `Results come from the test report attached to release ${tag}${f.report.run ? ` ([CI run](${f.report.run}))` : ''}.`
      : f.stale ? `The test report attached to release ${tag} comes from a different commit, so results are not shown.`
        : `No test report is attached to release ${tag} yet, so results are not shown.`;
  const cols = ['Feature', 'What it does', ...(f.own ? ['Tests'] : []), 'Docs', ...(grouped ? ['Group'] : [])];
  const rows = f.list.map((x) => [
    `**${text(x.name ?? x.id)}**${x.since ? `<br/><small>since ${text(x.since)}</small>` : ''}`, text(x.description),
    ...(f.own ? [levels(x, f.report)] : []), x.doc ? doc(x.doc) : '', ...(grouped ? [text(x.group ?? 'Other')] : []),
  ]);
  const filters = grouped ? [{ label: 'Group', col: cols.length - 1, values: counts(f.list.map((x) => x.group ?? 'Other')) }] : [];
  return `\n## What it does\n\n${head}\n\n${wrap('FilterTable', { filters, noun: 'features', hideLast: grouped }, table(cols, rows))}\n`;
}

const reasonRows = (rs, lead) => rs.map((r) => [...lead(r), r.condition, `\`${r.reason}\``, badge(STATUS[r.status] ?? 'muted', r.status), `${text(r.action)}${r.clears ? `<br/><small>Clears: ${text(r.clears)}</small>` : ''}`]);
// Buttons for the common conditions only; the text filter finds the rest.
const conditionFilter = (rs) => ({ label: 'Condition', col: 1, values: counts(rs.map((r) => r.condition)).sort((a, b) => b[1] - a[1]).slice(0, 8) });
function reasonsSection(rs) {
  if (!rs.length) return '';
  const objects = counts(rs.map((r) => r.object));
  const filters = [...(objects.length > 1 ? [{ label: 'On a', col: 0, values: objects, initial: objects[0][0] }] : []), conditionFilter(rs)];
  return `\n## Troubleshoot by Ready reason\n\nEvery condition reason below is generated from the code. Pick the object and the condition you are looking at, or type part of a reason or message.\n\n${wrap('FilterTable', { filters, noun: 'reasons' }, table(['Object', 'Condition', 'Reason', 'Status', 'What to do'], reasonRows(rs, (r) => [r.object])))}\n`;
}

const kindRows = (ks, lead) => ks.map((k) => [...lead(k), `\`${k.kind}\``, `\`${k.group}\``, k.versions.map((v) => `\`${v}\``).join(', '), k.scope]);

const results = [];
const byArea = Object.fromEntries(areas.map((a) => [a.slug, []]));

await mapLimit(reg.components, 8, async (c) => {
  const area = AREA[c.capability];
  if (!area) throw new Error(`${c.id}: unknown capability ${c.capability}`);
  const dir = path.join(OUT, c.capability, c.id);
  const r = { c, kinds: [], reasons: [], requires: { all: {}, byChart: {} }, features: null, pagesMeta: [], id: c.id, repo: c.repo, capability: c.capability, status: 'ok', pages: 0, notes: [], withheld: [] };
  results.push(r);
  byArea[c.capability].push(c);
  const version = c.version ?? pins.components[c.pin]?.version;
  try {
    if (!version) throw new Error(`no version: pin "${c.pin}" not found in installer ${pins.installerVersion}`);
    r.version = version;
    const [tag, all] = await findTag(c, version);
    if (!tag) throw new Error(`no tag for version ${version} in ${c.repo}`);
    r.tag = tag;
    const files = new Set(all.filter((p) => p.startsWith('docs/')));

    // ---- choose pages (frontmatter checked when each page is read)
    const pages = [];
    for (const p of files) {
      const rel = p.slice('docs/'.length);
      const segs = rel.split('/');
      if (!/\.mdx?$/.test(rel)) continue;
      const base = path.posix.basename(rel).replace(/\.mdx?$/, '');
      if (segs.length === 1 && /^(readme|index)$/i.test(base)) continue;
      if (segs.length > 2 || (segs.length === 2 && !PUBLIC_DIRS.has(segs[0].toLowerCase()))) continue;
      const standard = segs.length === 2 || READER_PAGES.has(stripPrefix(base));
      let target = segs.map(stripPrefix).join('/').replace(/\.mdx$/, '.md');
      if (/(^|\/)readme\.md$/i.test(target)) target = target.replace(/readme\.md$/i, 'index.md');
      pages.push({ src: p, target, standard });
    }
    const assets = [...files].filter((p) => IMG.test(p) && (p.split('/').length === 2 || ASSET_DIRS.has(p.split('/')[1]) || PUBLIC_DIRS.has(p.split('/')[1])));

    // ---- read and filter first, so links only point at pages that are actually published
    const kept = [];
    const sources = await mapLimit(pages, 6, (pg) => rawFile(c.repo, tag, pg.src));
    for (const [i, pg] of pages.entries()) {
      const [fm, body] = splitFrontmatter(sources[i].toString('utf8'));
      if (fm.publish === false || fm.internal === true || INTERNAL_TYPES.has(String(fm.type ?? '').toLowerCase())) continue;
      if (!pg.standard && fm.publish !== true) continue;
      if (privateHit(body + JSON.stringify(fm))) { r.withheld.push(pg.src); continue; }
      kept.push({ ...pg, fm, body });
    }
    const assetData = [];
    const assetSources = await mapLimit(assets, 6, (a) => rawFile(c.repo, tag, a));
    for (const [i, a] of assets.entries()) {
      const b = assetSources[i];
      if (/\.svg$/i.test(a) && privateHit(b.toString('utf8'))) { r.withheld.push(a); continue; }
      assetData.push([a, b]);
    }
    const map = new Map([...kept.map((x) => [x.src, x.target]), ...assetData.map(([a]) => [a, a.slice(5)])]);

    // ---- write pages
    for (const { fm, body, ...pg } of kept) {
      const srcDir = path.posix.dirname(pg.src);
      const outDir = path.posix.dirname(pg.target);
      const resolve = (t) => {
        if (/^(#|[a-z][a-z0-9+.-]*:|\/\/)/i.test(t)) return null;
        const [p, hash = ''] = t.split('#');
        if (!p) return null;
        const abs = p.startsWith('/') ? p.slice(1) : path.posix.normalize(path.posix.join(srcDir, decodeURI(p)));
        if (map.has(abs)) {
          let rel = path.posix.relative(outDir, map.get(abs));
          if (!rel.startsWith('.')) rel = './' + rel;
          return rel + (hash ? '#' + hash : '');
        }
        return `https://github.com/${c.repo}/blob/${tag}/${abs}${hash ? '#' + hash : ''}`;
      };
      const name = path.posix.basename(pg.target, '.md');
      const pos = ORDER.indexOf(name);
      const h1 = body.match(/^#\s+(.+)$/m)?.[1];
      const out = {
        title: typeof fm.title === 'string' ? fm.title : h1 ?? titleCase(name),
        ...(typeof fm.description === 'string' ? { description: fm.description } : {}),
        sidebar_label: typeof fm.sidebar_label === 'string' ? fm.sidebar_label : shortLabel(fm.title ?? h1 ?? titleCase(name), c),
        sidebar_position: pos >= 0 ? pos + 2 : 50,
        custom_edit_url: `https://github.com/${c.repo}/edit/HEAD/${pg.src}`,
        mdx: { format: 'md' },
        component: c.id,
        source: `${c.repo}@${tag}/${pg.src}`,
      };
      fs.mkdirSync(path.join(dir, outDir), { recursive: true });
      fs.writeFileSync(path.join(dir, pg.target), `---\n${yaml.dump(out, { lineWidth: 200 })}---\n\n${rewriteLinks(body, resolve)}`);
      r.pages++;
      r.pagesMeta.push({ target: pg.target, pos, title: out.sidebar_label, text: out.description ?? '' });
    }
    for (const [a, b] of assetData) writeFile(path.join(dir, a.slice(5)), b);

    // ---- facts for the index page and the pages that span components
    const all_ = await Promise.all([readKinds(c, tag, all), readRequires(c, tag, all), readReasons(c, tag), readFeatures(c, tag, files)]);
    const checked = (name, v) => { if (!privateHit(JSON.stringify(v))) return true; r.withheld.push(`${name} (section)`); return false; };
    if (checked('kinds', all_[0])) r.kinds = all_[0];
    if (checked('requirements', all_[1])) r.requires = all_[1];
    if (checked('Ready reasons', all_[2])) r.reasons = all_[2];
    if (checked('features', all_[3])) r.features = all_[3];
    const examples = readExamples(all).filter((e) => !privateHit(e));

    let arch = `This component has not published its architecture yet. Its CI draws the diagram from a model of what it runs and what it talks to. See [the architecture contract](${CONTRACT}#architecture-diagram).`;
    if (files.has('docs/architecture.svg')) {
      const svg = await rawFile(c.repo, tag, 'docs/architecture.svg');
      if (checked('architecture diagram', svg.toString('utf8'))) {
        writeFile(path.join(dir, 'architecture.svg'), svg);
        arch = `![${text(c.title)} architecture](./architecture.svg)\n\n<small>Drawn by the CI of ${c.repo} from \`docs/architecture.yaml\` at ${tag}.</small>`;
      }
    }

    // ---- index page from the template
    const [ifm] = files.has('docs/index.md') ? splitFrontmatter((await rawFile(c.repo, tag, 'docs/index.md')).toString('utf8')) : [{}];
    const about = c.summary ?? kept.find((k) => k.target === 'overview.md')?.fm.description ?? ifm.description;
    r.summary = typeof about === 'string' && !privateHit(about) ? about : '';
    const link = (id) => { const d = reg.components.find((x) => x.id === id); if (!d) throw new Error(`unknown component "${id}" in dependsOn`); return `[${d.title}](${pathOf(d)})`; };
    const usedBy = reg.components.filter((x) => x.dependsOn?.includes(c.id)).map((x) => link(x.id));
    const needs = Object.entries(r.requires.all);
    const requires = needs.length > 4
      ? [...needs.filter(([k]) => k === 'Kubernetes').map(needText), `[minimum versions of ${needs.length} components](/components/reference/compatibility)`].join(', ')
      : needs.map(needText).join(', ');
    const glance = [
      ['Version', `**${version}**<br/><small>${c.pin ? `pinned by installer ${pins.installerVersion}` : 'installed separately, not pinned by the installer'}</small>`],
      ['Repository', `[${c.repo}](https://github.com/${c.repo}/tree/${tag})`],
      ...(requires ? [['Requires', requires]] : []),
      ...(r.kinds.length ? [['Kinds', r.kinds.length > 4 ? `[${r.kinds.length} kinds](#kinds)` : r.kinds.map((k) => `\`${k.kind}\``).join(', ')]] : []),
      ['Depends on', c.dependsOn?.length ? c.dependsOn.map(link).join(', ') : 'No other Krateo component listed'],
      ...(usedBy.length ? [['Used by', usedBy.join(', ')]] : []),
      ...(r.features ? [['Features', `[${r.features.list.length} listed](#what-it-does)`]] : []),
    ];
    const guides = r.pagesMeta.sort((x, y) => (x.pos < 0 ? 99 : x.pos) - (y.pos < 0 ? 99 : y.pos) || x.target.localeCompare(y.target));
    const index = `---\n${yaml.dump({ title: c.title, ...(r.summary ? { description: r.summary } : {}), sidebar_position: 1, custom_edit_url: null, component: c.id, version, status: 'generated', type: 'component' }, { lineWidth: 200 })}---

${text(r.summary)}

## At a glance

${wrap('Glance', {}, table(['Fact', 'Value'], glance))}

## Architecture

${arch}
${featuresSection(c, tag, r.features, files)}
## Guides

${guides.length ? cards(guides.map((g) => ({ title: g.title, to: `./${g.target}`, text: g.text }))) : 'This repo has no reader-facing pages in `docs/` yet.'}
${reasonsSection(r.reasons)}${r.kinds.length ? `\n## Kinds\n\n${table(['Kind', 'API group', 'Versions', 'Scope'], kindRows(r.kinds, () => []))}\n` : ''}${chartsSection(c)}${examples.length ? `\n## Examples\n\n${examples.map((e) => `- [\`${e}\`](https://github.com/${c.repo}/tree/${tag}/${e})`).join('\n')}\n` : ''}
## Where this page comes from

Everything here is read from [${c.repo}](https://github.com/${c.repo}/tree/${tag}) at tag \`${tag}\`. To change it, change the component's \`docs/\` folder, not this site.
`;
    writeFile(path.join(dir, 'index.md'), index);
    if (!r.pages) r.notes.push('no reader-facing pages in docs/');
  } catch (e) {
    r.status = 'error'; r.notes.push(e.message);
    writeFile(path.join(dir, 'index.md'), `---\ntitle: ${JSON.stringify(c.title)}\nsidebar_position: 1\ncomponent: ${c.id}\n---\n\n:::warning[Not available]\nThe docs for this component could not be built: ${e.message.replace(/[<>{}]/g, '')}.\n:::\n\nRepository: [${c.repo}](https://github.com/${c.repo}).\n`);
  }
});

// ---- capability index pages and catalog
results.sort((a, b) => reg.components.indexOf(a.c) - reg.components.indexOf(b.c));
const res = Object.fromEntries(results.map((r) => [r.id, r]));
for (const a of areas) byArea[a.slug].sort((x, y) => reg.components.indexOf(x) - reg.components.indexOf(y));
const upstream = reg.upstream ?? [];
const card = (c, to) => ({ title: c.title, to, meta: res[c.id].version ?? 'not available', text: res[c.id].summary ?? '' });
const page = (fm, body) => `---\n${yaml.dump({ custom_edit_url: null, ...fm }, { lineWidth: 200 })}---\n\n${body.trim()}\n`;
for (const a of areas) {
  const cs = byArea[a.slug];
  const also = reg.components.filter((c) => c.alsoIn?.includes(a.slug));
  const up = upstream.filter((u) => u.capability === a.slug);
  writeFile(path.join(OUT, a.slug, 'index.md'), page({ title: a.title, sidebar_position: areas.indexOf(a) + 1, status: 'generated', type: 'components' }, `
${text(a.summary)}

${cards(cs.map((c) => card(c, `./${c.id}/index.md`)))}
${also.length ? `\n## Also used in this area\n\n${cards(also.map((c) => card(c, `../${c.capability}/${c.id}/index.md`)))}\n` : ''}${up.length ? `\n## Third-party projects Krateo packages\n\n${up.map((u) => `- [${u.name}](${u.url})${u.charts.length ? ` (charts: ${u.charts.map((x) => `\`${x}\``).join(', ')})` : ''}`).join('\n')}\n` : ''}`));
}

// Coverage: every pinned component is documented, upstream, or listed as not documented yet.
const documented = new Set(reg.components.flatMap((c) => [...(c.charts ?? []), c.pin].filter(Boolean)));
const up = new Set(upstream.flatMap((u) => u.charts));
const pending = new Set(reg.undocumented ?? []);
const isPublic = (p) => !p.repo || (reg.publicRegistries ?? []).some((r) => p.repo.includes(r));
const missing = Object.entries(pins.components).filter(([n]) => !n.startsWith('bootstrap:') && n !== 'installer' && !documented.has(n) && !up.has(n) && !pending.has(n));
const uncovered = missing.filter(([, p]) => isPublic(p)).map(([n]) => n);

const generated = `Generated from installer **${pins.installerVersion}** and each component's repo at the version it pins.`;
writeFile(path.join(OUT, 'index.md'), page({ title: 'Component catalog', slug: '/', sidebar_position: 0, status: 'generated', type: 'reference', description: 'Every public component of Krateo PlatformOps, filed under the capability it serves.' }, `
One page per component, generated from its repo and filed under the capability it serves. Versions are the ones installer **${pins.installerVersion}** pins.

${areas.map((a) => `## ${a.title}\n\n${cards(byArea[a.slug].map((c) => card(c, `./${a.slug}/${c.id}/index.md`)))}`).join('\n\n')}`));

// ---- pages that span components
const to = (c) => `[${c.title}](../${c.capability}/${c.id}/index.md)`;
const withReasons = results.filter((r) => r.reasons.length);
const allReasons = withReasons.flatMap((r) => r.reasons.map((x) => ({ ...x, r })));
writeFile(path.join(OUT, 'reference/ready-reasons.md'), page({ title: 'Ready reasons, all components', sidebar_label: 'Ready reasons', status: 'generated', type: 'reference', description: 'Look up the reason of a Kubernetes condition and find out what clears it.' }, `
A Krateo resource that isn't ready says why in its conditions. Read them with \`kubectl describe\`, then look up the reason here.

${wrap('FilterTable', { noun: 'reasons', filters: [{ label: 'On a', col: 0, values: counts(allReasons.map((x) => x.object)) }, conditionFilter(allReasons)] }, table(['Object', 'Condition', 'Reason', 'Status', 'What to do'], reasonRows(allReasons, (x) => [x.object])))}

## Where they come from

${generated}

${withReasons.map((r) => `- ${to(r.c)} ${r.version}: ${r.reasons.length} reasons`).join('\n')}`));

const withKinds = results.filter((r) => r.kinds.length);
writeFile(path.join(OUT, 'reference/kinds.md'), page({ title: 'CRD reference', status: 'generated', type: 'reference', description: 'Every Kubernetes kind that a Krateo component defines, with its API group and versions.' }, `
The kinds that Krateo components define. ${generated}

${wrap('FilterTable', { noun: 'kinds', hideLast: true, filters: [{ label: 'Area', col: 5, values: counts(withKinds.flatMap((r) => r.kinds.map(() => AREA[r.capability].title))) }] }, table(['Component', 'Kind', 'API group', 'Versions', 'Scope', 'Area'], withKinds.flatMap((r) => kindRows(r.kinds, () => [to(r.c)]).map((row) => [...row, AREA[r.capability].title]))))}

Two more families of kinds appear on your cluster:

- **From blueprints:** core-provider generates one kind per blueprint, in the group \`composition.krateo.io\`.
- **From REST APIs:** oasgen-provider generates the kinds of each cloud or SaaS provider. The provider's own page describes them.`));

const chartRows = results.flatMap((r) => (r.c.charts ?? []).map((n) => {
  const p = pins.components[n] ?? pins.components[`bootstrap:${n}`];
  return p ? [`\`${n}\``, p.version, to(r.c), p.feature ? `\`features.${p.feature}\`` : '', Object.entries(r.requires.byChart[n] ?? {}).map(needText).join('<br/>'), AREA[r.capability].title] : null;
})).filter(Boolean);
writeFile(path.join(OUT, 'reference/compatibility.md'), page({ title: 'Compatibility matrix', status: 'generated', type: 'reference', description: 'The chart versions that one installer release pins together, and what each needs.' }, `
Installer **${pins.installerVersion}** installs these versions together. Upgrade the installer, not a single component.

${wrap('FilterTable', { noun: 'charts', hideLast: true, filters: [{ label: 'Area', col: 5, values: counts(chartRows.map((x) => x[5])) }] }, table(['Chart', 'Version', 'Component', 'Installer feature flag', 'Requires', 'Area'], chartRows))}

"Requires" shows what a component's chart declares: the Kubernetes version, and the lowest version of another component it works with. Charts from third-party projects are listed in each area of the [component catalog](../index.md).`));

const features = results.map((r) => {
  const f = r.features, rep = f?.report;
  if (!f) return [to(r.c), r.version ?? '', '', badge('muted', 'no feature list yet')];
  if (!f.own) return [to(r.c), r.version, String(f.list.length), badge('muted', 'collected by the docs team, no results')];
  if (!rep) return [to(r.c), r.version, String(f.list.length), badge('muted', f.stale ? 'report from another commit' : 'no test report')];
  const ls = f.list.map((x) => Object.values(rep.features?.[x.id]?.levels ?? {}));
  const failed = ls.filter((l) => l.some((x) => x.failed)).length, tested = ls.filter((l) => l.some((x) => x.passed + x.failed)).length;
  return [to(r.c), r.version, String(f.list.length), [badge(tested === f.list.length ? 'ok' : 'warn', `${tested} of ${f.list.length} tested`), ...(failed ? [badge('bad', `${failed} with failures`)] : [])].join(' ')];
});
writeFile(path.join(OUT, 'reference/feature-tests.md'), page({ title: 'Feature test report', status: 'generated', type: 'reference', description: 'Which features of each component are tested, at the versions the installer pins.' }, `
Each component lists its features and tags its tests with them. Its CI attaches the results to every release, and this page adds them up. ${generated}

${table(['Component', 'Version', 'Features', 'Tests'], features)}

Components are adopting this one by one. See [how a component reports its features](${CONTRACT}#features-and-tests).`));

// ---- sidebar
const ids = (cap, id) => {
  const d = path.join(OUT, cap, id);
  const out = [];
  const walk = (p) => { for (const f of fs.readdirSync(p, { withFileTypes: true })) { const fp = path.join(p, f.name); if (f.isDirectory()) walk(fp); else if (/\.md$/.test(f.name) && f.name !== 'index.md') out.push(path.relative(OUT, fp).replace(/\.md$/, '')); } };
  if (fs.existsSync(d)) walk(d);
  const rank = (x) => { const n = path.basename(x); const i = ORDER.indexOf(n); return (x.split('/').length > 3 ? 100 : 0) + (i >= 0 ? i : 50); };
  return out.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
};
// src/nav.ts merges this with the hand-written pages. `audience` drives the role picker.
const audience = (c) => ['plat', 'sre', ...(c.capability === 'cost' ? ['fin'] : []), ...(['security', 'tenancy'].includes(c.capability) ? ['sec'] : []), ...(c.group === 'Build your own' ? ['auth'] : [])];
const GROUPS = reg.groups ?? [];
const sb = areas.map((a) => ({
  area: a.slug, title: a.title,
  components: [...byArea[a.slug]].sort((x, y) => GROUPS.indexOf(x.group) - GROUPS.indexOf(y.group)).map((c) => ({ id: c.id, title: c.title, group: c.group ?? 'Components', audience: audience(c), doc: `${a.slug}/${c.id}/index`, pages: ids(a.slug, c.id) })),
  also: reg.components.filter((c) => c.alsoIn?.includes(a.slug)).map((c) => ({ title: c.title, href: pathOf(c), audience: audience(c) })),
}));
// Entries the page text doesn't hold as headings: found by the site search.
const extra = results.flatMap((r) => [
  ...(r.c.charts ?? []).map((n) => ({ t: n, k: 'Chart', s: `${r.c.title}${pins.components[n] ? ` · ${pins.components[n].version}` : ''}`, u: pathOf(r.c), h: 'charts' })),
  ...r.kinds.map((k) => ({ t: k.kind, k: 'Kind', s: `${r.c.title} · ${k.group}`, u: pathOf(r.c), h: 'kinds' })),
  ...r.reasons.map((x) => ({ t: x.reason, k: 'Ready reason', s: `${x.object} · ${x.condition}=${x.status}`, x: x.action, u: '/components/reference/ready-reasons', q: x.reason })),
  ...(r.features?.list ?? []).map((f) => ({ t: f.name ?? f.id, k: 'Feature', s: r.c.title, x: f.description, u: pathOf(r.c), q: f.name ?? f.id, h: 'what-it-does' })),
]);
writeFile(path.join(GEN, 'search-extra.json'), JSON.stringify(extra));
writeFile(path.join(GEN, 'components-sidebar.json'), JSON.stringify(sb, null, 2));
writeFile(path.join(GEN, 'components-report.json'), JSON.stringify({ installerVersion: pins.installerVersion, results: results.map(({ c, pagesMeta, requires, summary: _, ...r }) => ({ ...r, kinds: r.kinds.length, reasons: r.reasons.length, features: r.features?.list.length ?? 0 })), uncovered }, null, 2));

const bad = results.filter((r) => r.status !== 'ok');
const withheld = results.flatMap((r) => r.withheld);
summary(`### Components\n| Component | Version | Tag | Pages | Notes |\n|---|---|---|---|---|\n${results.map((r) => `| ${r.id} | ${r.version ?? ''} | ${r.tag ?? ''} | ${r.pages} | ${[...r.notes, ...(r.withheld.length ? [`withheld (private terms): ${r.withheld.join(', ')}`] : [])].join('; ')} |`).join('\n')}\n\n${uncovered.length ? `**Pinned but not documented, upstream or listed as undocumented:** ${uncovered.join(', ')}` : 'Every pinned component is documented, credited upstream, or listed as not documented yet.'}`);
console.log(`components: ${results.length - bad.length}/${results.length} built, ${results.reduce((a, r) => a + r.pages, 0)} pages${bad.length ? `; failed: ${bad.map((b) => `${b.id} (${b.notes[0]})`).join(', ')}` : ''}${withheld.length ? `; ${withheld.length} pages withheld for private terms` : ''}${uncovered.length ? `; uncovered pins: ${uncovered.join(', ')}` : ''}`);
if (strict && (bad.length || uncovered.length)) process.exit(1);
