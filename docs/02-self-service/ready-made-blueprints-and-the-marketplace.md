---
title: Ready-made blueprints and the Marketplace
description: Find published blueprints in the portal's Marketplace, install one with a few clicks, add your own chart registries, and publish a chart that isn't listed from the portal.
sidebar_position: 6
type: how-to
capability: '1.1'
sidebar_label: Ready-made blueprints and the Marketplace (NOT REVIEWED)
status: draft
---

:::danger[NOT REVIEWED YET]
This page is a candidate. Nobody has reviewed its text, so don't rely on it yet.
:::

You don't have to write every blueprint yourself. The portal's **Marketplace** lists ready-made blueprints, such as a virtual machine, a Kubernetes cluster or a database, and installs one for you. Installing a blueprint does what [Publish a blueprint](./01-blueprints/publish-a-blueprint.md) does with `kubectl`: it creates a CompositionDefinition for the chart. After that, the blueprint is yours like any other, and teams order it from **Blueprints**.

## Two pages: Marketplace and Blueprints

| Page | What it shows | Who sees it |
|---|---|---|
| **Marketplace** | Charts you can install, from chart registries. A switch at the top changes between **Blueprints** (the default) and **Operators**. | The platform team: by default the `admins` group |
| **Blueprints** | Blueprints installed on this platform, which people can order | Everyone who may read them |

The Marketplace is in the portal's sidebar, under **Operations**, at `/marketplace`.

## Where the Marketplace's blueprints come from

- **The built-in catalog.** Krateo installs a list of curated blueprints with the portal, and refreshes it from the krateo-blueprints chart repository, so blueprints released there appear without a new Krateo release. An installation without internet access shows the list it was installed with.
- **Registries you add.** In **Settings**, on the **Marketplace** tab, a platform administrator can add a Helm repository that serves an `index.yaml` over http or https. OCI registries (`oci://`) can't be added yet. The Marketplace then lists its blueprints too, labelled with the registry's name. A private repository needs a Secret with its token, or username and password: the form says which Secrets it can use.

A chart is listed only if its newest version declares itself a blueprint people order, with the annotation `krateo.io/kind: outcome` in its `Chart.yaml`. `krateo.io/category` sorts it into a category, such as `database` or `virtual-machine`. Charts marked `krateo.io/kind: operator` are listed under **Operators**. Charts without either mark, such as libraries, stay out.

Each card says at the bottom where the blueprint stands:

- **Krateo certified**: marked as certified in the built-in catalog. A blueprint from a registry you added never gets this label.
- **Approved here**: your platform team approved this version.
- **Tested** with a level, or **Test expired**: the result of the last test recorded in the built-in catalog.
- **Not approved yet**: from the built-in source, but without a recorded test or an approval here.
- **Community**: none of these. Community blueprints are hidden until you select **Include community**, which appears only if there are any. If the page shows no blueprints, select it: at the moment, every blueprint in the built-in catalog is a community one.

## Install a blueprint

1. Open **Marketplace** and select a card to see what the blueprint creates and what it needs.
2. Select **Install blueprint**. The install page shows the CompositionDefinition it will create, with the chart's address and version filled in.
3. Choose the **Namespace** the blueprint lives in, and select **Install blueprint**. The portal shows the exact resource it's about to create. Select **Confirm create**.

The portal opens the blueprint's page, which says **Ready** when Krateo has created its kind, usually within a minute. Teams then find it under **Blueprints**.

Some blueprints need something else on the cluster first, such as a provider or a CRD. They declare it in their chart, and the install page lists each requirement and whether it is met.

## Publish a chart that isn't listed

The install page also works for any chart, listed or not: open `/marketplace/<name>/install`, with the name you want for the blueprint. The [Quickstart](../01-get-started/quickstart.md) publishes its game this way:

1. Open `http://<portal>/marketplace/golden-path/install`. The page notes that the chart isn't in the Marketplace catalog. You can go on.
2. Leave **Name** as it is, and select the **Namespace**.
3. Open the **Chart source** section. In **Chart URL**, enter the registry path, such as `oci://ghcr.io/krateo-platformops/charts`, and the **Chart version**. Both are required. Leave **Chart name**, under the optional settings: it's already filled in with the name from the address.
4. Select **Install blueprint**, then **Confirm create**.

No button leads to this page for a chart that isn't listed: type the address. To make a chart show up in the Marketplace instead, publish it in a Helm repository with the `krateo.io/kind: outcome` annotation, and add the repository in **Settings**.

## After installing

A blueprint from the Marketplace is a normal CompositionDefinition. Everything in [Blueprints](./01-blueprints/publish-a-blueprint.md) applies to it: you can [release a new chart version](./01-blueprints/blueprint-versions-and-upgrades.md), [pin it by digest](./01-blueprints/advanced/pin-a-chart-by-digest.md) or [tune its controller](./01-blueprints/advanced/tune-the-controller.md).

The Marketplace shows installed blueprints with a check mark and an **Open** button instead of **Install**. It won't install a second blueprint whose kind another blueprint already serves.

## Components

- [core-provider](/components/self-service/core-provider): turns the installed chart into a kind and a controller
- [krateo-marketplace-catalog](/components/self-service/marketplace-catalog): the built-in catalog of blueprints
- [Portal pages](/components/self-service/portal): marketplace-page, blueprints-page and settings-page
- [blueprint-render-service](/components/self-service/blueprint-render-service): previews what a blueprint's chart creates, for the portal
