import {useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode} from 'react';
import {useHistory, useLocation} from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useVersionInView from '@site/src/components/useVersionInView';
import {rank} from '../../rank.mjs';

type Entry = {t: string; u: string; k: string; s?: string; d?: number};
const cache = new Map<string, Promise<Entry[]>>();
const load = (url: string): Promise<Entry[]> => {
  const known = cache.get(url);
  if (known) return known;
  const p = fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Entry[]>; });
  p.catch(() => cache.delete(url));
  cache.set(url, p);
  return p;
};

/** Search box: "/" focuses it, arrows move, Enter opens. Searches the version being read. */
export default function SearchBar(): ReactNode {
  const input = useRef<HTMLInputElement>(null);
  const history = useHistory();
  const {pathname} = useLocation();
  const version = useVersionInView();
  const url = useBaseUrl(`/search/${version}.json`);
  const [index, setIndex] = useState<Entry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const list = useId();

  const prepare = () => { setFailed(false); load(url).then(setIndex, () => setFailed(true)); };
  useEffect(() => { setIndex(null); if (document.activeElement === input.current) prepare(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [url]);
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      e.preventDefault();
      input.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const hits: Entry[] = index && query.trim() ? rank(index, query) : [];
  const go = (e: Entry) => { setOpen(false); setQuery(''); input.current?.blur(); history.push(e.u); };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { setOpen(false); return; }
    if (!hits.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); setAt((at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length); }
    if (e.key === 'Enter' && hits[at]) { e.preventDefault(); go(hits[at]); }
  };
  const visible = open && query.trim() !== '';

  return (
    <div className="search" role="search" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <input
        ref={input} type="search" className="search__input" placeholder="Search docs, kinds, Ready reasons" aria-label="Search the docs"
        role="combobox" aria-expanded={visible} aria-controls={list} aria-autocomplete="list" aria-activedescendant={visible && hits[at] ? `${list}-${at}` : undefined}
        autoComplete="off" value={query} onFocus={() => { prepare(); setOpen(true); }} onKeyDown={onKeyDown}
        onChange={(e) => { setQuery(e.target.value); setAt(0); setOpen(true); }}
      />
      <kbd aria-hidden="true">/</kbd>
      {visible && (
        <div id={list} className="search__results" role="listbox" aria-label="Results">
          {hits.map((e, i) => (
            // Focus stays in the input, so the links are options and not tab stops.
            <a key={e.u + e.t + e.k} id={`${list}-${i}`} href={e.u} role="option" aria-selected={i === at} tabIndex={-1}
              onMouseDown={(ev) => ev.preventDefault()} onMouseEnter={() => setAt(i)}
              onClick={(ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return; ev.preventDefault(); go(e); }}>
              <b>{e.t}</b><span className="chip">{e.k}</span>{e.d ? <span className="chip chip--draft">Draft</span> : null}
              {e.s && <small>{e.s}</small>}
            </a>
          ))}
          {!hits.length && <p className="muted">{failed ? 'Search could not load. Check your connection and try again.' : index ? 'No match. Try a component, a kind or a Ready reason.' : 'Loading…'}</p>}
        </div>
      )}
    </div>
  );
}
