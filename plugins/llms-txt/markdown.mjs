import {installerCommand} from '../../src/installer-command.mjs';

const stripFrontmatter = (s) => s.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
// MDX imports sit right after the frontmatter.
const stripImports = (s) => s.replace(/^(?:[ \t]*(?:import\s[^\n]*)?\r?\n)+/, '');
// Components that produce text: write the text they render.
const renderComponents = (s, {installerVersion}) => s
  .replace(/^<InstallerCommand(?:\s+values="([^"]*)")?\s*\/>[ \t]*$/gm, (_, values) => '```bash\n' + installerCommand(installerVersion, values) + '\n```')
  .replace(/^<TabItem\b[^>]*\blabel="([^"]*)"[^>]*>[ \t]*$/gm, '**$1**');
// Interactive components wrap ordinary Markdown: drop the wrapper lines and the inline badges, keep the content.
const stripComponents = (s) => s.replace(/^<\/?[A-Z]\w*\b.*>\s*$/gm, '').replace(/<\/?(span|small)\b[^>]*>/g, '').replace(/\n{3,}/g, '\n\n');

/** The Markdown copy of a page's source: what a reader of the HTML page sees, as plain Markdown. */
export const toMarkdown = (src, opts) => stripComponents(renderComponents(stripImports(stripFrontmatter(src)), opts)).trim();
