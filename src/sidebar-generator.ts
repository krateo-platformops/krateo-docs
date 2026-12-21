import fs from 'node:fs';
import type {PluginOptions} from '@docusaurus/plugin-content-docs';
import {audienceClass, componentItems} from './nav';

type Any = Record<string, any>; // the item types are not exported
const frozen: string[] = fs.existsSync('components_versions.json') ? JSON.parse(fs.readFileSync('components_versions.json', 'utf8')) : [];

/** The default sidebar, plus role and draft marks on each page and the component links of each section. */
export const sidebarItemsGenerator: NonNullable<PluginOptions['sidebarItemsGenerator']> = async ({defaultSidebarItemsGenerator, ...args}) => {
  const items = (await defaultSidebarItemsGenerator(args)) as Any[];
  const version = args.version.versionName;
  const base = version === 'current' ? '/components' : frozen.includes(version) ? `/components/${version}` : null;
  const docs = new Map(args.docs.map((d) => [d.id, d.frontMatter as Any]));
  const mark = (i: Any): Any => {
    if (i.type === 'category') {
      const section = i.link?.id?.match(/^([\w-]+)\/index$/)?.[1];
      return {...i, items: [...i.items.map(mark), ...(section && base ? componentItems(section, base) : [])]};
    }
    const fm = docs.get(i.id);
    const className = i.type === 'doc' && fm ? audienceClass(fm.audience, fm.status === 'draft') : undefined;
    return className ? {...i, className} : i;
  };
  return items.map(mark) as any;
};
