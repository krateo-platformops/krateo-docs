import type {ReactNode} from 'react';
import Footer from '@theme-original/DocItem/Footer';
import {useDoc} from '@docusaurus/plugin-content-docs/client';

/** A page problem becomes a GitHub issue with the page already filled in. */
export default function DocItemFooter(): ReactNode {
  const {metadata} = useDoc();
  const query = new URLSearchParams({title: `Docs: ${metadata.title}`, body: `Page: ${metadata.permalink}\n\nWhat is wrong or missing?\n`});
  return (
    <>
      <p className="page-feedback">Something wrong or missing on this page? <a href={`https://github.com/krateo-platformops/krateo-docs/issues/new?${query}`}>Tell us on GitHub</a></p>
      <Footer />
    </>
  );
}
