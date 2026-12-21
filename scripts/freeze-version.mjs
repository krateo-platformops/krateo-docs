// Freeze the current docs and component pages as a version: node scripts/freeze-version.mjs <version>
// Run "npm run site:prepare" first. MAKE_DEFAULT=true also makes it the version shown at "/".
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJson } from './lib/util.mjs';

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(version ?? '')) throw new Error(`not a version: "${version ?? ''}"`);
if (readJson('versions.json').includes(version)) throw new Error(`version ${version} already exists`);
if (!fs.existsSync(path.join(ROOT, 'generated/components/index.md'))) throw new Error('run "npm run site:prepare" first');
const run = (cmd) => execFileSync('npx', ['docusaurus', cmd, version], { cwd: ROOT, stdio: 'inherit' });
run('docs:version');
run('docs:version:components');
if (process.env.MAKE_DEFAULT === 'true') {
  const file = path.join(ROOT, 'data/site.yaml');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/^defaultVersion: .*$/m, `defaultVersion: "${version}"`));
}
