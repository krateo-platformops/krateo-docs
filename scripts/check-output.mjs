// Checks on the built site that Docusaurus does not do itself. Run after "npm run build".
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, privateTerms, readJson, summary } from './lib/util.mjs';

const BUILD = path.join(ROOT, 'build');
const problems = [];
const files = fs.readdirSync(BUILD, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name));
const rel = (f) => path.relative(BUILD, f);
const has = (p) => fs.existsSync(path.join(BUILD, p));

for (const p of ['index.html', '404.html', 'llms.txt', 'next/get-started/index.html', 'components/index.html', 'components/reference/ready-reasons/index.html', 'components/reference/repositories/index.html']) if (!has(p)) problems.push(`missing ${p}`);
// Algolia replaces the local index when its keys are set.
if (!process.env.ALGOLIA_APP_ID && !has('search/current.json')) problems.push('missing search/current.json');
// Docusaurus writes no sitemap for the preview, which is noindex.
if ((process.env.SITE_URL ?? '').includes('docs.krateo.io') && !has('sitemap.xml')) problems.push('missing sitemap.xml');

// Every component has a page and a Markdown copy.
const { results } = readJson('generated/components-report.json');
for (const r of results) {
  const base = `components/${r.capability}/${r.id}`;
  if (!has(`${base}/index.html`)) problems.push(`missing ${base}/index.html`);
  if (!has(`${base}.md`)) problems.push(`missing ${base}.md`);
}

// Nothing private, in any text file, whatever produced it. The term itself is not printed: CI logs are public.
const strict = privateTerms();
const written = privateTerms({ generated: false });
const MENU_LINK = /href="?[^\s">]*\/next\/agentiko\/?"?>(<span[^>]*>)?(meet )?agentiko</g;
let scanned = 0;
for (const f of files) {
  if (!/\.(html|md|txt|js|css|json|xml|svg|map)$/.test(f)) continue;
  scanned++;
  const text = fs.readFileSync(f, 'utf8').toLowerCase();
  const component = /^components[./]/.test(rel(f));
  // Every page shows the menu, so on component pages the link to the assistant's section doesn't count.
  const own = component ? text.replace(MENU_LINK, '') : text;
  if ((component ? strict : written).some((t) => own.includes(t))) problems.push(`private term in ${rel(f)}`);
  // MDX parsed as plain Markdown shows its imports as text.
  if (f.endsWith('.html') && /<p>import \w+ from /i.test(text)) problems.push(`MDX shown as text in ${rel(f)}`);
  // The portal reserves signal yellow for "an agent is executing".
  if (f.endsWith('.css') && text.includes('#e8ff00')) problems.push(`agent signal colour in ${rel(f)}`);
  if (f.endsWith('.css') && /fonts\.(googleapis|gstatic)\.com/.test(text)) problems.push(`third-party font in ${rel(f)}`);
}

// Krateo runs on any infrastructure, so no page should make one cloud's service the default.
// A search can't judge that: these are lines for a person to read, and they never fail the build.
const CLOUD = /\b(GKE|EKS|AKS|GCP|GCR|Vertex ?AI|GeminiVertexAI|Google Cloud|Artifact Registry|Workload Identity|Bedrock|ECR|(standard|premium)-rwo|gp[23]|mirror\.gcr\.io|pkg\.dev)\b/i;
const DEFAULT = /\b(defaults?|ships?|required?|requires|must|only|needs?)\b/i;
const review = [];
for (const dir of ['docs', 'generated/components']) {
  for (const f of fs.readdirSync(path.join(ROOT, dir), { recursive: true }).map(String).filter((x) => x.endsWith('.md')).sort()) {
    fs.readFileSync(path.join(ROOT, dir, f), 'utf8').split('\n').forEach((l, i) => { if (CLOUD.test(l) && DEFAULT.test(l)) review.push(`${dir}/${f}:${i + 1}: ${l.trim().slice(0, 160)}`); });
  }
}
if (review.length) {
  console.log(`${process.env.GITHUB_ACTIONS ? '::warning::' : ''}${review.length} lines may make a cloud service the default; see the job summary`);
  summary(`### Cloud-specific defaults to review\n${review.map((r) => `- \`${r.replace(/`/g, "'")}\``).join('\n')}`);
  if (!process.env.GITHUB_ACTIONS) console.log(review.join('\n'));
}

summary(`### Built site\n${files.length} files, ${scanned} scanned. ${problems.length ? `\n\n- ${problems.join('\n- ')}` : 'No problems found.'}`);
console.log(problems.length ? problems.join('\n') : `built site OK: ${files.length} files, ${scanned} scanned for private terms`);
process.exit(problems.length ? 1 : 0);
