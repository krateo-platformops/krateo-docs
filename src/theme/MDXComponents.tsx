import type {ReactNode} from 'react';
import MDXComponents from '@theme-original/MDXComponents';
import AgentikoPath from '@site/src/components/AgentikoPath';
import CapabilityGrid from '@site/src/components/CapabilityGrid';
import FilterTable from '@site/src/components/FilterTable';
import InstallerCommand from '@site/src/components/InstallerCommand';
import RepoMap from '@site/src/components/RepoMap';

// Available in every page without an import. Glance, CardList and RepoGroup only style the Markdown inside them.
const box = (className: string) => ({children}: {children: ReactNode}) => <div className={className}>{children}</div>;
export default {...MDXComponents, AgentikoPath, CapabilityGrid, FilterTable, InstallerCommand, RepoMap, Glance: box('glance'), CardList: box('card-list'), RepoGroup: box('repo-group')};
