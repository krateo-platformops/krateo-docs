---
title: Outside services
description: Every service outside your cluster that Krateo's programs can send data to, what they send, and how to switch each one off or point it elsewhere.
sidebar_position: 12
type: reference
---

Krateo runs in your cluster and keeps its own data there. Some of its programs work with services outside. This page lists them, says what each one receives, and shows the setting that controls it.

In a default installation, Krateo contacts only two kinds of services: **registries**, to download its charts and images, and its **public blueprint catalog**. Everything else starts when you switch on a feature or enter an address.

All settings go into your `krateo-values.yaml`. [Change a component's values safely](./change-a-component-s-values-safely.md) shows how to apply the file, and [Choose what to install](./choose-what-to-install.md) how to switch a feature on or off.

## On in a default installation

| Service | What it receives | Switch off or point elsewhere |
|---|---|---|
| **Registries** for charts and images | The names of the charts and images, your cluster's network address, and the registry's credential if you set one | Can't be switched off, because Krateo installs its parts from there. For charts, `ociRepo` names another registry, and `registryAuth` its credentials. For images, set up a mirror in the container runtime of the nodes: Krateo has no single setting for all of them |
| **Public blueprint catalog** at `krateo-blueprints.github.io` | Your cluster's network address | `liveIndex: false`, as shown below, switches the regular reading off. The portal then shows the catalog that came with your version. `componentValues.portal.marketplace.blueprintsServerUrl` names another server for the regular reading |

To switch the regular reading of the catalog off, set the same value for the portal and for the pages that show the catalog:

```yaml title="krateo-values.yaml"
componentValues:
  portal: {marketplace: {liveIndex: false}}
  marketplace-page: {marketplace: {liveIndex: false}}
  blueprints-page: {marketplace: {liveIndex: false}}
  builders-page: {marketplace: {liveIndex: false}}
  compositions-page: {marketplace: {liveIndex: false}}
  dashboard-page: {marketplace: {liveIndex: false}}
  search-page: {marketplace: {liveIndex: false}}
```

The catalog then doesn't use registries that an administrator added in the portal's settings either. Delete them there, if nothing should be read from them. Installing a blueprint from the catalog still downloads it from its registry or server.

### Addresses for your firewall

These are the outside addresses that we saw in a default installation:

| Used for | Addresses |
|---|---|
| Charts and images | `ghcr.io`, `pkg-containers.githubusercontent.com`, `registry-1.docker.io`, `auth.docker.io`, `production.cloudfront.docker.com`, `quay.io`, `cdn01.quay.io`, `reg.kyverno.io`, `docker.hyperdx.io` |
| Blueprint catalog | `krateo-blueprints.github.io` |

All of them use HTTPS on port 443. The registries can change the addresses of their download servers at any time. Optional features can need more registries.

## Off until you switch them on

| Service | What it receives | Setting | Point elsewhere |
|---|---|---|---|
| **AI models** for the assistants | Questions, answers, and what the assistants read in the cluster, such as objects and logs. Can contain personal data | `features.coreAgents`, `features.agentGateway` | Yes: a model of your own with `localModel`, or another address with `componentValues.agentgateway-policies.llm.custom.host` |
| **Content checks and speech** for the assistants | The text of questions and answers, or what is spoken | `componentValues.agentgateway-policies`, under `guardrails`, `tts`, `stt` and `audio`. Only a check inside the cluster is on | By choosing another service |
| **Web search** for the assistants | The search words, and the addresses of the pages that are opened | `features.webSearch` | No |
| **Schema catalog** at `schemas.fluxoperator.dev`, used by the assistants | The kinds of Kubernetes objects that are looked up | Comes with `features.coreAgents`. There's no setting that switches off only this service | No |
| **GitHub**, read by the assistants | The names of the repositories and files that are read, and a token if you set one | Comes with `features.coreAgents` | No |
| **GitHub**, for blueprints that create repositories | Data of the repositories and of the organization, names of members, and the sign-in of your GitHub App | Nothing is sent until you create such an object. `features.gitProviderToken` for the GitHub App | No |
| **Other Git servers** | What a blueprint writes into a repository | Nothing is sent until you create such an object | The address is in each object |
| **E-mail server** | Names, e-mail addresses, and links to confirm an account or to set a password | `componentValues.krateo-keycloak-realm.realm.smtp`, `componentValues.identity-lifecycle.accessRequest.smtp` | Yes, any mail server |
| **HubSpot**, for contacts | Contact details and consent of people who ask for access | `componentValues.identity-lifecycle.accessRequest.crm` | No other product |
| **Zendesk**, for tickets | The tickets, and who wrote them | `features.serviceDesk`, `componentValues.zendesk-kog.zendesk.baseUrl` | No other product |
| **Your identity provider** | The data that is exchanged when somebody signs in | None is set up. `componentValues.krateo-keycloak-realm.identityProviders`, or [authn's own objects](../05-security/sign-in-with-your-identity-provider.md) | Yes |
| **Certificate authority**, such as Let's Encrypt | A contact address and your host names. Public certificates make the host names visible to everybody | `componentValues.cert-manager-issuers.acme`, `componentValues.cert-manager-issuers.acmeDns01` | Yes, with `server`. Certificates through DNS work only with Cloudflare |
| **DNS service** | Host names and addresses | `features.externalDns`, `externalDns.provider.name` | Yes, another supported service |
| **Object storage** for backups | Copies of the databases, including user accounts | `features.cnpgBackups`, `features.backupCopy` | Yes, any storage with the S3 protocol |
| **Secret store** | The secrets that are read from it or written to it | `features.secretStores` | Yes |
| **Key service** that signs the audit seal | Checksums of the audit records, not the records | `componentValues.krateo-audit-worm.checkpoint` | Yes |
| **Your own monitoring** | Logs, metrics, traces and audit records. Can contain personal data | `features.otelExport`, `componentValues.otel-collector-export.destinations` | Yes, any receiver for OTLP |
| **Clouds**: OpenStack and Google Cloud | What people order, with the names of projects and users | `features.openstack`, `features.configConnector` | OpenStack: yes |
| **Receivers of alerts** that you enter in the log viewer | The text of the alert, which can quote log lines | None is set up. Remove it in the log viewer | Yes |

## Reports to the makers of the software

Krateo includes programs of other makers. Some of them can report crashes or usage to their maker.

| Program | What it can report | In Krateo |
|---|---|---|
| ClickHouse, the database for telemetry | Crashes and internal errors | Off |
| HyperDX, the log viewer | Version, number of users, size of the tables | Off |
| The operator for MongoDB | Usage | Off |
| vCluster, for tenants with a platform of their own | Version and settings | Off |
| Keycloak, only with `features.keycloak` | During the installation, a library that it uses (Liquibase) connects to `config.liquibase.com` and `config-endpoint.liquibase.com` | There is no setting for this in the Krateo charts yet |

We don't know of reports by the other programs, but we haven't confirmed it with each maker. In our test, none of them contacted its maker.

## What a browser loads

The portal brings its own fonts and scripts. A browser contacts another server only for a picture with an outside address, such as a logo that you set or the picture of a user. In a tenant's own platform, a built-in user without a picture gets one from Gravatar (`gravatar.com`), so Gravatar sees the network address of whoever looks at it.

## What your teams add

Blueprints, and the programs that your teams run, can contact any address that your network allows. Krateo can't list these for you. To limit them, use network policies or a firewall, and decide who may [publish blueprints](../02-self-service/index.md).

## How we checked this

- **Settings:** compared with the charts of installer 0.3.1103. All settings named here also exist in 0.3.1122.
- **Seen in traffic:** in a test with installer 0.3.1057, we recorded the connections of a default installation during the installation and for two hours after it, and of an installation with 26 optional features during the installation and for one hour. We saw the registries, the blueprint catalog, and the two addresses that Keycloak's library connects to. No other outside address appeared.
- **Known only from the charts and the source:** all other services on this page. The assistants, the DNS service and the clouds weren't part of the test, and for other features we hadn't entered an outside address.
- **Not covered:** a program that reports only once a day, or only after a crash, can be missed in a test of this length.

To see what your own installation contacts, record the outgoing connections at your firewall.

## Next steps

- [What Krateo needs from your infrastructure](../01-get-started/what-krateo-needs-from-your-infrastructure.md)
- [Security, audit and compliance](../05-security/security-audit-and-compliance.md)
