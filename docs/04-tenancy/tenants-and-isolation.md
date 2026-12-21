---
title: Tenants and isolation
description: Each customer is onboarded as a tenant with its own namespace, quota and view of the portal.
sidebar_position: 2
type: explanation
status: draft
capability: '3.1'
audience: [eval, plat, sre, sec, fin]
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Each customer is onboarded as a tenant with its own namespace, quota and view of the portal. Trial tenants expire on schedule, and platform notices are shown to users in the portal.

## Components

- [tenant-onboarding](/components/tenancy/selfservice-blueprint)
- [tenant-access](/components/tenancy/selfservice-blueprint)
- [tenant-capacity](/components/tenancy/selfservice-blueprint)
- [tenant-placement](/components/tenancy/selfservice-blueprint)
- [user-layouts](/components/tenancy/selfservice-blueprint): charts in krateo-selfservice-blueprint
- [trial-reaper](/components/tenancy/selfservice-blueprint): trial tenants expire on schedule
- announcements: platform notices in the portal
- [frontend](/components/self-service/frontend)
- [snowplow](/components/self-service/snowplow)
