---
title: Identity, single sign-on and roles
description: Sign-in goes through one identity provider, with single sign-on across the portal and the services a tenant uses.
sidebar_position: 2
type: explanation
capability: '4.1'
---

Sign-in goes through one identity provider, with single sign-on across the portal and the services a tenant uses. Access follows groups and roles, and sensitive actions can require a stronger sign-in. When an administrator marks a person as having left, the platform disables their account, so they can no longer sign in.

```mermaid
flowchart LR
  a[Local account] --> authn
  b[Your identity provider] --> authn
  c[Krateo's own Keycloak] --> authn
  authn[authn] --> id[Name and groups]
  id --> rb[Kubernetes role bindings]
  rb --> r[What this person sees and may do]
```

## Where people come from

| Source | Suits | Guide |
|---|---|---|
| Local accounts | A trial, a small team, or the administrator's account for emergencies | [Add people and groups](./add-people-and-groups.md) |
| Your identity provider | Organizations that already manage their people somewhere | [Sign in with your identity provider](./sign-in-with-your-identity-provider.md) |
| Krateo's own Keycloak | Organizations without an identity provider | [Run Krateo's own Keycloak](./identity-on-krateo-end-to-end.md) |

You can use several at the same time. The sign-in page then shows a button for each provider. Every user name belongs to one account only.

## How groups become roles

Whatever the source, a sign-in gives Krateo a name and a list of groups. Krateo has no roles of its own. You give a group its rights with Kubernetes roles and role bindings, for one namespace or for the whole cluster.

Two groups have a meaning from the start:

- **`admins`** has full rights on the platform and sees every page.
- **`devs`** is on the reader list of the everyday pages, such as dashboard, compositions and blueprints. It has no rights on services until you give it some, and you open the portal for it with one setting.

Every other name is free to use. A person can be in several groups, and their rights add up.

The portal follows the same rights. Somebody who may not read a page doesn't find it in the menu, and a request that Kubernetes refuses is refused in the portal too.

## Which page for which question

- What happens between the password and the first page? [From sign-in to kubeconfig](./from-sign-in-to-kubeconfig.md)
- How does somebody get higher rights for a short time? [Time-bound and break-glass access](./time-bound-and-break-glass-access.md)
- Who checks the rights again later? [Governance, policy and access reviews](./governance-policy-and-access-reviews.md)

## Components

- [authn](/components/security/authn): with authn-crds
- [identity-lifecycle](/components/security/identity-lifecycle): with identity-lifecycle-crds
- [frontend](/components/self-service/frontend)
- [keycloak-operator](https://www.keycloak.org/documentation)
- [keycloak](https://www.keycloak.org/documentation)
- [krateo-keycloak-realm](/components/security/keycloak-realm)
- [keycloak-config-kog](/components/security/keycloak-provider)
- [keycloak-provider-kog](/components/security/keycloak-provider)

Portal pages:

- [access-requests-page](/components/self-service/portal): people request access, admins approve
