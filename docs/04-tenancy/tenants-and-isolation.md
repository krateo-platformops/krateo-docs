---
title: Tenants and isolation
description: What a tenant gets, what separates tenants from each other, and what you must add yourself.
sidebar_position: 2
type: explanation
capability: '3.1'
---

A tenant is a person or a customer with a space of their own on a shared platform. In Krateo this space is a namespace, with a quota and with rights that end at its border.

## How a tenant comes into being

Nobody creates the namespace by hand. Krateo does it when somebody from the group `tenants` signs in:

```mermaid
flowchart LR
  P[Person in the group tenants] -->|signs in| A[Krateo]
  A --> N[Namespace tenant-name]
  N --> R[Role for this person only]
  N --> Q[Quota]
```

People in other groups, such as administrators, don't get a namespace this way.

## What separates tenants

| Border | What it does | Who provides it |
| --- | --- | --- |
| Rights | A tenant reads and orders only in their own namespace. The role is bound to the person, not to the group. | Krateo |
| Choice of services | A tenant can order only the kinds that you allow. | Krateo, from your list |
| Quota | Pods, CPU, memory and volumes are limited per tenant. | Krateo, from your values |
| Portal | Everybody sees only what they can read. The form offers a tenant only their own namespace. | Krateo |
| Network | Pods of different tenants can't reach each other. | **You**, with a network policy |

Tenants can't read Secrets, not even in their own namespace. They can't create pods, change their quota or give rights to others.

## What a shared cluster doesn't separate

All tenants use the same Kubernetes API, the same nodes and the same kernel. If that isn't enough, for example because tenants run software that you don't trust, give them a cluster of their own. The [tenancy model](./tenancy-model.md) compares the choices.

## Your part: the blueprints

The border is only as good as the blueprints that you let tenants order. Krateo creates a composition's resources with the rights of its own controller, not with the tenant's. So a blueprint can create resources outside the tenant's namespace if it's written that way. Check this before you allow it.

## Next steps

- [Onboard a tenant](./onboard-a-tenant.md) sets all of this up.
- [Add people and groups](../05-security/add-people-and-groups.md) shares one namespace with a whole team instead.
