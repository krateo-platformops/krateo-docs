import type {ReactNode} from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import CodeBlock from '@theme/CodeBlock';
import {installerCommand} from '../installer-command.mjs';

/** The `helm install` of the installer chart, at the installer version these docs describe. */
export default function InstallerCommand({values}: {values?: string}): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  return <CodeBlock language="bash">{installerCommand(String(siteConfig.customFields?.installerVersion), values)}</CodeBlock>;
}
