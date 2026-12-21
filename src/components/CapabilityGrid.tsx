import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import {usePluginData} from '@docusaurus/useGlobalData';
import type {SiteData} from './types';

/** The seven capability areas as cards. */
export default function CapabilityGrid(): ReactNode {
  const {areas} = usePluginData('site-data') as SiteData;
  return (
    <div className="card-grid">
      {areas.map((a) => (
        <Link key={a.slug} className="cap-card" to={`/next/${a.slug}`}><b>{a.title}</b><span>{a.summary}</span></Link>
      ))}
    </div>
  );
}
