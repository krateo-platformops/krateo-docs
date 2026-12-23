---
title: Identity, single sign-on and roles
description: Sign-in goes through one identity provider, with single sign-on across the portal and the services a tenant uses.
sidebar_position: 2
type: explanation
status: draft
capability: '4.1'
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Sign-in goes through one identity provider, with single sign-on across the portal and the services a tenant uses. Access follows groups and roles, and sensitive actions can require a stronger sign-in. When an administrator marks a person as having left, the platform disables their account, so they can no longer sign in.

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
