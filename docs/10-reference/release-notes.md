---
title: Release notes
description: What changed in Krateo 4, 3 and 2.7, what stops working, and where to find the changes of each installer version.
sidebar_position: 9
type: reference
---

This page sums up each major version. The changes of every single version are in the [releases of the installer](https://github.com/krateo-platformops/installer/releases) and on each component's page in the [catalog](/components).

## Krateo 4

Krateo 4 is delivered in installer versions that start with `0.3.`. There's no installer version `4.0.0` yet, so always name the full installer version when you install, upgrade or report a problem. [Upgrade Krateo](../08-administration/upgrade-krateo.md) shows how to find yours.

### What's new

- **One Helm chart installs everything.** It registers each component of Krateo with a CompositionDefinition, the same way your own blueprints are registered. See [Installing and upgrading Krateo](../08-administration/installing-and-upgrading-krateo.md).
- **Optional features are switches** in the values file, such as announcements, tenant onboarding or a service desk. See [Choose what to install](../08-administration/choose-what-to-install.md).
- **A new portal.** Pages are built from new widgets, and a page enters the menu through its own annotations. You can register a blueprint and order from it without leaving the portal. See the [quickstart](../01-get-started/quickstart.md).
- **Logs, metrics, traces and Kubernetes events in one database**, ClickHouse, with summaries, alerts and service levels in the portal. See the [Observability data model](../06-operations/observability-data-model.md).
- **An audit trail with a page of its own.** It holds sign-ins, and changes made in the portal once you switch on their recording. See [Query the audit trail](../05-security/query-the-audit-trail.md).

### What stops working

- **There's no upgrade in place from Krateo 3.** You move to a new cluster. See [Plan the migration](../09-migrate/plan-the-migration.md).
- **Kubernetes 1.36 or later is required.** On an older cluster, Helm refuses to install Krateo.
- **`krateoctl` isn't needed any more.** The installer chart and Helm replace it. See [krateoctl](./krateoctl.md).
- **Many widgets are gone or have changed**, among them `Page`, `Panel`, `DataGrid` and `NavMenu`. You rewrite your portal pages. See [Portal pages and widgets](../09-migrate/portal-pages-and-widgets.md).
- **The FinOps kinds of Krateo 3 no longer exist**, such as `ExporterScraperConfig` and `FocusConfig`. See [Cost management](../07-cost/index.md).

### Before you upgrade between installer versions

Read [Upgrade Krateo](../08-administration/upgrade-krateo.md) first. It lists the versions that need a step from you, and says which ones you can go back from.

## Krateo 3

- **PostgreSQL instead of etcd for events.** Krateo's own etcd was overloaded by the events of the cluster.
- **Services of their own for events and resources**, so that long lists no longer have to be read from every namespace.
- **`krateoctl` replaces the installer that ran as a controller.**
- **Metrics and traces with OpenTelemetry** from the new services and the core controllers.

To move from 2.7, follow the [migration guide](/how-to-guides/migrate-krateo/migrate-from-2-7-0-to-3-0-0). A direct upgrade in place without its steps isn't supported.

Full text: [Release 3.0.0](/release-notes/release-note-3.0.0), [versions of the components](/release-notes/matrix)

## Krateo 2.7

- **More stable updates of compositions**, and names of Helm releases that no longer collide.
- **A new generator for CRDs** in `oasgen-provider`, with nested fields and paging.
- **FinOps policies come from OCI images** instead of ConfigMaps.
- **`Sweeper`** cleans up etcd before it reaches its size limit.
- **`InlineGroup` is now `ButtonGroup`**, and RESTActions for OAuth2 and OIDC have to set the authorization header themselves.

Full text: [Release 2.7.0](/2.7.0/release-notes/release-note-2-7-0)
