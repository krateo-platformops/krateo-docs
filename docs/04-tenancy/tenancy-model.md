---
title: Tenancy model
description: Choose between a shared namespace, a namespace per tenant, a cluster per tenant and a platform per tenant.
sidebar_position: 1.5
type: explanation
---

There are four ways to share Krateo between teams or customers. They differ in how strongly they separate, and in what they cost to run.

| Model | Suits | Separation | Effort |
| --- | --- | --- | --- |
| [Shared namespace](../05-security/add-people-and-groups.md) | One team that works together | Rights per group | Lowest |
| [Namespace per tenant](./onboard-a-tenant.md) | Many people or customers with small needs | Rights, quota and, with your rule, network | Low |
| [Cluster per tenant](./run-compositions-on-another-cluster.md) | Customers with their own cluster, or software you don't trust | Everything a separate cluster separates. The orders stay in one portal. | One cluster per tenant |
| [Platform per tenant](./child-platforms.md) | Customers who run a portal of their own | A separate Krateo for each | Highest |

## How to choose

Start with the first model that separates enough:

1. **Do the people trust each other?** Then a shared namespace is enough.
2. **Do they only order services that you have checked?** Then give each tenant a namespace.
3. **Do they run software of their own, or do rules demand separate machines?** Then give each tenant a cluster.
4. **Do they need their own administrators, blueprints or sign-in?** Then give them a platform.

You can combine the models on one platform. For example, your own teams share namespaces while each customer gets a cluster.

## Next steps

- [Onboard a tenant](./onboard-a-tenant.md)
- [Hub and spoke clusters](./hub-and-spoke-clusters.md)
