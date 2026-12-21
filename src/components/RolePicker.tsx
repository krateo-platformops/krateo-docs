import type {ReactNode} from 'react';
import {usePluginData} from '@docusaurus/useGlobalData';
import {setRole, useRole} from './useRole';
import type {SiteData} from './types';

/** "I am a..." in the navigation bar. Dims menu entries that are not for the chosen role. */
export default function RolePicker({mobile}: {mobile?: boolean}): ReactNode {
  const {roles} = usePluginData('site-data') as SiteData;
  const role = useRole();
  const select = (
    <select className="role-picker" aria-label="I am a" value={role} onChange={(e) => setRole(e.target.value)}>
      <option value="">I am… (everyone)</option>
      {roles.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
    </select>
  );
  return mobile ? <li className="menu__list-item role-picker--mobile">{select}</li> : select;
}
