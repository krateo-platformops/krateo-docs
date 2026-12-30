import fs from 'node:fs';
import {execSync} from 'node:child_process';
import yaml from 'js-yaml';
import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import {sidebarItemsGenerator} from './src/sidebar-generator';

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

const versions = JSON.parse(fs.readFileSync('versions.json', 'utf8')) as string[];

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
  staticDirectories: ['static', 'generated/static'],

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
          sidebarItemsGenerator,
          editUrl: 'https://github.com/krateo-platformops/krateo-docs/edit/main/',
          showLastUpdateTime: hasHistory,
          lastVersion: site.defaultVersion,
          versions: {
            current: {label: site.currentVersionLabel, path: 'next', badge: false},
            ...Object.fromEntries(versions.map((v) => [v, {label: v === site.defaultVersion ? v : `${v} (archived)`, badge: false}])),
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
            // /components always follows 4.0.0; frozen versions sit under /components/<version>.
            lastVersion: 'current',
            versions: {current: {label: site.currentVersionLabel, badge: false}},
            showLastUpdateTime: false,
          },
        ] as [string, object]]
      : []),
    // Guide pages that moved.
    ['@docusaurus/plugin-client-redirects', {
      redirects: [
        {from: '/next/self-service/your-first-golden-path', to: '/next/self-service/blueprints/write-a-chart-for-krateo'},
        {from: '/next/self-service/service-catalog-blueprints-compositions-and-versions', to: '/next/self-service/blueprints/publish-a-blueprint'},
        {from: '/next/self-service/check-a-chart-before-publishing', to: '/next/self-service/blueprints/advanced/check-a-chart-before-publishing'},
        {from: '/next/self-service/operate-compositions', to: '/next/self-service/compositions/create-modify-and-delete-a-composition'},
        {from: '/next/self-service/portal-model-widgets-restactions-live-updates', to: '/next/self-service/portal-model-widgets-and-restactions'},
        {from: '/next/self-service/build-a-portal-page', to: '/next/self-service/portal-pages/build-a-portal-page'},
        {from: '/next/self-service/build-forms-tables-and-actions', to: '/next/self-service/portal-pages/add-a-form'},
        {from: '/next/self-service/portal-pages/forms-and-actions', to: '/next/self-service/portal-pages/add-a-form'},
        {from: '/next/self-service/portal-pages/advanced/order-forms-for-a-blueprint', to: '/next/self-service/portal-pages/advanced/shape-the-order-form-of-a-blueprint'},
        {from: '/next/self-service/write-restactions', to: '/next/self-service/restactions/write-a-restaction'},
        {from: '/next/self-service/restactions/write-restactions', to: '/next/self-service/restactions/write-a-restaction'},
        {from: '/next/self-service/restactions/advanced/useraccessfilter-access-and-identitycontext', to: '/next/self-service/restactions/who-sees-what'},
        {from: '/next/self-service/restactions/advanced/extras-pagination-errors-and-caching', to: '/next/self-service/restactions/pass-values-to-a-restaction'},
      ],
    }],
    './plugins/site-data/index.mjs',
    './plugins/llms-txt/index.mjs',
    ...(algolia ? [] : ['./plugins/local-search/index.mjs']),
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
      // The portal's own wordmark. It is white, so it needs the dark bar.
      logo: {alt: 'Krateo PlatformOps docs', src: 'brand/logo.svg'},
      style: 'dark',
      items: [
        {to: '/next/get-started/what-is-krateo-platformops', activeBaseRegex: '/next/', position: 'left', label: 'Docs'},
        ...(hasComponents ? [{to: '/components', activeBaseRegex: '/components(/|$)', position: 'left', label: 'Components'} as const] : []),
        {type: 'custom-versionMenu', position: 'left'},
        {href: 'https://github.com/krateo-platformops', position: 'right', className: 'navbar-github', 'aria-label': 'GitHub'},
      ],
    },
    footer: {
      style: 'dark',
      logo: {alt: 'Krateo PlatformOps', src: 'brand/logo.svg', href: 'https://krateo.io', height: 28},
      links: [
        {label: 'GitHub', href: 'https://github.com/krateo-platformops'},
        {label: 'Website', href: 'https://krateo.io'},
        {label: 'Edit these docs', href: 'https://github.com/krateo-platformops/krateo-docs'},
      ],
      copyright: `© ${new Date().getFullYear()} The Krateo PlatformOps Authors. Krateo PlatformOps and these docs are available under the <a href="https://www.apache.org/licenses/LICENSE-2.0">Apache 2.0 License</a>.`,
    },
    prism: {theme: prismThemes.github, darkTheme: prismThemes.dracula, additionalLanguages: ['bash', 'yaml', 'json', 'go']},
    ...(algolia ? {algolia} : {}),
    docs: {sidebar: {hideable: true, autoCollapseCategories: true}},
  } satisfies Preset.ThemeConfig,
};

export default config;
