---
title: Repositories and tags for compositions
description: A composition can have a Git repository of its own.
sidebar_position: 3
type: explanation
status: draft
capability: '1.2'
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

A composition can have a Git repository of its own. Its tags can be written to GitHub as custom properties. This is off by default.

## Components

- [git-provider](/components/clouds/git-provider): the provider behind git-provider-token
- [git-provider-token](/components/tenancy/selfservice-blueprint)
- [github-provider-kog](/components/clouds/github-provider) with [github-provider-kog-config](/components/clouds/github-provider)
- github-property-definitions: opt-in, shipped in krateo-selfservice-blueprint 0.2.163: defines the organization's custom properties once, on the parent
- app-with-repo-blueprint
