import {useEffect, useId, useRef, useState, type ReactNode} from 'react';
import clsx from 'clsx';
import {useLocation} from '@docusaurus/router';

type Filter = {label: string; col: number; values: [string, number][]; initial?: string};
type Props = {filters?: Filter[]; noun: string; hideLast?: boolean; children: ReactNode};

/**
 * Filters a Markdown table by the text of its cells. The table is ordinary content: without JavaScript,
 * and in the Markdown copy of the page, every row is there. A link can preset the text: ?q=InstallFailing.
 */
export default function FilterTable({filters = [], noun, hideLast, children}: Props): ReactNode {
  const box = useRef<HTMLDivElement>(null);
  const {search} = useLocation();
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<Record<number, string>>({});
  const [shown, setShown] = useState<[number, number] | null>(null);
  const status = useId();

  useEffect(() => {
    const q = new URLSearchParams(search).get('q') ?? '';
    // A page can hold several tables: take the text only if this one has it.
    const mine = q && box.current?.querySelector('tbody')?.textContent?.toLowerCase().includes(q.toLowerCase());
    setText(mine ? q : '');
    setPicked(mine ? {} : Object.fromEntries(filters.filter((f) => f.initial).map((f) => [f.col, f.initial!])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    const rows = box.current?.querySelectorAll<HTMLTableRowElement>('tbody tr') ?? [];
    rows.forEach((tr) => {
      const all = tr.textContent?.toLowerCase() ?? '';
      const ok = words.every((w) => all.includes(w)) && Object.entries(picked).every(([col, v]) => !v || tr.cells[Number(col)]?.textContent?.trim() === v);
      tr.hidden = !ok;
      if (ok) n++;
    });
    // A picked value is the same in every row left, and its button shows it: drop that column to save width.
    box.current?.querySelectorAll('tr').forEach((tr) => Array.from(tr.cells).forEach((cell, col) => { cell.hidden = !!picked[col]; }));
    setShown([n, rows.length]);
  }, [text, picked]);

  return (
    <div className="filter-table">
      <div className="filter-table__controls">
        {filters.map((f) => (
          <div key={f.col} className="pills" role="group" aria-label={f.label}>
            <span className="pills__label">{f.label}</span>
            {[['', 0] as [string, number], ...f.values].map(([v, n]) => (
              <button key={v} type="button" className="pill" aria-pressed={(picked[f.col] ?? '') === v} onClick={() => setPicked({...picked, [f.col]: v})}>
                {v || 'All'}{n ? <small> {n}</small> : null}
              </button>
            ))}
          </div>
        ))}
        <div className="filter-table__search">
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={`Filter ${noun}`} aria-label={`Filter ${noun}`} aria-describedby={status} />
          <span id={status} role="status" className="muted">{shown === null ? '' : shown[0] ? `${shown[0]} of ${shown[1]} ${noun}` : `No ${noun} match. Clear the text or choose All.`}</span>
        </div>
      </div>
      <div ref={box} className={clsx('table-scroll', hideLast && 'hide-last')}>{children}</div>
    </div>
  );
}
