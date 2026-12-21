# krateo-docs

Source of the Krateo PlatformOps documentation. It will replace [krateoplatformops/krateo-v2-docs](https://github.com/krateoplatformops/krateo-v2-docs) at docs.krateo.io. Until then, `main` deploys a preview to <https://krateo-platformops.github.io/krateo-docs/>.

## How the site is built

| Part | Where it comes from |
|---|---|
| Guides, one folder for each capability area | `docs/`, written here |
| Component pages | The `docs/` folder of each component repo, at the version the installer pins |
| Colors, type and logos | The portal's design tokens, at the pinned frontend version |
| Versions 3.0.0, 3.0.0-rc1 and 2.7.0 | `versioned_docs/`, frozen copies from the old site |

One setting drives the rest: `installerVersion` in `data/site.yaml`.

## Run it locally

You need Node 22 or later.

```bash
npm ci
export GITHUB_TOKEN=$(gh auth token)   # avoids the anonymous GitHub API limit
npm run site:prepare                   # pins, theme and component pages, into generated/
npm start
```

Before you push, run `npm run build && npm run check:output`.

## Repository layout

| Path | Contents |
|---|---|
| `data/site.yaml` | Installer version, default docs version and site address |
| `data/components.yaml` | Every component that gets a page |
| `data/capabilities.yaml` | The seven capability areas and what each one covers |
| `data/roles.yaml` | The roles readers can pick, and a reading path for each |
| `data/interim/` | Feature lists collected here until a component publishes its own |
| `data/tokens.lock.json` | Version and checksum of the design tokens |
| `scripts/` | Build steps |
| `src/nav.ts` | The menu that joins the guides and the components |
| `plugins/local-search/` | The site's own search. Algolia replaces it when its keys are set |
| `tools/okf/` | Checks and test reports that component repos run |
| `.github/actions/` | The same tools, as GitHub actions |

## Workflows

| Workflow | When | What it does |
|---|---|---|
| Site | Pull requests and `main` | Tests the tools, builds and checks the site. On `main`, deploys it |
| Update versions | Mondays, or by hand | Moves the site to the latest installer, and the components it doesn't pin to their latest tags, on a branch |
| Freeze a docs version | By hand | Saves the current docs as a version, on a branch |

The last two push a branch and link to the pull request form. A person opens the pull request, so the Site checks run on it.

## Settings

| Name | Kind | Purpose |
|---|---|---|
| `PRIVATE_TERMS` | Secret, required | Words that must never appear on the site, one per line. `main` doesn't deploy without it |
| `SITE_URL`, `BASE_URL` | Variables, optional | Override the address in `data/site.yaml` |
| `ALGOLIA_APP_ID`, `ALGOLIA_SEARCH_KEY`, `ALGOLIA_INDEX` | Variables, optional | Replace the site's own search with Algolia. Use the search-only key |

For local builds, put the same words in `data/private-terms.local.txt`, which Git ignores.

## Cutover

1. Add redirects for old pages that moved, with `@docusaurus/plugin-client-redirects`.
2. Set `SITE_URL` to `https://docs.krateo.io` and `BASE_URL` to `/`. This also removes the preview banner and lets search engines index the site.
3. Remove the custom domain from the old repo's Pages settings, then add it to this one.
4. Set `defaultVersion` in `data/site.yaml` to the version visitors see first.
