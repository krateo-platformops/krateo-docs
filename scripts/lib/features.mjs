// The features of a component and their test results, as they appear on its page and in the feature test report.
import { counts, table, text, wrap } from './mdx.mjs';

export const badge = (cls, t) => `<span className="lv ${cls}">${t}</span>`;

const ran = (levels) => Object.values(levels ?? {}).some((x) => x.passed + x.failed);

/** Test results of one feature, as badges, with what its tests don't cover. */
export function levels(f, report) {
  const r = report?.features?.[f.id];
  const all = [...new Set([...(f.levels ?? []), ...Object.keys(r?.levels ?? {})])];
  if (!all.length) return badge('warn', 'not tested');
  const results = all.map((l) => {
    const x = r?.levels?.[l];
    if (!x) return badge('muted', report ? `${l}: not run at this version` : `${l}: no result`);
    if (!(x.passed + x.failed)) return badge('muted', `${l}: skipped`);
    return x.failed ? badge('bad', `${l}: ${x.failed} failed, ${x.passed} passed`) : badge('ok', `${l}: ${x.passed} passed`);
  });
  // A passing test must not read as "all of it works" when the component says which part has no test.
  if (!f.notCovered) return results.join(' ');
  return `${[...results, badge('warn', 'partly tested')].join(' ')}<br/><small>Not covered: ${text(f.notCovered)}</small>`;
}

/** One component's cell in the feature test report. */
export function testSummary(list, report) {
  const of = (x) => report.features?.[x.id]?.levels;
  const tested = list.filter((x) => ran(of(x)));
  const failed = tested.filter((x) => Object.values(of(x)).some((l) => l.failed)).length;
  const partly = tested.filter((x) => x.notCovered).length;
  return [
    badge(tested.length === list.length ? 'ok' : 'warn', `${tested.length} of ${list.length} tested`),
    ...(partly ? [badge('warn', `${partly} only partly`)] : []),
    ...(failed ? [badge('bad', `${failed} with failures`)] : []),
  ].join(' ');
}

/** The "What it does" section of a component page. */
export function featuresSection(c, tag, f, files, contract) {
  if (!f) return `\n## What it does\n\nThis component has not published its feature list yet. Once it does, every feature is listed here with its test results at this version. See [the feature test contract](${contract}#features-and-tests).\n`;
  const doc = (d) => { const [p] = d.split('#'); return files.has(`docs/${p}`) ? `[${p.replace(/\.md$/, '')}](https://github.com/${c.repo}/blob/${tag}/docs/${d})` : ''; };
  const grouped = f.list.some((x) => x.group);
  const head = !f.own
    ? `The docs team collected this list from ${c.title}'s docs. ${c.title} will replace it with its own list, which adds the test results of each feature.`
    : f.report ? `Results come from the test report attached to release ${tag}${f.report.run ? ` ([CI run](${f.report.run}))` : ''}.`
      : f.stale ? `The test report attached to release ${tag} comes from a different commit, so results are not shown.`
        : `No test report is attached to release ${tag} yet, so results are not shown.`;
  const cols = ['Feature', 'What it does', ...(f.own ? ['Tests'] : []), 'Docs', ...(grouped ? ['Group'] : [])];
  const rows = f.list.map((x) => [
    `**${text(x.name ?? x.id)}**${x.since ? `<br/><small>since ${text(x.since)}</small>` : ''}`, text(x.description),
    ...(f.own ? [levels(x, f.report)] : []), x.doc ? doc(x.doc) : '', ...(grouped ? [text(x.group ?? 'Other')] : []),
  ]);
  const filters = grouped ? [{ label: 'Group', col: cols.length - 1, values: counts(f.list.map((x) => x.group ?? 'Other')) }] : [];
  return `\n## What it does\n\n${head}\n\n${wrap('FilterTable', { filters, noun: 'features', hideLast: grouped }, table(cols, rows))}\n`;
}
