---
title: Governance, policy and access reviews
description: Who decides what may be created, which checks a request passes, and how you find rights that nobody needs any more.
sidebar_position: 4
type: explanation
capability: '4.3'
---

Self-service works only if teams can order without asking, and the platform team still decides what can be ordered. In Krateo, you set these limits once, and Kubernetes checks every request against them.

## What a request has to pass

```mermaid
flowchart LR
  O[Order from the portal or kubectl] --> R{Role}
  R -->|allowed| S{Schema}
  S -->|valid| P{Policies}
  P -->|accepted| C[Composition]
```

| Limit | The question it answers | Who sets it |
|---|---|---|
| Role | May this person order this blueprint in this namespace? | Platform team, with role bindings |
| Schema | Are the values allowed, such as a size from a fixed list? | Author of the blueprint, in `values.schema.json` |
| Policy | Does the request follow the rules that apply to everybody, such as a required label? | Platform team, with Kyverno or Kubernetes' own admission policies |

It makes no difference whether the order comes from the portal, from `kubectl` or from a Git tool. All of them go through the Kubernetes API.

A quota works later. It doesn't stop the order, but the pods behind it once the namespace has used up its share. See [Onboard a tenant](../04-tenancy/onboard-a-tenant.md).

## Where to put a rule

- **It's about one service:** put it into the blueprint's schema. The portal's form then offers only what's allowed, so people don't run into an error.
- **It's about one group of people:** use roles. Share a blueprint only with the groups that need it.
- **It applies to everything:** write a policy. Give it a message that says what to do, because that's what people see when their order is refused.

Policies check requests to Kubernetes. They don't notice what somebody changes directly at a cloud provider.

## Why reviews are needed

Roles and policies decide about new requests. They don't tell you whether a right that was given a year ago is still needed. In an access review, reviewers go through the existing role bindings and decide for each grant whether it stays.

A review looks at the role bindings in the cluster. These things you check elsewhere:

- **Who is in a group.** The review shows a group as one line.
- **Rights outside the cluster,** for example at a cloud provider or in a Git service.

Some revocations need a person to finish them, and until then the access remains. [Run an access review](./run-an-access-review.md) shows how to find them and what to do.

## Components

- [access-review](/components/security/access-review)
- [Kyverno](https://kyverno.io/docs/): upstream

## Next steps

- [Run an access review](./run-an-access-review.md)
- [Security model](./security-model.md)
