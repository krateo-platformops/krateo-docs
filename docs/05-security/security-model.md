---
title: Security model
description: Who decides what in Krateo, whose rights each part uses, and what stays your responsibility.
sidebar_position: 1.2
type: explanation
---

Krateo doesn't have a rights system of its own. It uses Kubernetes' roles, in the portal as well as with `kubectl`. So you manage rights in one place, with roles and role bindings.

```mermaid
flowchart LR
  P[Person] --> F[Portal]
  P --> C[kubectl]
  F -->|changes: as this person| K[Kubernetes API]
  F -->|reading: from the portal's copy, checked against this person's roles| M[Copy in memory]
  F -.->|shared technical login| O[Logs, metrics, costs]
  C -->|as this person| K
  B[Blueprint controller] -->|as itself| K
```

## People

At sign-in, Krateo finds out who somebody is and which groups they belong to. It then requests a short-lived certificate for them from Kubernetes. From then on, Kubernetes knows the person by name and by group.

The portal uses the same roles, in three ways:

- **Changes** go to Kubernetes as the person who is signed in. Kubernetes decides whether they're allowed.
- **What a person sees of Kubernetes** comes from a copy that the portal keeps in memory. Each person gets only what their roles and the page's own check allow.
- **Data from other systems,** such as logs, metrics or costs, is read with a shared technical login. Kubernetes has no roles for it. So share such a page only with groups that may see everything it shows.

This has two consequences:

- **Hiding a page isn't protection, and showing one isn't permission.** For Kubernetes objects, only the roles count.
- **A right given for the portal is an ordinary Kubernetes right.** It also applies with `kubectl` if the person has access to the cluster, and the other way round.

[Identity, single sign-on and roles](./identity-single-sign-on-and-roles.md) explains where groups come from.

## Controllers

When somebody orders a service, they need only the right to create the order. The blueprint's controller creates everything behind it, with rights of its own. Krateo works out most of these rights from the blueprint's chart, so nobody has to write them by hand.

That's what makes self-service possible: a developer can order a database without the right to create its volumes, Secrets and network rules. It also means that a blueprint can do more than the person who orders it. So treat these two rights with care:

| Right | Why it's a strong right | Give it to |
| --- | --- | --- |
| Create or change a `CompositionDefinition` | It decides which chart a controller installs. | Your platform team |
| Create a composition | It orders whatever the blueprint creates. | The groups that you share the blueprint with |

Check a blueprint before you share it: what does it create, and in which namespace?

## Secrets

Passwords and keys belong in Kubernetes Secrets. Blueprints and providers should refer to a Secret by its name, so that the value doesn't appear in an order. Check this before you share a blueprint.

- Give people the built-in role `view` instead of `edit` or `admin` if they only need to look. In plain Kubernetes it doesn't include Secrets. Some clusters extend the built-in roles, so check this on yours.
- Keep the right to read Secrets in `krateo-system` with your administrators. This namespace holds the platform's own credentials and those of the people who are signed in.
- [Give a provider its credentials](../03-clouds/give-a-provider-its-credentials.md) shows how to store the credentials of a cloud or service.

## Policies

Roles say who may do something. Policies say what a request must look like, whoever sends it. Kubernetes checks both before it accepts a change. Krateo installs Kyverno, so you can write your own policies, for example to demand a label on every order.

## Your responsibility

Krateo relies on the cluster that it runs on. These parts are yours or your infrastructure provider's:

- **The cluster's own administrators.** Whoever has full rights on the cluster has full rights on Krateo.
- **Secrets at rest.** Ask your provider whether the cluster encrypts Secrets in its database.
- **The network.** Kubernetes lets all pods reach each other unless a network policy says otherwise.
- **Updates** of the cluster and of the nodes.

[What Krateo needs from your infrastructure](../01-get-started/what-krateo-needs-from-your-infrastructure.md) lists what the provider must deliver.

## Next steps

- [Add people and groups](./add-people-and-groups.md) gives a group its first rights.
- [From sign-in to kubeconfig](./from-sign-in-to-kubeconfig.md) shows how to use `kubectl` with your own rights.
