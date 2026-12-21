---
title: Governance, policy and access reviews
description: Platform owners decide what may be created and by whom, and Kubernetes admission policies enforce it.
sidebar_position: 4
type: explanation
status: draft
capability: '4.3'
audience: [eval, plat, sre, sec, fin]
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Platform owners decide what may be created and by whom, and Kubernetes admission policies enforce it. Periodic access reviews let owners confirm or remove existing rights.

## Components

- [access-review](/components/security/access-review): with access-review-crds
- [tenant-admission](/components/tenancy/selfservice-blueprint)
- [tenant-capacity](/components/tenancy/selfservice-blueprint)
- [tenant-placement](/components/tenancy/selfservice-blueprint)
- [blueprint-contract](/components/tenancy/selfservice-blueprint)
- [kyverno](https://kyverno.io/docs/): upstream

Portal pages:

- [reviews-page](/components/self-service/portal)
