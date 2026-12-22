import type {ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import {useActivePluginAndVersion, useDocsVersion, useDocVersionSuggestions, useVersions} from '@docusaurus/plugin-content-docs/client';
import type {Props} from '@theme/DocVersionBanner';

/** On every frozen version: what the reader is looking at, and where the installer line's page is. */
export default function DocVersionBanner({className}: Props): ReactNode {
  const {version, label} = useDocsVersion();
  const pluginId = useActivePluginAndVersion()?.activePlugin.pluginId;
  const current = useVersions(pluginId).find((v) => v.name === 'current');
  const {latestVersionSuggestion} = useDocVersionSuggestions(pluginId);
  if (version === 'current' || !current) return null;
  const to = current.docs.find((d) => d.id === current.mainDocId)?.path ?? current.path;
  const migrate = version.startsWith('3.') ? current.docs.find((d) => d.id === 'migrate/index')?.path : undefined;
  return (
    <div className={clsx(className, 'alert alert--warning margin-bottom--md version-banner')} role="note">
      You are reading {label}. {latestVersionSuggestion.name === version ? 'The installer line is newer.' : 'This version is archived.'}{' '}
      Pages that are new in the installer line don't exist here. <Link to={to}>Go to {current.label}</Link>
      {migrate && <> or <Link to={migrate}>migrate from Krateo 3</Link></>}
    </div>
  );
}
