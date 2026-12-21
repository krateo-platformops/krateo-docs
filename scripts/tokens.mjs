// Theme the site from the portal's own design tokens.
//
//   1. Fetch design/tokens/krateo-tokens.json from the frontend at the version the installer pins.
//   2. Verify its SHA-256 against data/tokens.lock.json (`--update` rewrites the lock when the pin moves).
//   3. Check WCAG contrast for every text/background pair the theme uses (4.5:1 text, 3:1 controls).
//   4. Write src/css/tokens.css (Infima variables, light and dark) and fetch the logos into static/brand/.
//
// Rules from the frontend: pick status colours by role (-text for ink), and never use the
// agent signal yellow (color-agent-signal*) in the docs.
import crypto from 'node:crypto';
import { rawFile, readJson, writeFile, summary, ROOT } from './lib/util.mjs';
import fs from 'node:fs';
import path from 'node:path';

const update = process.argv.includes('--update');
const lockPath = path.join(ROOT, 'data/tokens.lock.json');
const lock = readJson(lockPath);
const pins = readJson('generated/pins.json');
const pinned = pins.components.frontend?.version;
if (!pinned) throw new Error('frontend is not pinned by the installer');

if (pinned !== lock.version && !update) {
  console.error(`frontend pin moved ${lock.version} -> ${pinned}. Run "npm run site:tokens -- --update" and review the diff.`);
  process.exit(1);
}
const raw = await rawFile(lock.repo, pinned, lock.path);
if (!raw) throw new Error(`${lock.path} not found at frontend ${pinned}`);
const sha = crypto.createHash('sha256').update(raw).digest('hex');
if (update) {
  Object.assign(lock, { version: pinned, sha256: sha });
  fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n');
} else if (sha !== lock.sha256) {
  console.error(`checksum mismatch for krateo-tokens.json at ${pinned}: ${sha} != ${lock.sha256}`);
  process.exit(1);
}
const t = JSON.parse(raw.toString('utf8'));
if (t.schemaVersion !== lock.schemaVersion) throw new Error(`tokens schemaVersion ${t.schemaVersion}, expected ${lock.schemaVersion}`);

const need = (obj, key, where) => {
  if (obj?.[key] === undefined) throw new Error(`missing token ${where}.${key}`);
  return obj[key];
};
const mode = (m) => {
  const S = need(t.semantic, m, 'semantic');
  const g = (k) => need(S, k, `semantic.${m}`);
  return {
    primary: g('color-action-primary'), primaryHover: g('color-action-primary-hover'), primaryActive: g('color-action-primary-active'),
    onPrimary: g('color-action-on-primary'),
    base: g('color-background-base'), surface: g('color-background-surface'), elevated: g('color-background-elevated'),
    borderSubtle: g('color-border-subtle'), borderStrong: g('color-border-strong'), focus: g('color-border-focus'),
    text: g('color-text-default'), text2: g('color-text-secondary'), muted: g('color-text-muted'),
    link: g('color-text-link'), linkHover: g('color-text-link-hover'), nav: g('color-nav-background'),
    status: Object.fromEntries(['success', 'warning', 'error', 'info'].map((s) => [s, {
      base: g(`color-status-${s}`), subtle: g(`color-status-${s}-subtle`), border: g(`color-status-${s}-border`), text: g(`color-status-${s}-text`),
    }])),
  };
};
const L = mode('light'), D = mode('dark');
const ty = need(t, 'typography', '');
const text = Object.fromEntries(Object.entries(need(t, 'text', '')).map(([k, v]) => [k, parseFloat(v)]));
const radius = need(t, 'radius', '');

// ---- WCAG contrast
const lum = (hex) => {
  const c = hex.replace('#', '').match(/../g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const failures = [], rows = [];
for (const [name, m] of [['light', L], ['dark', D]]) {
  const pairs = [
    ['text', m.text], ['secondary text', m.text2], ['link', m.link], ['link hover', m.linkHover],
    ...Object.entries(m.status).map(([s, v]) => [`${s} text`, v.text]),
  ];
  for (const [label, fg] of pairs) for (const [bgName, bg] of [['page', m.base], ['card', m.surface]]) {
    const r = ratio(fg, bg); rows.push([name, label, bgName, r]);
    if (r < 4.5) failures.push(`${name}: ${label} ${fg} on ${bgName} ${bg} = ${r.toFixed(2)} < 4.5`);
  }
  for (const [s, v] of Object.entries(m.status)) {
    const r = ratio(v.text, v.subtle); rows.push([name, `${s} text`, `${s} admonition`, r]);
    if (r < 4.5) failures.push(`${name}: ${s} text on its admonition background = ${r.toFixed(2)} < 4.5`);
  }
  const r = ratio(m.primary, m.onPrimary); rows.push([name, 'button label', 'primary', r]);
  if (r < 4.5) failures.push(`${name}: label on primary = ${r.toFixed(2)} < 4.5`);
  // The bar is dark in both modes, so its active link uses the dark-mode primary.
  const n = ratio(D.primary, m.nav); rows.push([name, 'active link', 'navigation bar', n]);
  if (n < 4.5) failures.push(`${name}: active link on the navigation bar = ${n.toFixed(2)} < 4.5`);
  const f = ratio(m.focus, m.base); rows.push([name, 'focus ring', 'page', f]);
  if (f < 3) failures.push(`${name}: focus ring = ${f.toFixed(2)} < 3`);
}
const lowest = rows.reduce((a, b) => (b[3] < a[3] ? b : a));
summary(`### Theme tokens\nfrontend **${pinned}**, sha256 \`${sha.slice(0, 12)}…\`. ${rows.length} contrast pairs checked; lowest ${lowest[3].toFixed(2)}:1 (${lowest[0]}, ${lowest[1]} on ${lowest[2]}).` + (failures.length ? `\n\n**Failures**\n- ${failures.join('\n- ')}` : ''));
if (failures.length) { console.error(failures.join('\n')); process.exit(1); }

// ---- Infima variables
const shade = (hex, f) => {
  const n = hex.replace('#', '').match(/../g).map((x) => parseInt(x, 16));
  const mix = n.map((v) => Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)));
  return '#' + mix.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
};
const vars = (m) => `
  --ifm-color-primary: ${m.primary};
  --ifm-color-primary-dark: ${m.primaryHover};
  --ifm-color-primary-darker: ${m.primaryActive};
  --ifm-color-primary-darkest: ${shade(m.primaryActive, -0.12)};
  --ifm-color-primary-light: ${shade(m.primary, 0.12)};
  --ifm-color-primary-lighter: ${shade(m.primary, 0.22)};
  --ifm-color-primary-lightest: ${shade(m.primary, 0.35)};
  --ifm-color-primary-contrast-foreground: ${m.onPrimary};
  --ifm-background-color: ${m.base};
  --ifm-background-surface-color: ${m.surface};
  --krateo-nav: ${m.nav};
  --krateo-nav-accent: ${D.primary};
  --ifm-font-color-base: ${m.text};
  --ifm-font-color-secondary: ${m.text2};
  --ifm-heading-color: ${m.text};
  --ifm-link-color: ${m.link};
  --ifm-link-hover-color: ${m.linkHover};
  --ifm-toc-border-color: ${m.borderSubtle};
  --ifm-color-emphasis-200: ${m.borderSubtle};
  --ifm-color-emphasis-300: ${m.borderStrong};
  --ifm-hr-background-color: ${m.borderSubtle};
  --ifm-menu-color-background-active: ${m.elevated};
  --ifm-code-background: ${m.elevated};
  --krateo-focus: ${m.focus};
  --krateo-muted: ${m.muted};
${Object.entries({ success: 'success', warning: 'warning', danger: 'error', info: 'info' }).map(([ifm, s]) => `  --ifm-color-${ifm}-contrast-background: ${m.status[s].subtle};
  --ifm-color-${ifm}-contrast-foreground: ${m.status[s].text};
  --ifm-color-${ifm}-dark: ${m.status[s].border};
  --ifm-color-${ifm}: ${m.status[s].base};`).join('\n')}`;
const css = `/* GENERATED by scripts/tokens.mjs from ${lock.repo}@${pinned}/${lock.path} (sha256 ${sha}). Do not edit. */
:root {
  --ifm-font-family-base: ${ty.family};
  --ifm-heading-font-family: ${ty.display};
  --ifm-font-family-monospace: ${ty.mono};
  --ifm-font-size-base: ${text.body ?? 15}px;
  --ifm-h1-font-size: ${(text.h1 ?? 40) / 16}rem;
  --ifm-h2-font-size: ${(text.h2 ?? 30) / 16}rem;
  --ifm-h3-font-size: ${(text.h3 ?? 22) / 16}rem;
  --ifm-h4-font-size: ${(text.h4 ?? 17) / 16}rem;
  --ifm-code-font-size: ${(text.code ?? 13) / (text.body ?? 15) * 100}%;
  --ifm-global-radius: ${radius.md ?? 4}px;
  --ifm-card-border-radius: ${radius.lg ?? 8}px;
  --ifm-code-border-radius: ${radius.sm ?? 2}px;
${vars(L)}
}
[data-theme='dark'] {${vars(D)}
}
`;
writeFile('src/css/tokens.css', css);

// ---- Logos from the same frontend tag
for (const [src, dst] of [['ui/src/assets/images/logo_big.svg', 'logo.svg'], ['ui/src/assets/images/logo_glyph.svg', 'logo-glyph.svg'], ['ui/public/favicon.svg', 'favicon.svg']]) {
  const b = await rawFile(lock.repo, pinned, src);
  if (!b) throw new Error(`logo ${src} not found at frontend ${pinned}`);
  writeFile(`static/brand/${dst}`, b);
}
console.log(`tokens: frontend ${pinned}, contrast OK (lowest ${lowest[3].toFixed(2)}:1), wrote src/css/tokens.css and static/brand/`);
