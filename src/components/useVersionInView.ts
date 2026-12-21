import {useActiveDocContext, useActivePluginAndVersion} from '@docusaurus/plugin-content-docs/client';

/**
 * The docs version this page belongs to. The default version is served at "/", so Docusaurus counts the home
 * page and every other page outside the docs as part of it; those pages describe the installer line.
 */
export default function useVersionInView(): string {
  const active = useActivePluginAndVersion();
  const {activeDoc} = useActiveDocContext(undefined);
  const inDocs = active?.activePlugin.pluginId === 'default';
  return inDocs && !activeDoc ? 'current' : active?.activeVersion?.name ?? 'current';
}
