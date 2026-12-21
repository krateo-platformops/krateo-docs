// Exposes the capability areas and the reader roles (with their reading paths) to React components:
// usePluginData('site-data').
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const FILES = ['data/capabilities.yaml', 'data/roles.yaml'];

export default function siteData(context) {
  const at = (p) => path.join(context.siteDir, p);
  const read = (p) => yaml.load(fs.readFileSync(at(p), 'utf8'));
  const frontmatter = (p) => yaml.load(fs.readFileSync(p, 'utf8').split(/^---$/m)[1]);
  return {
    name: 'site-data',
    getPathsToWatch: () => FILES.map(at),
    async loadContent() {
      const {areas} = read(FILES[0]);
      const dirs = Object.fromEntries(fs.readdirSync(at('docs')).filter((d) => /^\d+-/.test(d)).map((d) => [d.replace(/^\d+-/, ''), d]));
      const where = (section) => areas.find((a) => a.slug === section)?.title ?? (section === 'reference' ? 'Reference' : 'Get started');
      const step = (id) => {
        if (id.startsWith('/components/')) {
          const base = at(`generated${id}`);
          const file = [`${base}.md`, `${base}/index.md`].find((f) => fs.existsSync(f));
          return file ? {title: frontmatter(file).title, href: id, where: where(id.split('/')[2])} : null;
        }
        const [section, name] = id.split('/');
        const file = at(`docs/${dirs[section]}/${name}.md`);
        if (!dirs[section] || !fs.existsSync(file)) throw new Error(`data/roles.yaml: no page "${id}"`);
        const fm = frontmatter(file);
        return {title: fm.title, href: `/next${fm.slug ?? `/${id}`}`, where: where(section)};
      };
      return {
        areas: areas.map(({slug, title, summary}) => ({slug, title, summary})),
        roles: read(FILES[1]).roles.map((r) => ({...r, path: r.path.map(step).filter(Boolean)})),
      };
    },
    contentLoaded: async ({content, actions}) => actions.setGlobalData(content),
  };
}
