// Exposes the capability areas to React components:
// usePluginData('site-data').
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const FILE = 'data/capabilities.yaml';

export default function siteData(context) {
  const at = (p) => path.join(context.siteDir, p);
  const read = (p) => yaml.load(fs.readFileSync(at(p), 'utf8'));
  return {
    name: 'site-data',
    getPathsToWatch: () => [at(FILE)],
    async loadContent() {
      const {areas} = read(FILE);
      return {areas: areas.map(({slug, title, summary}) => ({slug, title, summary}))};
    },
    contentLoaded: async ({content, actions}) => actions.setGlobalData(content),
  };
}
