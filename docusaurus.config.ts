import fs from 'node:fs';
import {execSync} from 'node:child_process';
import yaml from 'js-yaml';
import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

type Site = {installerVersion: string; defaultVersion: string; currentVersionLabel: string; url: string; baseUrl: string};
const site = yaml.load(fs.readFileSync('data/site.yaml', 'utf8')) as Site;
// Overridable from CI: the preview deploy and the cutover to docs.krateo.io use different hosts.
const url = process.env.SITE_URL || site.url;
const baseUrl = process.env.BASE_URL || site.baseUrl;
const installer = process.env.INSTALLER_VERSION || site.installerVersion;
// Last-updated dates need git history (CI checks out with fetch-depth: 0).
const hasHistory = (() => { try { execSync('git rev-parse --verify HEAD', {stdio: 'ignore'}); return true; } catch { return false; } })();
const isPreview = new URL(url).hostname !== 'docs.krateo.io';
const hasComponents = fs.existsSync('generated/components/index.md');

const algolia = process.env.ALGOLIA_APP_ID && process.env.ALGOLIA_SEARCH_KEY && process.env.ALGOLIA_INDEX
  ? {appId: process.env.ALGOLIA_APP_ID, apiKey: process.env.ALGOLIA_SEARCH_KEY, indexName: process.env.ALGOLIA_INDEX, contextualSearch: true}
  : undefined;

const config: Config = {
  title: 'Krateo PlatformOps',
  tagline: 'An open source cloud management platform on Kubernetes',
  favicon: 'brand/favicon.svg',
  url,
  baseUrl,
  noIndex: isPreview, // keep search engines on docs.krateo.io until cutover
  organizationName: 'krateo-platformops',
  projectName: 'krateo-docs',

  future: {v4: true, faster: true, experimental_vcs: hasHistory},

  onBrokenLinks: 'throw',
  onBrokenAnchors: 'warn',
  markdown: {
    mermaid: true,
    hooks: {onBrokenMarkdownLinks: 'throw', onBrokenMarkdownImages: 'throw'},
    // Hand-written and frozen pages are MDX, even with a .md extension. Component pages are plain
    // Markdown: the generator sets `mdx.format: md` in their frontmatter.
    format: 'mdx',
    // Frozen pages use HTML comments and {#heading-ids}, which the v4 flags turn off.
    mdx1Compat: {comments: true, admonitions: true, headingIds: true},
  },
  themes: ['@docusaurus/theme-mermaid'],
  clientModules: ['./src/fonts.ts'],

  i18n: {defaultLocale: 'en', locales: ['en']},

  customFields: {installerVersion: installer},

  presets: [
    [
      'classic',
      {
        docs: {
          path: 'docs',
          routeBasePath: '/',
          sidebarPath: './sidebars.ts',
          editUrl: 'https://github.com/krateo-platformops/krateo-docs/edit/main/',
          showLastUpdateTime: hasHistory,
          lastVersion: site.defaultVersion,
          versions: {
            current: {label: `${site.currentVersionLabel} (${installer})`, path: 'next', banner: 'unreleased'},
          },
        },
        blog: false,
        theme: {customCss: ['./src/css/tokens.css', './src/css/custom.css']},
        sitemap: {lastmod: 'date'},
      } satisfies Preset.Options,
    ],
  ],

  plugins: [
    ...(hasComponents
      ? [[
          '@docusaurus/plugin-content-docs',
          {
            id: 'components',
            path: 'generated/components',
            routeBasePath: 'components',
            sidebarPath: './sidebars.components.ts',
            // /components always follows the installer line; frozen versions sit under /components/<version>.
            lastVersion: 'current',
            versions: {current: {label: `${site.currentVersionLabel} (${installer})`}},
            showLastUpdateTime: false,
          },
        ] as [string, object]]
      : []),
    './plugins/site-data/index.mjs',
    './plugins/llms-txt/index.mjs',
  ],

  themeConfig: {
    image: 'brand/logo.svg',
    colorMode: {defaultMode: 'light', respectPrefersColorScheme: true},
    ...(isPreview
      ? {announcementBar: {
          id: 'restructure-preview',
          content: 'Preview of the restructured docs. Pages marked Draft are outlines. The current docs are at <a href="https://docs.krateo.io">docs.krateo.io</a>.',
          isCloseable: true,
        }}
      : {}),
    navbar: {
      title: 'Krateo PlatformOps',
      logo: {alt: 'Krateo', src: 'brand/logo-glyph.svg'},
      style: 'dark',
      items: [
        {type: 'docSidebar', sidebarId: 'tutorialSidebar', position: 'left', label: 'Docs'},
        ...(hasComponents ? [{type: 'docSidebar', sidebarId: 'components', docsPluginId: 'components', position: 'left', label: 'Components'} as const] : []),
        {type: 'docsVersionDropdown', position: 'right'},
        {href: 'https://github.com/krateo-platformops', label: 'GitHub', position: 'right'},
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {title: 'Docs', items: [
          {label: 'Get started', to: '/next/get-started'},
          {label: 'Reference', to: '/next/reference'},
          ...(hasComponents ? [{label: 'Components', to: '/components'}] : []),
        ]},
        {title: 'Project', items: [
          {label: 'GitHub', href: 'https://github.com/krateo-platformops'},
          {label: 'Docs source', href: 'https://github.com/krateo-platformops/krateo-docs'},
          {label: 'llms.txt', href: `${url}${baseUrl}llms.txt`},
        ]},
      ],
      copyright: `Krateo PlatformOps. Built for installer ${installer}.`,
    },
    prism: {theme: prismThemes.github, darkTheme: prismThemes.dracula, additionalLanguages: ['bash', 'yaml', 'json', 'go']},
    ...(algolia ? {algolia} : {}),
    docs: {sidebar: {hideable: true, autoCollapseCategories: true}},
  } satisfies Preset.ThemeConfig,
};

export default config;
