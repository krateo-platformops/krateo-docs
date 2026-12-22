import {useState, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import {usePluginData} from '@docusaurus/useGlobalData';
import type {SiteData} from './types';

/** Role buttons with a short, ordered reading path for the chosen one. */
export default function RolePaths(): ReactNode {
  const {roles} = usePluginData('site-data') as SiteData;
  const [role, setRole] = useState('');
  const current = roles.find((r) => r.id === role);
  return (
    <div className="role-paths">
      <div className="pills" role="group" aria-label="Choose your role">
        {roles.map((r) => (
          <button key={r.id} type="button" className="pill" aria-pressed={r.id === role} onClick={() => setRole(r.id === role ? '' : r.id)}>{r.label}</button>
        ))}
      </div>
      {current ? (
        <ol className="path">
          {current.path.map((s) => <li key={s.href}><div><Link to={s.href}>{s.title}</Link><span>{s.where}</span></div></li>)}
        </ol>
      ) : (
        <p className="muted">Pick a role to see a short reading path.</p>
      )}
    </div>
  );
}
