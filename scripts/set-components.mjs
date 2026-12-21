// Move the components the installer does not pin (a fixed `version` in data/components.yaml) to their latest tag.
// node scripts/set-components.mjs [--dry-run]
// Only plain x.y.z tags count, and a version never moves backwards.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { ROOT, mapLimit, readYaml, summary } from './lib/util.mjs';

const cmp = (a, b) => a.localeCompare(b, 'en', { numeric: true });
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const file = path.join(ROOT, 'data/components.yaml');
const fixed = readYaml('data/components.yaml').components.filter((c) => c.version);

const latest = await mapLimit(fixed, 6, async (c) => {
  const { stdout } = await promisify(execFile)('git', ['ls-remote', '--tags', '--refs', `https://github.com/${c.repo}`]);
  const patterns = [c.tagPattern ?? ['{v}', 'v{v}']].flat()
    .map((p) => new RegExp(`^${esc(p).replace(esc('{v}'), '(\\d+\\.\\d+\\.\\d+)').replace(esc('{pin}'), esc(c.pin ?? ''))}$`));
  const found = stdout.split('\n').map((l) => l.split('refs/tags/')[1]).filter(Boolean)
    .map((t) => patterns.map((p) => t.match(p)?.[1]).find(Boolean)).filter(Boolean).sort(cmp).at(-1);
  if (!found) throw new Error(`${c.id}: no version tag in ${c.repo}`);
  return found;
});

let text = fs.readFileSync(file, 'utf8');
const moved = [];
fixed.forEach((c, i) => {
  if (cmp(latest[i], c.version) <= 0) return;
  // The entry runs from its id to the next one; only its own version line changes.
  const entry = new RegExp(`(^  - id: ${esc(c.id)}\\n(?:(?!  - id: ).*\\n)*?    version: )"[^"]*"`, 'm');
  if (!entry.test(text)) throw new Error(`${c.id}: version line not found in data/components.yaml`);
  text = text.replace(entry, (_, head) => `${head}"${latest[i]}"`);
  moved.push(`${c.id} ${c.version} -> ${latest[i]}`);
});
if (moved.length && !process.argv.includes('--dry-run')) fs.writeFileSync(file, text);
const report = moved.length ? moved.join('\n') : 'all fixed versions are current';
console.log(report);
summary(`### Components the installer does not pin\n${moved.length ? moved.map((m) => `- ${m}`).join('\n') : 'All current.'}`);
