---
title: Self-service and blueprints
description: Users pick a blueprint in the portal, fill in a form and get a running composition.
sidebar_position: 2
type: explanation
status: draft
capability: '1.1'
audience: [eval, plat, sre, sec, fin]
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Users pick a blueprint in the portal, fill in a form and get a running composition. Platform teams publish blueprints as Helm charts, and the platform keeps each composition in step with its chart. A blueprint passes a checked contract and a sandbox test before it is rolled out to tenants.

## Components

- [core-provider](/components/self-service/core-provider)
- [frontend](/components/self-service/frontend)
- [snowplow](/components/self-service/snowplow)
- [krateo-marketplace-catalog](/components/self-service/marketplace-catalog): the catalogue of blueprints shown in the marketplace
- [blueprint-contract](/components/tenancy/selfservice-blueprint): checks that a blueprint declares what the platform needs
- [blueprint-sandbox](/components/tenancy/selfservice-blueprint): runs a blueprint's test in a confined namespace
- [blueprint-rollout](/components/tenancy/selfservice-blueprint): moves a blueprint through rollout stages, forward only after a passing test
- [blueprint-render-service](/components/self-service/blueprint-render-service): previews a blueprint's chart with given values and shows the difference between two versions, without touching a cluster; backs the portal's preview and upgrade-impact views
- [controller-render-service](/components/clouds/oasgen-provider): previews the CRDs a set of RestDefinitions would generate, for the portal's controller builder; runs the oasgen-provider image
- app-with-repo-blueprint
- web-app-blueprint

Portal pages:

- [compositions-page](/components/self-service/portal)
- [blueprints-page](/components/self-service/portal)
- [blueprint-onboarding-page](/components/self-service/portal): publishing a new blueprint
- [marketplace-page](/components/self-service/portal)
- [builders-page](/components/self-service/portal)
- [resources-page](/components/self-service/portal)
