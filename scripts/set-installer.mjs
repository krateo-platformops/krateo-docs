// Move the site to an installer version: node scripts/set-installer.mjs [version]   (default: latest tag)
// Updates data/site.yaml and, if the frontend pin moved, data/tokens.lock.json.
// --print writes the version the site is on.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readYaml } from './lib/util.mjs';

const s = readYaml('data/site.yaml');
const arg = process.argv[2] ?? '';
if (arg === '--print') { console.log(s.installerVersion); process.exit(0); }

let version = arg;
if (!version) {
  const refs = execFileSync('git', ['ls-remote', '--tags', '--refs', `https://github.com/${s.installerRepo}`], { encoding: 'utf8' });
  version = refs.split('\n').map((l) => l.split('refs/tags/')[1]).filter((t) => /^\d+\.\d+\.\d+$/.test(t ?? ''))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1);
}
if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) throw new Error(`not an installer version: "${version}"`);

const file = path.join(ROOT, 'data/site.yaml');
fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/^installerVersion: .*$/m, `installerVersion: "${version}"`));
const run = (...args) => execFileSync('node', args, { cwd: ROOT, stdio: 'inherit' });
run('scripts/resolve-pins.mjs');
run('scripts/tokens.mjs', '--update');
console.log(`installer ${s.installerVersion} -> ${version}`);
