import type {ReactNode} from 'react';
import MDXComponents from '@theme-original/MDXComponents';
import CapabilityGrid from '@site/src/components/CapabilityGrid';
import FilterTable from '@site/src/components/FilterTable';
import RolePaths from '@site/src/components/RolePaths';

// Available in every page without an import. Glance and CardList only style the Markdown inside them.
const box = (className: string) => ({children}: {children: ReactNode}) => <div className={className}>{children}</div>;
export default {...MDXComponents, CapabilityGrid, FilterTable, RolePaths, Glance: box('glance'), CardList: box('card-list')};
