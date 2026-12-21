---
title: Configuring the portal
description: The portal, its pages and its REST actions are configured with custom resources, not code..
sidebar_position: 3
type: explanation
status: draft
capability: '7.2'
audience: [eval, plat, sre, sec, fin]
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

The portal, its pages and its REST actions are configured with custom resources, not code.

## Components

- [frontend](/components/self-service/frontend): with frontend-crds
- [snowplow](/components/self-service/snowplow): with snowplow-crds
- [core-provider](/components/self-service/core-provider)
- [portal](/components/self-service/portal)

Portal pages:

- [dashboard-page](/components/self-service/portal)
- [search-page](/components/self-service/portal)
- [settings-page](/components/self-service/portal)
- [public-pages](/components/self-service/portal): the signed-out landing and request pages
