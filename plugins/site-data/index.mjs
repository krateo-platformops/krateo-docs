// Exposes data/capabilities.yaml to React pages as global data (usePluginData('site-data')).
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

export default function siteData(context) {
  const file = path.join(context.siteDir, 'data/capabilities.yaml');
  return {
    name: 'site-data',
    getPathsToWatch: () => [file],
    loadContent: async () => yaml.load(fs.readFileSync(file, 'utf8')),
    contentLoaded: async ({content, actions}) => actions.setGlobalData(content),
  };
}
