// One navigation for the whole site: the hand-written pages of each capability area, followed by the
// components that implement it. Docusaurus keeps the two in separate instances, so each sidebar links
// to the pages of the other.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

type Component = {id: string; title: string; group: string; audience: string[]; doc: string; pages: string[]};
type Area = {area: string; title: string; components: Component[]; also: {title: string; href: string; audience: string[]}[]};
type Item = Record<string, unknown>;

const file = 'generated/components-sidebar.json';
export const areas: Area[] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
const heading = (value: string): Item => ({type: 'html', value, className: 'menu-group', defaultStyle: true});

// The role picker dims entries by class (src/css/custom.css), so it works without re-rendering the menu.
export const audienceClass = (audience?: string[], draft = false): string | undefined =>
  [...(audience?.length ? ['has-audience', ...audience.map((a) => `for-${a}`)] : []), ...(draft ? ['is-draft'] : [])].join(' ') || undefined;

export const REFERENCE = [
  {title: 'Component catalog', id: 'index', href: '', audience: ['eval', 'plat', 'auth']},
  {title: 'Feature test report', id: 'reference/feature-tests', href: '/reference/feature-tests', audience: ['eval', 'plat', 'sre']},
  {title: 'Compatibility matrix', id: 'reference/compatibility', href: '/reference/compatibility', audience: ['eval', 'plat', 'sre']},
  {title: 'CRD reference', id: 'reference/kinds', href: '/reference/kinds', audience: ['plat', 'auth', 'sec']},
  {title: 'Ready reasons', id: 'reference/ready-reasons', href: '/reference/ready-reasons', audience: ['sre', 'plat', 'dev']},
];

function grouped(a: Area, item: (c: Component) => Item): Item[] {
  const out: Item[] = [];
  let last = ''; // components arrive sorted by group
  for (const c of a.components) {
    if (c.group !== last) out.push(heading(c.group));
    last = c.group;
    out.push(item(c));
  }
  if (a.also.length) out.push(heading('Also used here'), ...a.also.map((x) => ({type: 'link', label: x.title, href: x.href, className: audienceClass(x.audience)})));
  return out;
}

/** Component links for one section of the hand-written docs. `base` is /components or /components/<version>. */
export function componentItems(section: string, base: string): Item[] {
  if (!areas.length) return [];
  const link = (label: string, href: string, audience: string[]): Item => ({type: 'link', label, href: base + href, className: audienceClass(audience)});
  if (section === 'reference') return [heading('Generated from the components'), ...REFERENCE.map((r) => link(r.title, r.href || '/', r.audience))];
  const a = areas.find((x) => x.area === section);
  return a ? grouped(a, (c) => link(c.title, `/${a.area}/${c.id}`, c.audience)) : [];
}

type Page = {title: string; href: string; className?: string};
function guides(dir: string): {section: string; title: string; pages: Page[]} {
  const section = dir.replace(/^\d+-/, '');
  const meta = JSON.parse(fs.readFileSync(path.join('docs', dir, '_category_.json'), 'utf8')) as {label: string};
  const pages = fs.readdirSync(path.join('docs', dir)).filter((f) => f.endsWith('.md')).map((f) => {
    const fm = yaml.load(fs.readFileSync(path.join('docs', dir, f), 'utf8').split(/^---$/m)[1]) as {title: string; sidebar_label?: string; sidebar_position?: number; slug?: string; audience?: string[]; status?: string};
    return {title: fm.sidebar_label ?? fm.title, href: `/next${fm.slug ?? `/${section}/${f.slice(0, -3)}`}`, position: fm.sidebar_position ?? 99, className: audienceClass(fm.audience, fm.status === 'draft')};
  }).sort((a, b) => a.position - b.position).map(({position, ...p}) => p);
  return {section, title: meta.label, pages};
}

/** The sidebar of the component pages: the same sections, with the guides as links. */
export function componentsSidebar(): Item[] {
  const link = (p: Page): Item => ({type: 'link', label: p.title, href: p.href, className: p.className, customProps: {guide: true}});
  return fs.readdirSync('docs').filter((d) => /^\d+-/.test(d)).sort().map((d) => {
    const {section, title, pages} = guides(d);
    const a = areas.find((x) => x.area === section);
    const own: Item[] = section === 'reference'
      ? [heading('Generated from the components'), ...REFERENCE.map((r) => ({type: 'doc', id: r.id, label: r.title, className: audienceClass(r.audience)}))]
      : a ? grouped(a, (c) => c.pages.length
        ? {type: 'category', label: c.title, collapsed: true, className: audienceClass(c.audience), link: {type: 'doc', id: c.doc}, items: c.pages}
        : {type: 'doc', label: c.title, id: c.doc, className: audienceClass(c.audience)}) : [];
    return {type: 'category', label: title, collapsed: true, ...(a ? {link: {type: 'doc', id: `${section}/index`}} : {}), items: [...pages.map(link), ...own]};
  });
}
