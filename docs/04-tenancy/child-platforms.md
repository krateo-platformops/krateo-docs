---
title: Child platforms
description: A tenant can get a dedicated child platform for stronger separation.
sidebar_position: 3
type: explanation
status: draft
capability: '3.2'
audience: [eval, plat, sre, sec, fin]
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

A tenant can get a dedicated child platform for stronger separation. Child platforms follow the parent's installer release.

## Components

- [child-platform-profile](/components/tenancy/selfservice-blueprint) (with [child-platform-profile-crd](/components/tenancy/selfservice-blueprint)) and [selfservice-status](/components/tenancy/selfservice-blueprint) on the parent
- [installer](/components/administration/installer)
- vcluster: upstream

Deployed inside each child platform, not pinned on the parent:

- child-platform-status
- child-parent-sso
- child-sso-federation

Portal pages:

- [clusters-page](/components/self-service/portal)
