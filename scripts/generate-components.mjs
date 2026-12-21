// Build the Components section (the "components" docs instance) from each component repo.
//
// For every entry in data/components.yaml:
//   - resolve its version from generated/pins.json (or the fixed `version`);
//   - find the matching git tag;
//   - copy the reader-facing pages of its docs/ folder at that tag, rewriting links that point
//     outside docs/ to GitHub at the same tag;
//   - write an index page from the template: at a glance, charts, architecture, features and tests.
// Writes generated/components/ (the instance root), generated/components-sidebar.json and
// generated/components-report.json. With COMPONENTS_STRICT=1, any component that cannot be
// fetched fails the build; otherwise it gets a placeholder page and a warning.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { ROOT, GEN, readYaml, readJson, writeFile, rawFile, treePaths, fetchOk, summary, mapLimit, privateTerms } from './lib/util.mjs';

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

function chartsTable(c) {
  if (!c.charts?.length) return '';
  const rows = c.charts.map((n) => {
    const p = pins.components[n] ?? pins.components[`bootstrap:${n}`];
    return `| \`${n}\` | ${p ? p.version : 'not pinned'} | ${p?.feature ? `\`features.${p.feature}\`` : ''} |`;
  });
  return `\n## Charts in installer ${pins.installerVersion}\n\n| Chart | Version | Installer feature flag |\n|---|---|---|\n${rows.join('\n')}\n`;
}

async function featuresSection(c, tag, files) {
  const fy = files.has('docs/features.yaml') ? yaml.load((await rawFile(c.repo, tag, 'docs/features.yaml')).toString()) : null;
  if (!fy) return `\n## Features and tests\n\nThis component has not published \`docs/features.yaml\` yet. Once it does, every feature is listed here with its test results at this version. See [the feature test contract](https://github.com/krateo-platformops/krateo-docs/blob/main/CONTRIBUTING.md#features-and-tests).\n`;
  let report = null;
  const res = await fetchOk(`https://github.com/${c.repo}/releases/download/${encodeURIComponent(tag)}/okf-test-report.json`);
  if (res) { try { report = await res.json(); } catch { report = null; } }
  // Results count only if they come from the commit that was released.
  let stale = false;
  if (report) {
    const sha = await fetchOk(`https://api.github.com/repos/${c.repo}/commits/${encodeURIComponent(tag)}`, { headers: { Accept: 'application/vnd.github.sha' } });
    if (!sha || (await sha.text()).trim() !== report.commit) { stale = true; report = null; }
  }
  const list = Array.isArray(fy) ? fy : fy.features ?? [];
  const rows = list.map((f) => {
    const r = report?.features?.[f.id];
    const levels = [...new Set([...(f.levels ?? []), ...Object.keys(r?.levels ?? {})])];
    const lv = levels.map((l) => {
      const x = r?.levels?.[l];
      if (report && !x) return `${l}: not run at this version`;
      if (x && !(x.passed + x.failed)) return `${l}: skipped`;
      return x ? `${l}: ${x.failed ? `**${x.failed} failed**, ` : ''}${x.passed} passed` : `${l}: no result`;
    }).join('<br/>');
    return `| **${esc(f.name ?? f.id)}**${f.since ? `<br/>since ${esc(f.since)}` : ''} | ${esc(f.description ?? '')} | ${lv || '**not tested**'} | ${f.doc ? `[${esc(f.doc)}](https://github.com/${c.repo}/blob/${tag}/docs/${f.doc})` : ''} |`;
  });
  const head = report ? `Results from \`okf-test-report.json\` attached to release ${tag}${report.run ? ` ([CI run](${report.run}))` : ''}.` : stale ? `The test report attached to release ${tag} comes from a different commit, so results are not shown.` : `No test report is attached to release ${tag} yet, so results are not shown.`;
  return `\n## Features and tests\n\n${head}\n\n| Feature | What it does | Tests at ${tag} | Docs |\n|---|---|---|---|\n${rows.join('\n')}\n`;
}

const results = [];
const byArea = Object.fromEntries(areas.map((a) => [a.slug, []]));

await mapLimit(reg.components, 8, async (c) => {
  const area = AREA[c.capability];
  if (!area) throw new Error(`${c.id}: unknown capability ${c.capability}`);
  const dir = path.join(OUT, c.capability, c.id);
  const r = { id: c.id, repo: c.repo, capability: c.capability, status: 'ok', pages: 0, notes: [], withheld: [] };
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
    }
    for (const [a, b] of assetData) writeFile(path.join(dir, a.slice(5)), b);

    // ---- architecture
    let arch = `\n## Architecture\n\nThis component has not published an architecture model yet. Its CI renders \`docs/architecture.svg\` from \`docs/architecture.yaml\`; see [the architecture contract](https://github.com/krateo-platformops/krateo-docs/blob/main/CONTRIBUTING.md#architecture-diagram).\n`;
    if (files.has('docs/architecture.svg')) {
      writeFile(path.join(dir, 'architecture.svg'), await rawFile(c.repo, tag, 'docs/architecture.svg'));
      arch = `\n## Architecture\n\n![${esc(c.title)} architecture](./architecture.svg)\n\nRendered by ${c.repo} CI from \`docs/architecture.yaml\` at ${tag}.\n`;
    }

    // ---- index page from the template
    const [ifm] = files.has('docs/index.md') ? splitFrontmatter((await rawFile(c.repo, tag, 'docs/index.md')).toString('utf8')) : [{}];
    const about = kept.find((k) => k.target === 'overview.md')?.fm.description ?? ifm.description;
    const desc = typeof about === 'string' && !privateHit(about) ? about : '';
    const pinNote = c.pin ? `pinned by installer ${pins.installerVersion}` : 'installed separately; not pinned by the installer';
    const listed = fs.existsSync(dir) ? r.pages : 0;
    const index = `---\ntitle: ${JSON.stringify(c.title)}\n${desc ? `description: ${JSON.stringify(desc)}\n` : ''}sidebar_position: 1\ncustom_edit_url: null\nmdx: {format: md}\ncomponent: ${c.id}\n---\n\n${desc ? desc + '\n' : ''}
| At a glance | |
|---|---|
| Version | **${version}** (${pinNote}) |
| Repository | [${c.repo}](https://github.com/${c.repo}/tree/${tag}) |
| Capability area | [${area.title}](../) |
| Source of these pages | \`docs/\` at tag \`${tag}\` |
${chartsTable(c)}${arch}${await featuresSection(c, tag, files)}
## Pages

${listed ? 'The pages in this section are taken unchanged from the repo\'s `docs/` folder at this version. Edit them in the component repo, not here.' : 'This repo has no reader-facing pages in `docs/` yet.'}
`;
    writeFile(path.join(dir, 'index.md'), index);
    if (!listed) r.notes.push('no reader-facing pages in docs/');
  } catch (e) {
    r.status = 'error'; r.notes.push(e.message);
    writeFile(path.join(dir, 'index.md'), `---\ntitle: ${JSON.stringify(c.title)}\nsidebar_position: 1\nmdx: {format: md}\ncomponent: ${c.id}\n---\n\n:::warning[Not available]\nThe docs for this component could not be built: ${e.message.replace(/[<>{}]/g, '')}.\n:::\n\nRepository: [${c.repo}](https://github.com/${c.repo}).\n`);
  }
});

// ---- capability index pages and catalog
const upstream = reg.upstream ?? [];
for (const a of areas) {
  const cs = byArea[a.slug];
  const also = reg.components.filter((c) => c.alsoIn?.includes(a.slug));
  const up = upstream.filter((u) => u.capability === a.slug);
  writeFile(path.join(OUT, a.slug, 'index.md'), `---\ntitle: ${JSON.stringify(a.title)}\nsidebar_position: ${areas.indexOf(a) + 1}\ncustom_edit_url: null\nmdx: {format: md}\n---\n\n${a.summary}\n\n| Component | Version | Repository |\n|---|---|---|\n${cs.map((c) => { const r = results.find((x) => x.id === c.id); return `| [${c.title}](./${c.id}/) | ${r.version ?? '—'} | [${c.repo}](https://github.com/${c.repo}) |`; }).join('\n')}\n${also.length ? `\nAlso used in this area: ${also.map((c) => `[${c.title}](../${c.capability}/${c.id}/)`).join(', ')}.\n` : ''}${up.length ? `\n### Third-party projects Krateo packages\n\n${up.map((u) => `- [${u.name}](${u.url})${u.charts.length ? ` (charts: ${u.charts.map((x) => `\`${x}\``).join(', ')})` : ''}`).join('\n')}\n` : ''}`);
}

// Coverage: every pinned component is documented, upstream, or listed as not documented yet.
const documented = new Set(reg.components.flatMap((c) => [...(c.charts ?? []), c.pin].filter(Boolean)));
const up = new Set(upstream.flatMap((u) => u.charts));
const pending = new Set(reg.undocumented ?? []);
const isPublic = (p) => !p.repo || (reg.publicRegistries ?? []).some((r) => p.repo.includes(r));
const missing = Object.entries(pins.components).filter(([n]) => !n.startsWith('bootstrap:') && n !== 'installer' && !documented.has(n) && !up.has(n) && !pending.has(n));
const uncovered = missing.filter(([, p]) => isPublic(p)).map(([n]) => n);

writeFile(path.join(OUT, 'index.md'), `---\ntitle: Components\nslug: /\nsidebar_position: 0\ncustom_edit_url: null\nmdx: {format: md}\n---\n\nEvery public component of Krateo PlatformOps, at the versions installer **${pins.installerVersion}** pins. Each page is generated from the component's own repo.\n\n${areas.map((a) => `## [${a.title}](./${a.slug}/)\n\n${byArea[a.slug].map((c) => `- [${c.title}](./${a.slug}/${c.id}/) ${results.find((x) => x.id === c.id).version ?? ''}`).join('\n')}`).join('\n\n')}\n`);

// ---- sidebar
const ids = (cap, id) => {
  const d = path.join(OUT, cap, id);
  const out = [];
  const walk = (p) => { for (const f of fs.readdirSync(p, { withFileTypes: true })) { const fp = path.join(p, f.name); if (f.isDirectory()) walk(fp); else if (/\.md$/.test(f.name) && f.name !== 'index.md') out.push(path.relative(OUT, fp).replace(/\.md$/, '')); } };
  if (fs.existsSync(d)) walk(d);
  const rank = (x) => { const n = path.basename(x); const i = ORDER.indexOf(n); return (x.split('/').length > 3 ? 100 : 0) + (i >= 0 ? i : 50); };
  return out.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
};
const sb = [{ type: 'doc', id: 'index', label: 'All components' }, ...areas.map((a) => ({
  type: 'category', label: a.title, link: { type: 'doc', id: `${a.slug}/index` }, collapsed: true,
  items: [
    ...byArea[a.slug].map((c) => (!ids(a.slug, c.id).length ? { type: 'doc', label: c.title, id: `${a.slug}/${c.id}/index` } : { type: 'category', label: c.title, collapsed: true, link: { type: 'doc', id: `${a.slug}/${c.id}/index` }, items: ids(a.slug, c.id) })),
    ...reg.components.filter((c) => c.alsoIn?.includes(a.slug)).map((c) => ({ type: 'link', label: `${c.title} ↗`, href: `/components/${c.capability}/${c.id}` })),
  ],
}))];
writeFile(path.join(GEN, 'components-sidebar.json'), JSON.stringify(sb, null, 2));
writeFile(path.join(GEN, 'components-report.json'), JSON.stringify({ installerVersion: pins.installerVersion, results, uncovered }, null, 2));

const bad = results.filter((r) => r.status !== 'ok');
const withheld = results.flatMap((r) => r.withheld);
summary(`### Components\n| Component | Version | Tag | Pages | Notes |\n|---|---|---|---|---|\n${results.map((r) => `| ${r.id} | ${r.version ?? ''} | ${r.tag ?? ''} | ${r.pages} | ${[...r.notes, ...(r.withheld.length ? [`withheld (private terms): ${r.withheld.join(', ')}`] : [])].join('; ')} |`).join('\n')}\n\n${uncovered.length ? `**Pinned but not documented, upstream or listed as undocumented:** ${uncovered.join(', ')}` : 'Every pinned component is documented, credited upstream, or listed as not documented yet.'}`);
console.log(`components: ${results.length - bad.length}/${results.length} built, ${results.reduce((a, r) => a + r.pages, 0)} pages${bad.length ? `; failed: ${bad.map((b) => `${b.id} (${b.notes[0]})`).join(', ')}` : ''}${withheld.length ? `; ${withheld.length} pages withheld for private terms` : ''}${uncovered.length ? `; uncovered pins: ${uncovered.join(', ')}` : ''}`);
if (strict && (bad.length || uncovered.length)) process.exit(1);
