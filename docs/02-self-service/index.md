---
title: Self-service and provisioning
slug: /self-service
sidebar_position: 1
sidebar_label: Overview
description: Turn Helm charts into services that teams order from the portal or with kubectl, and build the portal pages around them.
---

This section is for the platform team. It shows how to turn your own Helm charts into services that teams order, and how to build the portal pages around them.

If you haven't yet, start with the [Quickstart](../01-get-started/quickstart.md), which publishes and orders a service from start to finish, and [How Krateo works](../01-get-started/how-krateo-works.md), which explains what happens behind it. This section builds on both.

Read [Self-service and blueprints](./self-service-and-blueprints.md) first. It's a short overview: what the platform team does, what its users do, and what happens to an order.

Each chapter starts with what everyone needs. Its **Advanced** pages cover features that you need only in some situations.

## Blueprints

A blueprint is a Helm chart that Krateo offers as a service.

- [Write a chart for Krateo](./01-blueprints/write-a-chart-for-krateo.md)
- [Name the objects of a chart](./01-blueprints/name-the-objects-of-a-chart.md)
- [Publish a blueprint](./01-blueprints/publish-a-blueprint.md)
- [Use a private registry](./01-blueprints/use-a-private-registry.md)
- [Blueprint versions and upgrades](./01-blueprints/blueprint-versions-and-upgrades.md)
- [Upgrade policies](./01-blueprints/upgrade-policies.md)
- Advanced: [Shape the order form of a blueprint](./01-blueprints/advanced/shape-the-order-form-of-a-blueprint.md), [Custom status and health](./01-blueprints/advanced/custom-status-and-health.md), [Check a chart before publishing](./01-blueprints/advanced/check-a-chart-before-publishing.md), [Pin a chart by digest](./01-blueprints/advanced/pin-a-chart-by-digest.md), [Tune the controller](./01-blueprints/advanced/tune-the-controller.md), [Controller pools](./01-blueprints/advanced/controller-pools.md), [Annotations for chart objects](./01-blueprints/advanced/annotations-for-chart-objects.md)

## Compositions

A composition is one order of a blueprint. Krateo installs it as a Helm release and keeps it in the state you declared.

- [How compositions work](./02-compositions/how-compositions-work.md)
- [Create, modify and delete a composition](./02-compositions/create-modify-and-delete-a-composition.md)
- [Check the status of a composition](./02-compositions/check-the-status-of-a-composition.md)
- [Pause and resume](./02-compositions/pause-and-resume.md)
- [Fields of a composition](./02-compositions/composition-fields.md)
- Advanced: [Management and deletion policies](./02-compositions/advanced/management-and-deletion-policies.md), [Recover a stuck install](./02-compositions/advanced/recover-a-stuck-install.md)

## Portal pages

Every page of the portal is built from Kubernetes resources called widgets. [Portal model: widgets and RESTActions](./portal-model-widgets-and-restactions.md) explains how they work together.

- [Build a portal page](./03-portal-pages/build-a-portal-page.md)
- [Give each row its own page](./03-portal-pages/give-each-row-its-own-page.md)
- [Add a form](./03-portal-pages/add-a-form.md)
- [Form configuration](./03-portal-pages/form-configuration.md)
- [Form autocomplete and dependencies](./03-portal-pages/form-autocomplete-and-dependencies.md)
- [Add a button](./03-portal-pages/add-a-button.md)
- [Add a menu to each row](./03-portal-pages/add-a-menu-to-each-row.md)
- [All widgets](./03-portal-pages/widgets/index.md): an example for each widget
- [All actions](./03-portal-pages/actions/index.md): an example for everything that a click can do
- Advanced: [Write your own order form](./03-portal-pages/advanced/write-your-own-order-form.md), [Keep widgets up to date](./03-portal-pages/advanced/keep-widgets-up-to-date.md)

## RESTActions

A RESTAction collects data from the Kubernetes API or any other HTTP API, so that portal pages can show it.

- [Write a RESTAction](./04-restactions/write-a-restaction.md)
- [Chain calls](./04-restactions/chain-calls.md)
- [Call an external API](./04-restactions/call-an-external-api.md)
- [Pass values to a RESTAction](./04-restactions/pass-values-to-a-restaction.md)
- [Handle failed calls](./04-restactions/handle-failed-calls.md)
- [Who sees what](./04-restactions/who-sees-what.md)
- [Fields of a RESTAction](./04-restactions/restaction-fields.md)
- Advanced: [Use the user's identity](./04-restactions/advanced/use-the-users-identity.md), [Test a RESTAction](./04-restactions/advanced/test-a-restaction.md), [jq functions](./04-restactions/advanced/jq-functions.md), [Caching](./04-restactions/advanced/caching.md)

## More

- [Use Krateo from a program](./use-krateo-from-a-program.md): order services from a script or a pipeline
- [Ready-made blueprints and the Marketplace](./ready-made-blueprints-and-the-marketplace.md) (not reviewed yet)
- Under the hood: [How snowplow serves the portal](./05-under-the-hood/how-snowplow-serves-the-portal.md) (not reviewed yet)
- [Repositories and tags for compositions](./repositories-tags-and-tokens-for-compositions.md)

## Components

- [core-provider](/components/self-service/core-provider/)
- [frontend](/components/self-service/frontend/)
- [snowplow](/components/self-service/snowplow/)
