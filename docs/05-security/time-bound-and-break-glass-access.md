---
title: Time-bound and break-glass access
description: Why administrators shouldn't hold strong rights all the time, and how Krateo grants them for a limited time after a second administrator agrees.
sidebar_position: 3
type: explanation
capability: '4.2'
---

Some problems can only be solved with very strong rights. But whoever holds such rights every day can break a lot with one mistake, and so can anybody who gets hold of their account. Break-glass access gives these rights only when they're needed, and takes them away again.

This feature is off by default. It has to be set up before anybody can use it, so prepare it before you need it.

## How it works

```mermaid
flowchart LR
  A[Request with a reason] --> B{Second administrator}
  B -->|approves| C[Access for a limited time]
  B -->|denies| D[No access]
  C -->|time is up, or revoked| E[Access ends]
```

1. **An administrator asks for access.** They choose one of the roles that you have prepared, say how long they need it, at most 4 hours, and give a reason.
2. **A second administrator decides,** and confirms it with their second factor. Nobody can approve their own request.
3. **The access begins** after the approval, and only with the role that was asked for.
4. **The access ends** when the time is up. Any member of the administrator group can end it earlier, including the person who asked for it.

This only helps if the same people don't also hold these strong rights permanently, so remove them from everyday accounts.

## What you decide

- **Which roles can be requested.** Offer the weakest role that solves the problem. For many incidents, being able to look is enough. Offer roles that can read Secrets or change permissions only if nothing weaker solves the problem.
- **Who is in the administrator group.** Its members can both ask and approve, so you need at least two people who can be reached, also at night and during holidays.
- **What counts as an emergency.** Agree on it beforehand, and talk about each use afterwards. If people often need the same access, they're probably missing an ordinary role.

## What it doesn't replace

Break-glass access depends on the platform: sign-in and the cluster have to work. For the case that they don't, keep a separate way into your cluster, as your infrastructure provider offers it, and store its credentials safely.

## Components

- [break-glass](/components/tenancy/selfservice-blueprint)
- [authn](/components/security/authn)

## Next steps

- [Security model](./security-model.md)
- [Governance, policy and access reviews](./governance-policy-and-access-reviews.md)
