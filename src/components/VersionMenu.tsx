import type {ReactNode} from 'react';
import DropdownNavbarItem from '@theme/NavbarItem/DropdownNavbarItem';
import {useActiveDocContext, useVersions} from '@docusaurus/plugin-content-docs/client';
import useVersionInView from './useVersionInView';

/**
 * Version menu. Pages outside the hand-written docs (home, components) describe the installer line, so the
 * menu says so there; the built-in one would show the default version.
 */
export default function VersionMenu({mobile, position}: {mobile?: boolean; position?: 'left' | 'right'}): ReactNode {
  const versions = useVersions(undefined);
  const {alternateDocVersions} = useActiveDocContext(undefined);
  const inView = useVersionInView();
  const active = versions.find((v) => v.name === inView) ?? versions[0];
  const items = versions.map((v) => ({
    label: v.label,
    to: alternateDocVersions[v.name]?.path ?? v.docs.find((d) => d.id === v.mainDocId)?.path ?? v.path,
    isActive: () => v === active,
  }));
  return <DropdownNavbarItem mobile={mobile} position={position} label={mobile ? 'Versions' : active.label} to={undefined} items={items} className="version-menu" />;
}
