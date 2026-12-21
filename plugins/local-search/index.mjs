// Search without an external service. Writes one index per docs version to generated/static/search/
// (a static directory), which the search box downloads when the reader first uses it. Pages are indexed by
// title, headings and opening text; the current version also has charts, kinds, features and Ready reasons.
// Replaced by Algolia when its keys are set (docusaurus.config.ts).
import fs from 'node:fs';
import path from 'node:path';

const TEXT_LIMIT = 1500;
const plain = (md) => md
  .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '')
  .replace(/^(```|~~~)[\s\S]*?^\1/gm, ' ')
  .replace(/^:::.*$|^import .*$/gm, ' ')
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/<[^>]+>|[`*_|#>\\]/g, ' ')
  .replace(/\s+/g, ' ').trim();
const headings = (md) => [...md.replace(/^(```|~~~)[\s\S]*?^\1/gm, '').matchAll(/^#{2,4}\s+(.+?)(?:\s*\{#[\w-]+\})?\s*$/gm)].map((m) => plain(m[1]));

export default function localSearch(context) {
  const out = path.join(context.siteDir, 'generated/static/search');
  return {
    name: 'local-search',
    getThemePath: () => './theme',
    getTypeScriptThemePath: () => './theme',
    async allContentLoaded({allContent}) {
      const byVersion = new Map();
      for (const [instance, content] of Object.entries(allContent['docusaurus-plugin-content-docs'] ?? {})) {
        for (const v of content.loadedVersions) {
          const list = byVersion.get(v.versionName) ?? byVersion.set(v.versionName, []).get(v.versionName);
          for (const d of v.docs) {
            if (d.unlisted) continue;
            const md = fs.readFileSync(path.join(context.siteDir, d.source.replace(/^@site\//, '')), 'utf8');
            const fm = d.frontMatter;
            list.push({
              t: d.title, u: d.permalink,
              k: instance === 'components' ? (fm.type === 'component' ? 'Component' : fm.component ? fm.component : 'Reference') : (fm.type ?? 'page'),
              s: d.description, h: headings(md).join(' · '), x: plain(md).slice(0, TEXT_LIMIT),
              ...(fm.status === 'draft' ? {d: 1} : {}),
            });
          }
        }
      }
      const extra = path.join(context.siteDir, 'generated/search-extra.json');
      if (fs.existsSync(extra) && byVersion.has('current')) {
        const base = context.baseUrl.replace(/\/$/, '');
        for (const {u, h, q, ...e} of JSON.parse(fs.readFileSync(extra, 'utf8'))) {
          byVersion.get('current').push({...e, u: `${base}${u}${q ? `?q=${encodeURIComponent(q)}` : ''}${h ? `#${h}` : ''}`});
        }
      }
      fs.rmSync(out, {recursive: true, force: true});
      fs.mkdirSync(out, {recursive: true});
      for (const [v, list] of byVersion) fs.writeFileSync(path.join(out, `${v}.json`), JSON.stringify(list));
    },
  };
}
