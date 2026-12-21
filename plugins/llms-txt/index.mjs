// Writes a Markdown copy of every current page next to its HTML (<page>.md) and an llms.txt index
// (https://llmstxt.org) at the site root, so agents can read the docs without parsing HTML.
// Covers the current version of the hand-written docs and the Components instance; frozen versions are skipped.
import fs from 'node:fs';
import path from 'node:path';

const stripFrontmatter = (s) => s.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
// Interactive components wrap ordinary Markdown: drop the wrapper lines and the inline badges, keep the content.
const stripComponents = (s) => s.replace(/^<\/?[A-Z]\w*\b.*>\s*$/gm, '').replace(/<\/?(span|small)\b[^>]*>/g, '').replace(/\n{3,}/g, '\n\n');

export default function llmsTxt(context) {
  let pages = [];
  return {
    name: 'llms-txt',
    async allContentLoaded({allContent}) {
      pages = [];
      const docs = allContent['docusaurus-plugin-content-docs'] ?? {};
      for (const [pluginId, content] of Object.entries(docs)) {
        for (const v of content.loadedVersions) {
          if (v.versionName !== 'current') continue;
          for (const d of v.docs) {
            pages.push({
              pluginId,
              permalink: d.permalink,
              title: d.title,
              description: d.description,
              source: d.source.replace(/^@site\//, ''),
              section: pluginId === 'components' ? 'Components' : (d.sourceDirName.split('/')[0] || '.').replace(/^\d+-/, ''),
              draft: d.frontMatter?.status === 'draft',
            });
          }
        }
      }
    },
    async postBuild({outDir}) {
      const {siteConfig} = context;
      const abs = (p) => new URL(p, siteConfig.url).toString();
      const mdPath = (permalink) => (permalink.endsWith('/') ? permalink.slice(0, -1) : permalink) + '.md';
      for (const p of pages) {
        const src = fs.readFileSync(path.join(context.siteDir, p.source), 'utf8');
        const out = path.join(outDir, mdPath(p.permalink).slice(siteConfig.baseUrl.length));
        fs.mkdirSync(path.dirname(out), {recursive: true});
        fs.writeFileSync(out, `# ${p.title}\n\n${p.description ? `> ${p.description}\n\n` : ''}${stripComponents(stripFrontmatter(src)).trim()}\n`);
      }
      const sections = new Map();
      for (const p of pages.filter((x) => !x.draft)) {
        if (!sections.has(p.section)) sections.set(p.section, []);
        sections.get(p.section).push(p);
      }
      const lines = [
        `# ${siteConfig.title}`,
        '',
        `> ${siteConfig.tagline}. Docs for installer ${siteConfig.customFields.installerVersion}. Each link is the Markdown copy of a page.`,
        '',
      ];
      for (const [name, list] of sections) {
        lines.push(`## ${name}`, '');
        for (const p of list) lines.push(`- [${p.title}](${abs(mdPath(p.permalink))})${p.description ? `: ${p.description.replace(/\s+/g, ' ')}` : ''}`);
        lines.push('');
      }
      fs.writeFileSync(path.join(outDir, 'llms.txt'), lines.join('\n'));
    },
  };
}
