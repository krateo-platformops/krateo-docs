// One navigation for the whole site: the hand-written pages of each capability area, followed by the
// components that implement it. Docusaurus keeps the two in separate instances, so each sidebar links
// to the pages of the other.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

type Component = {id: string; title: string; group: string; doc: string; pages: string[]};
type Area = {area: string; title: string; components: Component[]; also: {title: string; href: string}[]};
type Item = Record<string, unknown>;

const file = 'generated/components-sidebar.json';
export const areas: Area[] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
const heading = (value: string): Item => ({type: 'html', value, className: 'menu-group', defaultStyle: true});

export const draftClass = (status?: string): string | undefined => (status === 'draft' ? 'is-draft' : undefined);

export const REFERENCE = [
  {title: 'Component catalog', id: 'index', href: ''},
  {title: 'Feature test report', id: 'reference/feature-tests', href: '/reference/feature-tests'},
  {title: 'Compatibility matrix', id: 'reference/compatibility', href: '/reference/compatibility'},
  {title: 'CRD reference', id: 'reference/kinds', href: '/reference/kinds'},
  {title: 'Ready reasons', id: 'reference/ready-reasons', href: '/reference/ready-reasons'},
  {title: 'Repository map', id: 'reference/repositories', href: '/reference/repositories'},
];

function grouped(a: Area, item: (c: Component) => Item): Item[] {
  const out: Item[] = [];
  let last = ''; // components arrive sorted by group
  for (const c of a.components) {
    if (c.group !== last) out.push(heading(c.group));
    last = c.group;
    out.push(item(c));
  }
  if (a.also.length) out.push(heading('Also used here'), ...a.also.map((x) => ({type: 'link', label: x.title, href: x.href})));
  return out;
}

/** Component links for one section of the hand-written docs. `base` is /components or /components/<version>. */
export function componentItems(section: string, base: string): Item[] {
  if (!areas.length) return [];
  const link = (label: string, href: string): Item => ({type: 'link', label, href: base + href});
  if (section === 'reference') return [heading('Generated from the components'), ...REFERENCE.map((r) => link(r.title, r.href || '/'))];
  const a = areas.find((x) => x.area === section);
  return a ? grouped(a, (c) => link(c.title, `/${a.area}/${c.id}`)) : [];
}

type Page = {title: string; href: string; className?: string};
type Category = {label: string; position?: number};
const unnumbered = (name: string): string => name.replace(/^\d+-/, '');

/** The guides of one folder, as links, with each subfolder as a nested category, in sidebar order. */
function guideItems(dir: string, urlPath: string): Item[] {
  const full = path.join('docs', dir);
  const link = (p: Page): Item => ({type: 'link', label: p.title, href: p.href, className: p.className, customProps: {guide: true}});
  const entries = fs.readdirSync(full, {withFileTypes: true}).flatMap((e): {position: number; item: Item}[] => {
    if (e.isDirectory()) {
      const metaFile = path.join(full, e.name, '_category_.json');
      if (!fs.existsSync(metaFile)) return [];
      const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')) as Category;
      const items = guideItems(path.join(dir, e.name), `${urlPath}/${unnumbered(e.name)}`);
      const prefix = Number(e.name.match(/^(\d+)-/)?.[1]);
      return [{position: meta.position ?? (Number.isNaN(prefix) ? 99 : prefix), item: {type: 'category', label: meta.label, collapsed: true, items}}];
    }
    if (!e.name.endsWith('.md')) return [];
    const fm = yaml.load(fs.readFileSync(path.join(full, e.name), 'utf8').split(/^---$/m)[1]) as {title: string; sidebar_label?: string; sidebar_position?: number; slug?: string; status?: string};
    const page = {title: fm.sidebar_label ?? fm.title, href: `/next${fm.slug ?? `${urlPath}/${unnumbered(e.name.slice(0, -3))}`}`, className: draftClass(fm.status)};
    return [{position: fm.sidebar_position ?? 99, item: link(page)}];
  });
  return entries.sort((a, b) => a.position - b.position).map((x) => x.item);
}

function guides(dir: string): {section: string; title: string; items: Item[]} {
  const section = unnumbered(dir);
  const meta = JSON.parse(fs.readFileSync(path.join('docs', dir, '_category_.json'), 'utf8')) as Category;
  return {section, title: meta.label, items: guideItems(dir, `/${section}`)};
}

/** The sidebar of the component pages: the same sections, with the guides as links. */
export function componentsSidebar(): Item[] {
  return fs.readdirSync('docs').filter((d) => /^\d+-/.test(d)).sort().map((d) => {
    const {section, title, items: pages} = guides(d);
    const a = areas.find((x) => x.area === section);
    const own: Item[] = section === 'reference'
      ? [heading('Generated from the components'), ...REFERENCE.map((r) => ({type: 'doc', id: r.id, label: r.title}))]
      : a ? grouped(a, (c) => c.pages.length
        ? {type: 'category', label: c.title, collapsed: true, link: {type: 'doc', id: c.doc}, items: c.pages}
        : {type: 'doc', label: c.title, id: c.doc}) : [];
    return {type: 'category', label: title, collapsed: true, ...(a ? {link: {type: 'doc', id: `${section}/index`}} : {}), items: [...pages, ...own]};
  });
}
