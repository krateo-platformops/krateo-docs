---
title: "Build your platform"
slug: /build
sidebar_position: 1
sidebar_label: Overview
description: Turn Helm charts into services that teams order from the portal or with kubectl, and build the portal pages around them.
---

This section is for the platform team. It shows how to turn your own Helm charts into services that teams order, and how to build the portal pages around them.

If you haven't yet, start with the [Quickstart](../01-get-started/quickstart.md), which publishes and orders a service from start to finish, and [How Krateo works](../01-get-started/how-krateo-works.md), which explains what happens behind it. This section builds on both.

Each chapter starts with what everyone needs. Its **Advanced** pages cover features that you need only in some situations.

## Blueprints

A blueprint is a Helm chart that Krateo offers as a service.

- [Write a chart for Krateo](./01-blueprints/write-a-chart-for-krateo.md)
- [Publish a blueprint](./01-blueprints/publish-a-blueprint.md)
- [Use a private registry](./01-blueprints/use-a-private-registry.md)
- [Release a new chart version](./01-blueprints/release-a-new-chart-version.md)
- Advanced: [Custom status and health](./01-blueprints/advanced/custom-status-and-health.md), [Check a chart before publishing](./01-blueprints/advanced/check-a-chart-before-publishing.md), [Pin a chart by digest](./01-blueprints/advanced/pin-a-chart-by-digest.md), [Tune the controller](./01-blueprints/advanced/tune-the-controller.md)

## Compositions

A composition is one order of a blueprint. Krateo installs it as a Helm release and keeps it in the state you declared.

- [How compositions work](./02-compositions/how-compositions-work.md)
- [Create, change and delete a composition](./02-compositions/create-change-and-delete-a-composition.md)
- [Pause and resume](./02-compositions/pause-and-resume.md)
- Advanced: [Limit what Krateo may do](./02-compositions/advanced/limit-what-krateo-may-do.md), [Recover a stuck install](./02-compositions/advanced/recover-a-stuck-install.md), [Choose the release name](./02-compositions/advanced/choose-the-release-name.md)

## RESTActions

A RESTAction collects data from the Kubernetes API or any other HTTP API, so that portal pages can show it.

- [Write a RESTAction](./03-restactions/write-a-restaction.md)
- [Call an external API](./03-restactions/call-an-external-api.md)
- Advanced: [Show only what the user may see](./03-restactions/advanced/show-only-what-the-user-may-see.md), [Extras, pagination, errors and caching](./03-restactions/advanced/extras-pagination-errors-and-caching.md), [Test a RESTAction](./03-restactions/advanced/test-a-restaction.md)

## Portal pages

Every page of the portal is built from Kubernetes resources called widgets.

- [How the portal is built](./04-portal-pages/how-the-portal-is-built.md)
- [Add a page to the portal](./04-portal-pages/add-a-page-to-the-portal.md)
- [Show data in a table or list](./04-portal-pages/show-data-in-a-table-or-list.md)
- [Add buttons and actions](./04-portal-pages/add-buttons-and-actions.md)
- Advanced: [Order forms for a blueprint](./04-portal-pages/advanced/order-forms-for-a-blueprint.md), [Filters, charts and live updates](./04-portal-pages/advanced/filters-charts-and-live-updates.md)
- [All widgets](./04-portal-pages/all-widgets.md)

## More

- [Providers](./providers.md): manage what lives outside the cluster
- [Ready-made blueprints and the Marketplace](./ready-made-blueprints-and-the-marketplace.md)
- Under the hood: [How snowplow serves the portal](./07-under-the-hood/how-snowplow-serves-the-portal.md)

## Components

- [core-provider](/components/build/core-provider/)
- [frontend](/components/build/frontend/)
- [snowplow](/components/build/snowplow/)
