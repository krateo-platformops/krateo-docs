// Structured facts read from a component repo at its tag: the kinds it defines, what it requires,
// its Ready reasons, its features and its examples. Used by generate-components.mjs.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { ROOT, rawFile, fetchOk, mapLimit } from './util.mjs';

const NOT_SHIPPED = /(^|\/)(\.github|tests?|testdata|hack|examples?|fixtures|e2e|docs|vendor)(\/|$)/i;
const loose = (text) => { try { return yaml.load(text.split('\n').filter((l) => !l.includes('{{')).join('\n')); } catch { return null; } };

/** Kinds defined by CRDs in the repo: [{ kind, group, versions, scope }]. */
export async function readKinds(c, tag, paths) {
  const candidates = paths.filter((p) => /\.ya?ml$/.test(p) && !NOT_SHIPPED.test(p) && /crd|\.krateo\.io_/i.test(p) && !/Chart\.yaml$|values\.yaml$/.test(p));
  const found = new Map();
  for (const src of await mapLimit(candidates, 8, (p) => rawFile(c.repo, tag, p))) {
    for (const doc of (src?.toString('utf8') ?? '').split(/^---\s*$/m)) {
      if (!/^kind:\s*CustomResourceDefinition/m.test(doc)) continue;
      const y = loose(doc)?.spec;
      const group = y?.group ?? doc.match(/^  group:\s*["']?([\w.-]+)/m)?.[1];
      const kind = y?.names?.kind ?? doc.match(/^    kind:\s*["']?(\w+)/m)?.[1];
      if (!group || !kind) continue;
      const versions = (y?.versions ?? []).filter((v) => v?.served !== false && v?.name).map((v) => v.name);
      found.set(`${group}/${kind}`, { kind, group, versions, scope: y?.scope ?? '' });
    }
  }
  return [...found.values()].sort((a, b) => a.group.localeCompare(b.group) || a.kind.localeCompare(b.kind));
}

/** What each chart of the repo declares it needs: { all: {name: range}, byChart: { chart: {name: range} } }. */
export async function readRequires(c, tag, paths) {
  const charts = paths.filter((p) => !NOT_SHIPPED.test(p) && /^((helm|charts?)\/)?[^/]+\/Chart\.yaml$/.test(p));
  const all = {}, byChart = {};
  const floor = (v) => v?.match(/\d+(\.\d+)*/)?.[0] ?? '';
  for (const src of await mapLimit(charts, 8, (p) => rawFile(c.repo, tag, p))) {
    const y = loose(src?.toString('utf8') ?? '');
    if (!y?.name || (c.charts?.length && !c.charts.includes(y.name) && charts.length > 1)) continue;
    const own = byChart[y.name] = {};
    if (y.kubeVersion) own.Kubernetes = String(y.kubeVersion).replace(/-0\b/g, '').replace(/([<>]=?)(?=\d)/g, '$1 ');
    for (const [k, v] of Object.entries(y.annotations ?? {})) {
      const m = k.match(/^krateo\.io\/requires-(.+)$/);
      if (m && /^[<>=\s\d.,]+$/.test(String(v))) own[m[1]] = String(v); // "-reason" keys hold prose
    }
    for (const [k, v] of Object.entries(own)) if (!all[k] || floor(v).localeCompare(floor(all[k]), 'en', { numeric: true }) > 0) all[k] = v;
  }
  return { all, byChart };
}

const CLEARS = {
  controller: 'A later pass clears it.',
  spec: "Needs a change to a resource's spec.",
  metadata: "Needs a change to the resource's annotations or labels.",
  outside: 'Needs a change outside the resource.',
  deliberate: 'Someone set it on purpose; it clears when they undo it.',
};
const plain = (s) => String(s ?? '').replace(/\s*\(#\d+\)/g, '').trim();
const sentence = (s) => { const t = plain(s); return t ? t[0].toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.') : ''; };

/** Ready reasons from the files listed in data/components.yaml. Two schemas are in use; both are read. */
export async function readReasons(c, tag) {
  const out = [];
  for (const { file, object } of c.reasons ?? []) {
    const src = await rawFile(c.repo, tag, file);
    if (!src) throw new Error(`${file} is listed under "reasons" but does not exist at ${tag}`);
    const y = JSON.parse(src.toString('utf8'));
    for (const r of [...(y.reasons ?? []), ...(y._nonReadyRows ?? [])]) {
      if (!r.reason) continue; // a placeholder for reasons another component passes through
      const steady = r.clearance?.kind === 'steady' || (!r.action && r.status === 'True');
      out.push({
        object, condition: r.condition ?? r.type, status: r.status, reason: r.reason, since: r.sinceVersion ?? '',
        action: r.action ? sentence(r.action) : r.status === 'True' ? 'Nothing to do.' : "Read the condition's message.",
        clears: steady ? '' : sentence(r.clearance?.detail ?? CLEARS[r.clearsBy] ?? ''),
      });
    }
  }
  return out;
}

/**
 * Features and their test results: the component's own docs/features.yaml, or the interim list in data/interim/.
 * Results count only if the report comes from the commit that was released.
 */
export async function readFeatures(c, tag, files) {
  const interim = path.join(ROOT, 'data/interim', `${c.id}.features.yaml`);
  const own = files.has('docs/features.yaml');
  if (!own && !fs.existsSync(interim)) return null;
  const y = yaml.load(own ? (await rawFile(c.repo, tag, 'docs/features.yaml')).toString('utf8') : fs.readFileSync(interim, 'utf8'));
  const list = Array.isArray(y) ? y : y.features ?? [];
  if (!own) return { list, own, report: null, stale: false };
  let report = null, stale = false;
  const res = await fetchOk(`https://github.com/${c.repo}/releases/download/${encodeURIComponent(tag)}/okf-test-report.json`);
  if (res) { try { report = await res.json(); } catch { report = null; } }
  if (report) {
    const sha = await fetchOk(`https://api.github.com/repos/${c.repo}/commits/${encodeURIComponent(tag)}`, { headers: { Accept: 'application/vnd.github.sha' } });
    if (!sha || (await sha.text()).trim() !== report.commit) { stale = true; report = null; }
  }
  return { list, own, report, stale };
}

/** Folders and files directly under examples/. */
export const readExamples = (paths) => [...new Set(paths.filter((p) => /^examples?\/./.test(p) && !/^examples?\/README\.md$/i.test(p)).map((p) => p.split('/').slice(0, 2).join('/')))].sort();
