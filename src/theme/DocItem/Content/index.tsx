import type {ReactNode} from 'react';
import clsx from 'clsx';
import {ThemeClassNames} from '@docusaurus/theme-common';
import {useDoc, useDocsVersion} from '@docusaurus/plugin-content-docs/client';
import Heading from '@theme/Heading';
import MDXContent from '@theme/MDXContent';
import type {Props} from '@theme/DocItem/Content';

type Extra = {type?: string; status?: string; component?: string; version?: string; source?: string};
const capital = (s: string) => s[0].toUpperCase() + s.slice(1).replace(/-/g, ' ');

/** What kind of page this is, whether it is finished, and which version it describes. */
function PageFacts(): ReactNode {
  const {frontMatter, metadata} = useDoc();
  const {label} = useDocsVersion();
  const f = frontMatter as Extra;
  if (!f.type && !f.component) return null;
  const status = f.status ?? (f.component ? 'generated' : undefined);
  const version = f.source?.match(/@([^/]+)\//)?.[1] ?? f.version;
  return (
    <div className="page-facts">
      <span className="chip">{f.component && !f.version ? 'From the component' : capital(f.type ?? 'component')}</span>
      {status && <span className={`chip chip--${status}`}>{capital(status)}</span>}
      <span className="chip">{f.component && version ? `${f.component} ${version}` : label}</span>
      {metadata.unlisted && <span className="chip">Unlisted</span>}
    </div>
  );
}

// Same as the original, with the facts under the title.
export default function DocItemContent({children}: Props): ReactNode {
  const {metadata, frontMatter, contentTitle} = useDoc();
  const title = !frontMatter.hide_title && contentTitle === undefined ? metadata.title : null;
  return (
    <div className={clsx(ThemeClassNames.docs.docMarkdown, 'markdown')}>
      {title && <header><Heading as="h1">{title}</Heading></header>}
      <PageFacts />
      <MDXContent>{children}</MDXContent>
    </div>
  );
}
