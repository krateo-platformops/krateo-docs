import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import CodeBlock from '@theme/CodeBlock';
import Heading from '@theme/Heading';
import Layout from '@theme/Layout';
import CapabilityGrid from '@site/src/components/CapabilityGrid';
import RolePaths from '@site/src/components/RolePaths';

export default function Home(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  const installer = String(siteConfig.customFields?.installerVersion);
  return (
    <Layout title="Docs" description={siteConfig.tagline}>
      <header className="home-hero">
        <div className="container home-hero__inner">
          <div>
            <Heading as="h1">The cloud management platform on Kubernetes</Heading>
            <p>
              Krateo PlatformOps is open source. Platform teams publish
              approved services as blueprints. Teams order them from a portal or with <code>kubectl</code>, on public
              cloud, private cloud, bare metal or SaaS.
            </p>
            <div className="home-hero__actions">
              <Link className="button button--primary button--lg" to="/next/get-started/what-is-krateo-platformops">What is Krateo?</Link>
              <Link className="button button--outline button--lg" to="/components">Component catalog</Link>
            </div>
          </div>
          <div className="home-hero__try">
            <Heading as="h2">Try it</Heading>
            <CodeBlock language="bash">{`helm install installer \\
  oci://ghcr.io/krateo-platformops/charts/installer \\
  --version ${installer} \\
  --namespace krateo-system --create-namespace \\
  --set bootstrap.coreProvider.enabled=true`}</CodeBlock>
            <p>Needs a cluster with Kubernetes 1.36 or later. On a local cluster, follow <Link to="/components/administration/installer/runbooks/kind-default-profile">install on kind</Link>.</p>
          </div>
        </div>
      </header>
      <main className="container home">
        <section>
          <Heading as="h2">What Krateo does</Heading>
          <CapabilityGrid />
        </section>
        <section>
          <Heading as="h2">Start where you are</Heading>
          <RolePaths />
        </section>
        <p className="muted">These docs describe installer {installer}. Earlier releases are in the version menu.</p>
      </main>
    </Layout>
  );
}
