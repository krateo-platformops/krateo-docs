# Contributing

## Which repo to edit

- **A guide, tutorial or capability page:** edit `docs/` in this repo.
- **A component page:** edit `docs/` in the component's repo. The change appears here when the installer pins a version that contains it.
- **A new component:** add it to `data/components.yaml`. Its `summary` is the sentence on its card.
- **A new public repository:** give it a line in `data/repositories.yaml`. Until then, the [repository map](https://krateo-platformops.github.io/krateo-docs/components/reference/repositories) shows it under "New". Never list a private one.

Every page in `docs/` has `title`, `description` and `type` (`tutorial`, `how-to`, `reference` or `explanation`) in its frontmatter. Remove `status: draft` and the draft notice when the page is written. Drafts are left out of `llms.txt`.

These components work in every page without an import: `<CapabilityGrid />`, `<InstallerCommand values="file.yaml" />`, which prints the installer's `helm install` at the version these docs describe, and `<FilterTable noun="rows">` around a Markdown table, which adds a text filter.

## Component docs

The site publishes these pages from a component's `docs/` folder:

- `overview`, `quickstart`, `getting-started`, `usage`, `configuration`, `api`, `examples`, `architecture`, `troubleshooting` and `upgrading`;
- anything in `how-to/`, `guides/`, `tutorials/`, `concepts/`, `reference/`, `providers/` or `runbooks/`;
- any other page with `publish: true` in its frontmatter.

To keep a page off the site, set `publish: false`. Change logs, release process notes and design records stay in the component repo unless you opt them in.

If a component withdraws a sentence that is still in its released docs, add it to [`data/corrections.yaml`](data/corrections.yaml) until the site uses a release without it.

A page that contains a private term is withheld, and the Site workflow's summary lists it. Links to it go to GitHub instead.

[`tools/okf/test/fixture/docs`](tools/okf/test/fixture/docs) is a complete example of the files described below.

## Features and tests

`docs/features.yaml` lists what the component does and at which levels each feature is tested:

```yaml
component: core-provider
features:
  - id: chart-to-crd            # stable; tests refer to it
    name: Generate a CRD from a chart
    description: A CompositionDefinition turns a chart's values schema into a CRD.
    group: Define an API        # optional; the page offers the groups as a filter
    capability: "1.1"           # optional; see data/capabilities.yaml
    since: "2.0.0"              # optional
    doc: usage.md               # optional; a page in docs/
    levels: [unit, envtest]     # unit, envtest, browser, kind or live; [] if it has no test yet
    notCovered: charts fetched over a proxy  # optional; the part no test covers
```

Tag each test with the feature it covers:

| Test tool | How to tag |
|---|---|
| Go 1.25 or later | `t.Attr("okf-feature", "chart-to-crd")` |
| Earlier Go | `t.Log("okf-feature: chart-to-crd")` |
| Vitest, helm-unittest | `[feature:chart-to-crd]` in the test or suite name |
| pytest | `record_property("okf-feature", "chart-to-crd")` |
| Shell or Python script | Write a JUnit file, with `[feature:chart-to-crd]` in the test name (see below) |

If tagging isn't practical, list the test files of each feature in one file instead, for example `docs/feature-tests.yaml`, and pass it to the action as `files`. This works with the JUnit output of Vitest and Playwright:

```yaml
unit:
  sign-in: [ui/src/pages/Login/**]
browser:
  sign-in: [ui/e2e/login*.spec.ts]
```

The paths start at the root of the repo. If the paths in a result file start in a folder, name it after the file: `browser=e2e.xml::ui/e2e`. A pattern that matches no result is reported.

Then report the results. This writes `okf-test-report.json` and adds a table to the job summary:

```yaml
- run: go test -json ./... > unit.json
- uses: krateo-platformops/krateo-docs/.github/actions/okf-test-report@main
  if: ${{ !cancelled() }}
  with:
    go: unit=unit.json
```

A script needs only this much JUnit. Add `<failure/>` inside the `testcase` when a check fails, and write the file even if the script stops early:

```xml
<testsuite name="upgrade">
  <testcase name="Upgrade keeps the CRD [feature:chart-to-crd]"/>
</testsuite>
```

For a tag, attach `okf-test-report.json` to the GitHub release. The component page then shows the results for that version. You don't have to run the tests again: attach the report that CI on `main` built for the same commit. The site compares the report's `commit` with the tag and ignores a report from another commit. If the results come from several workflows, download their result files and pass them all to one `okf-test-report` step.

A feature counts as tested at a level only if a test ran there. Skipped tests don't count. List a feature that has no test with `levels: []`: the page shows it as "not tested".

If the tests cover only part of a feature, say what is missing in `notCovered`. The page then shows "partly tested" and your note next to the results, so that a green result doesn't promise too much.

## Architecture diagram

Describe the component in `docs/architecture.yaml`: what it runs (`parts`), its Kubernetes `resources`, its `peers` and the `flows` between them. The diagram is always drawn from this file:

```yaml
- uses: krateo-platformops/krateo-docs/.github/actions/okf-render@main   # writes docs/architecture.svg
```

Commit the SVG. It carries a checksum of the model, so CI notices when it's out of date.

## Check the bundle in CI

```yaml
- uses: krateo-platformops/krateo-docs/.github/actions/okf-check@main
  with:
    chart: chart        # compares the chart's images with architecture.yaml
    chart-args: --kube-version 1.36.0   # only if Chart.yaml requires a recent Kubernetes
    mode: warn          # change to enforce once it passes
```

The chart is rendered from a copy where the `CHART_VERSION` and `APP_VERSION` placeholders are replaced, so it doesn't have to be released first.

Both actions start in `warn` mode, so you can add them before the files are complete.
