import {useEffect, useId, useRef, useState, type ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';

type Repo = {name: string; about: string; group: string; release: string; pushed: string; language: string; docs?: string; uses?: string[]};
type Props = {organizations: Record<string, string>; groups: {id: string; title: string}[]; repos: Repo[]; children: ReactNode};

const short = (name: string): string => name.split('/')[1];
const START = 'krateo-platformops/core-provider';

/**
 * Every public repo as a tile, in one field per organization. The tables below it are ordinary Markdown: the
 * search hides rows there, and without JavaScript, or in the Markdown copy of the page, all of them are shown.
 */
export default function RepoMap({organizations, groups, repos, children}: Props): ReactNode {
  const tables = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(repos.some((r) => r.name === START) ? START : repos[0].name);
  const status = useId();

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const title = (id: string): string => groups.find((g) => g.id === id)?.title ?? '';
  const hit = (r: Repo): boolean => { const all = `${r.name} ${r.about} ${title(r.group)} ${r.language}`.toLowerCase(); return words.every((w) => all.includes(w)); };
  const hits = repos.filter(hit);
  // While searching, show the details of a repo that matches: first one with the word in its name.
  const named = hits.find((r) => words.every((w) => short(r.name).includes(w)));
  const repo = (words.length && hits.length && !hits.some((r) => r.name === selected) ? named ?? hits[0] : repos.find((r) => r.name === selected))!;
  const usedBy = repos.filter((r) => r.uses?.includes(short(repo.name)) && r.name !== repo.name).map((r) => short(r.name));

  useEffect(() => {
    const names = new Set(hits.map((r) => `https://github.com/${r.name}`));
    tables.current?.querySelectorAll<HTMLElement>('.repo-group').forEach((group) => {
      let any = false;
      group.querySelectorAll<HTMLTableRowElement>('tbody tr').forEach((tr) => {
        const ok = names.has(tr.querySelector('a')?.getAttribute('href') ?? '');
        tr.hidden = !ok;
        any ||= ok;
      });
      group.hidden = !any;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, repos]);

  return (
    <div className="repo-map">
      <div className="repo-map__search">
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search, for example keycloak" aria-label="Search repositories" aria-describedby={status} />
        <span id={status} role="status" className="muted">{hits.length ? `${hits.length} ${hits.length === 1 ? 'repository' : 'repositories'}` : 'No repository matches. Try a shorter word.'}</span>
      </div>
      <div className="repo-map__fields">
        {Object.entries(organizations).map(([org, about], i) => {
          const own = repos.filter((r) => r.name.startsWith(`${org}/`));
          return (
            <div key={org} className={clsx('repo-field', `repo-field--${i + 1}`)}>
              <p className="repo-field__name">{org}</p>
              <p>{about} {own.length} repositories.</p>
              <div className="repo-field__groups">
                {groups.filter((g) => own.some((r) => r.group === g.id)).map((g) => (
                  <div key={g.id}>
                    <a className="repo-field__group" href={`#${g.id}`}>{g.title}</a>
                    <div className="repo-tiles">
                      {own.filter((r) => r.group === g.id).map((r) => (
                        <button key={r.name} type="button" title={short(r.name)} aria-label={short(r.name)} aria-pressed={r.name === repo.name} className={clsx(r.group === 'arch' && 'archived', !hit(r) && 'off')} onClick={() => setSelected(r.name)} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="repo-map__detail" aria-live="polite">
        <div>
          <p className="repo-map__title">{short(repo.name)}</p>
          <p>{repo.about}</p>
          <p className="repo-map__links">
            <Link href={`https://github.com/${repo.name}`}>Open on GitHub</Link>
            {repo.docs && <Link to={repo.docs}>Read its docs</Link>}
          </p>
        </div>
        <div className="muted">
          <p>{repo.name.split('/')[0]}{repo.group === 'arch' ? ', archived' : ''}{repo.language ? `, ${repo.language}` : ''}</p>
          <p>{repo.release ? `Latest release ${repo.release}` : 'No release on GitHub'}. Last push {repo.pushed}.</p>
          {!!repo.uses?.length && <p>Builds on {repo.uses.join(', ')}</p>}
          {!!usedBy.length && <p>Used by {usedBy.join(', ')}</p>}
        </div>
      </div>
      <p className="repo-map__key muted"><span><i className="full" />in use</span><span><i />archived</span></p>
      <div ref={tables}>{children}</div>
    </div>
  );
}
