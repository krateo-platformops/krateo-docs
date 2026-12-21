// Resolve the version of every component from the installer's own pins.
// Writes generated/pins.json: { installerVersion, components: { name: { version, repo?, feature? } } }
import yaml from 'js-yaml';
import { rawFile, site, writeFile, summary } from './lib/util.mjs';

const s = site();
const ref = s.installerVersion;
const pinsRaw = await rawFile(s.installerRepo, ref, s.pinsPath);
if (!pinsRaw) throw new Error(`${s.pinsPath} not found in ${s.installerRepo}@${ref}`);
const pins = yaml.load(pinsRaw.toString('utf8'));
const chart = yaml.load((await rawFile(s.installerRepo, ref, s.chartPath)).toString('utf8'));

const components = {};
for (const c of pins.components ?? []) {
  components[c.name] = { version: String(c.version), chart: c.chart ?? c.name, feature: c.feature ?? null, repo: c.repo ?? null };
}
for (const dep of chart.dependencies ?? []) {
  components[`bootstrap:${dep.name}`] = { version: String(dep.version), chart: dep.name, repo: dep.repository ?? null };
}
components.installer = { version: ref, chart: 'installer' };

writeFile('generated/pins.json', JSON.stringify({ installerVersion: ref, components }, null, 2));
console.log(`pins: installer ${ref}, ${Object.keys(components).length} entries`);
summary(`### Pins\nInstaller **${ref}**: ${Object.keys(components).length} components resolved.`);
