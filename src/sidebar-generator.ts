import fs from 'node:fs';
import type {PluginOptions} from '@docusaurus/plugin-content-docs';
import {componentItems, draftClass} from './nav';

type Any = Record<string, any>; // the item types are not exported
const frozen: string[] = fs.existsSync('components_versions.json') ? JSON.parse(fs.readFileSync('components_versions.json', 'utf8')) : [];

// Sections whose sidebar lists only the guides: their components stay in the Components area.
const GUIDES_ONLY = new Set(['self-service']);

/** The default sidebar, plus a draft mark on each page and the component links of each section. */
export const sidebarItemsGenerator: NonNullable<PluginOptions['sidebarItemsGenerator']> = async ({defaultSidebarItemsGenerator, ...args}) => {
  const items = (await defaultSidebarItemsGenerator(args)) as Any[];
  const version = args.version.versionName;
  const base = version === 'current' ? '/components' : frozen.includes(version) ? `/components/${version}` : null;
  const docs = new Map(args.docs.map((d) => [d.id, d.frontMatter as Any]));
  const mark = (i: Any): Any => {
    if (i.type === 'category') {
      const section = i.link?.id?.match(/^([\w-]+)\/index$/)?.[1];
      const components = section && base && !GUIDES_ONLY.has(section) ? componentItems(section, base) : [];
      return {...i, items: [...i.items.map(mark), ...components]};
    }
    const fm = docs.get(i.id);
    const className = i.type === 'doc' && fm ? draftClass(fm.status) : undefined;
    return className ? {...i, className} : i;
  };
  return items.map(mark) as any;
};
