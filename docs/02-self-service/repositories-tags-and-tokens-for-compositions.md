---
title: Repositories, tags and tokens for compositions
description: Repositories, custom properties and access tokens for a composition are created and rotated automatically.
sidebar_position: 3
type: explanation
status: draft
capability: '1.2'
audience: [eval, plat, sre, sec, fin]
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Repositories, custom properties and access tokens for a composition are created and rotated automatically. Composition tags are written to GitHub repositories as custom properties.

## Components

- [git-provider](/components/clouds/git-provider): the provider behind git-provider-token
- [git-provider-token](/components/tenancy/selfservice-blueprint)
- [github-provider-kog](/components/clouds/github-provider) with [github-provider-kog-config](/components/clouds/github-provider)
- github-property-definitions: opt-in, shipped in krateo-selfservice-blueprint 0.2.163: defines the organization's custom properties once, on the parent
- app-with-repo-blueprint

Opt-in: writing tags to GitHub is off by default (self-service blueprint 0.2.163).
