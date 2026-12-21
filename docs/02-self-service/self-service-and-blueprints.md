---
title: Self-service and blueprints
description: Users pick a blueprint in the portal, fill in a form and get a running composition.
sidebar_position: 2
type: explanation
status: draft
capability: '1.1'
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Users pick a blueprint in the portal, fill in a form and get a running composition. Platform teams publish blueprints as Helm charts, and the platform keeps each composition in step with its chart. A blueprint passes a checked contract and a sandbox test before it is rolled out to tenants.

## Components

core-provider, frontend, snowplow, krateo-marketplace-catalog (the catalogue of blueprints shown in the marketplace), blueprint-contract (checks that a blueprint declares what the platform needs), blueprint-sandbox (runs a blueprint's test in a confined namespace), blueprint-rollout (moves a blueprint through rollout stages, forward only after a passing test), blueprint-render-service (previews a blueprint's chart with given values and shows the difference between two versions, without touching a cluster; backs the portal's preview and upgrade-impact views), controller-render-service (previews the CRDs a set of RestDefinitions would generate, for the portal's controller builder; runs the oasgen-provider image), app-with-repo-blueprint, web-app-blueprint. Portal pages: compositions-page, blueprints-page, blueprint-onboarding-page (publishing a new blueprint), marketplace-page, builders-page, resources-page.
