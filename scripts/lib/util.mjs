// Shared helpers for the site build scripts. No network access happens outside these helpers.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
export const GEN = path.join(ROOT, 'generated');

export const readYaml = (p) => yaml.load(fs.readFileSync(path.join(ROOT, p), 'utf8'));
export const readJson = (p) => JSON.parse(fs.readFileSync(path.isAbsolute(p) ? p : path.join(ROOT, p), 'utf8'));
export const writeFile = (p, data) => {
  const abs = path.isAbsolute(p) ? p : path.join(ROOT, p);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, data);
};

export const site = () => {
  const s = readYaml('data/site.yaml');
  if (process.env.INSTALLER_VERSION) s.installerVersion = process.env.INSTALLER_VERSION;
  return s;
};

const headers = (extra = {}) => {
  const h = { 'User-Agent': 'krateo-docs-build', ...extra };
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
};

// GitHub's file server answers 503 for up to a minute when it's overloaded, so wait longer after each try.
const TRIES = 7;
const WAIT_MS = Number(process.env.FETCH_WAIT_MS ?? 1000);

// Never more than this many requests at once: more connections make the 503 more likely.
const AT_ONCE = 8;
let running = 0;
const waiting = [];
async function limited(url, init) {
  if (running >= AT_ONCE) await new Promise((go) => waiting.push(go));
  else running++;
  try {
    const res = await fetch(url, init);
    // Read the body here, so that the connection is free before the next request starts.
    const body = await res.arrayBuffer();
    return new Response([204, 205, 304].includes(res.status) ? null : body, { status: res.status, statusText: res.statusText, headers: res.headers });
  } finally {
    const next = waiting.shift();
    if (next) next(); else running--;
  }
}

export async function fetchOk(url, opts = {}, tries = TRIES) {
  for (let attempt = 1; ; attempt++) {
    let problem;
    try {
      const res = await limited(url, { ...opts, headers: headers(opts.headers) });
      if (res.ok) return res;
      if (res.status === 404) return null;
      if ((res.status === 403 || res.status === 429) && res.headers.get('x-ratelimit-remaining') === '0') {
        return Promise.reject(new Error(`GitHub API rate limit reached (${url}). Set GITHUB_TOKEN, e.g. GITHUB_TOKEN=$(gh auth token).`));
      }
      problem = `${res.status} ${res.statusText}`;
      // Other 4xx answers don't change by asking again.
      if (res.status < 500 && res.status !== 408 && res.status !== 429 && attempt >= 3) throw new Error(`${problem} for ${url}`, { cause: 'final' });
    } catch (e) {
      if (e.cause === 'final') throw e;
      problem = `${e.message}${e.cause?.code ? ` (${e.cause.code})` : ''}`;
    }
    if (attempt >= tries) throw new Error(`${problem} for ${url}`);
    await new Promise((r) => setTimeout(r, WAIT_MS * 2 ** (attempt - 1) * (0.75 + Math.random() / 2)));
  }
}

const RAW_URL = process.env.RAW_URL ?? 'https://raw.githubusercontent.com';

/** Raw file from a public repo at a ref. Returns null on 404. */
export async function rawFile(repo, ref, filePath) {
  let res;
  try {
    res = await fetchOk(`${RAW_URL}/${repo}/${encodeURIComponent(ref)}/${filePath}`, {}, 4);
  } catch (e) {
    // The file server and the API fail independently. The API has an hourly limit, so it's only the second choice.
    console.warn(`warning: ${e.message}; asking the GitHub API instead`);
    res = await fetchOk(`https://api.github.com/repos/${repo}/contents/${filePath.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(ref)}`, {
      headers: { Accept: 'application/vnd.github.raw+json' },
    });
  }
  return res ? Buffer.from(await res.arrayBuffer()) : null;
}

export const summary = (md) => {
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
};

/** Every path in a repo at a ref (git tree, recursive). */
export async function treePaths(repo, ref) {
  const res = await fetchOk(`https://api.github.com/repos/${repo}/git/trees/${ref.split('/').map(encodeURIComponent).join('/')}?recursive=1`, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!res) return null;
  const j = await res.json();
  if (j.truncated) console.warn(`warning: tree of ${repo}@${ref} is truncated`);
  return j.tree.filter((e) => e.type === 'blob').map((e) => e.path);
}

/** Run fn over items, at most `limit` at a time, keeping order. */
export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); }
  }));
  return out;
}

/**
 * Terms that must never reach the public site. The assistant's organization is always withheld. Its name belongs
 * only on the pages written for it in docs/, so `generated` text, which comes from other repos, withholds that too.
 * The rest are confidential,
 * so they come from the PRIVATE_TERMS secret (one per line) or data/private-terms.local.txt (gitignored).
 * With REQUIRE_PRIVATE_TERMS=1 (every deploy) a missing list stops the build instead of passing silently.
 */
export function privateTerms({ generated = true } = {}) {
  const local = path.join(ROOT, 'data/private-terms.local.txt');
  const own = `${process.env.PRIVATE_TERMS ?? ''}\n${fs.existsSync(local) ? fs.readFileSync(local, 'utf8') : ''}`
    .split('\n').map((t) => t.trim().toLowerCase()).filter((t) => t && !t.startsWith('#'));
  if (!own.length) {
    if (process.env.REQUIRE_PRIVATE_TERMS === '1') throw new Error('PRIVATE_TERMS is not set. Add the repo secret before deploying.');
    console.warn('warning: PRIVATE_TERMS is not set; only the built-in terms are checked');
  }
  return ['krateo-agentiko', ...(generated ? ['agentiko'] : []), ...own];
}
