import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {usePluginData} from '@docusaurus/useGlobalData';
import Layout from '@theme/Layout';

type Area = {slug: string; title: string; summary: string};

export default function Home(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  const {areas} = usePluginData('site-data') as {areas: Area[]};
  return (
    <Layout title="Docs" description={siteConfig.tagline}>
      <header className="hero hero--krateo">
        <div className="container">
          <h1 className="hero__title">Krateo PlatformOps</h1>
          <p className="hero__subtitle">
            An open source cloud management platform on Kubernetes: a catalog of services teams order
            themselves, on any cloud, with identity, governance, operations and cost in one place.
          </p>
          <Link className="button button--primary button--lg" to="/next/get-started/quickstart">Quickstart</Link>{' '}
          <Link className="button button--secondary button--lg" to="/next/get-started">What is Krateo?</Link>
        </div>
      </header>
      <main className="container">
        <div className="card-grid">
          {areas.map((a) => (
            <Link key={a.slug} className="cap-card" to={`/next/${a.slug}`}>
              <h3>{a.title}</h3>
              <p>{a.summary}</p>
            </Link>
          ))}
        </div>
        <p>Docs for installer {String(siteConfig.customFields?.installerVersion)}. Earlier releases are in the version menu.</p>
      </main>
    </Layout>
  );
}
