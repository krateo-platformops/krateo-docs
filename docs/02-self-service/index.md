---
title: Self-service and provisioning
slug: /self-service
sidebar_position: 1
sidebar_label: Overview
description: Turn Helm charts into services that teams order from the portal or with kubectl, and build the portal pages around them.
---

This section is for the platform team. It shows how to turn your own Helm charts into services that teams order, and how to build the portal pages around them.

If you haven't yet, start with the [Quickstart](../01-get-started/quickstart.md), which publishes and orders a service from start to finish, and [How Krateo works](../01-get-started/how-krateo-works.md), which explains what happens behind it. This section builds on both.

[Self-service and blueprints](./self-service-and-blueprints.md) gives you the overview: who does what, and what happens to an order.

Each chapter starts with what everyone needs. Its **Advanced** pages cover features that you need only in some situations.

## Blueprints

A blueprint is a Helm chart that Krateo offers as a service.

- [Write a chart for Krateo](./01-blueprints/write-a-chart-for-krateo.md)
- [Publish a blueprint](./01-blueprints/publish-a-blueprint.md)
- [Use a private registry](./01-blueprints/use-a-private-registry.md)
- [Blueprint versions and upgrades](./01-blueprints/blueprint-versions-and-upgrades.md)
- Advanced: [Custom status and health](./01-blueprints/advanced/custom-status-and-health.md), [Check a chart before publishing](./01-blueprints/advanced/check-a-chart-before-publishing.md), [Pin a chart by digest](./01-blueprints/advanced/pin-a-chart-by-digest.md), [Tune the controller](./01-blueprints/advanced/tune-the-controller.md)

## Compositions

A composition is one order of a blueprint. Krateo installs it as a Helm release and keeps it in the state you declared.

- [How compositions work](./02-compositions/how-compositions-work.md)
- [Create, modify and delete a composition](./02-compositions/create-modify-and-delete-a-composition.md)
- [Pause and resume](./02-compositions/pause-and-resume.md)
- Advanced: [Management and deletion policies](./02-compositions/advanced/management-and-deletion-policies.md), [Recover a stuck install](./02-compositions/advanced/recover-a-stuck-install.md)

## Portal pages and RESTActions

- [Portal model: widgets, RESTActions, live updates](./portal-model-widgets-restactions-live-updates.md)
- [Build a portal page](./build-a-portal-page.md)
- [Write RESTActions](./write-restactions.md)
- [Build forms, tables and actions](./build-forms-tables-and-actions.md)

## More

This page is an outline, not written yet.

- [Repositories and tags for compositions](./repositories-tags-and-tokens-for-compositions.md)

## Components

- [core-provider](/components/self-service/core-provider/)
- [frontend](/components/self-service/frontend/)
- [snowplow](/components/self-service/snowplow/)
