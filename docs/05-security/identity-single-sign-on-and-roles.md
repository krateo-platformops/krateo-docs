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

Sign-in goes through one identity provider, with single sign-on across the portal and the services a tenant uses. Access follows groups and roles, and sensitive actions can require a stronger sign-in. Joiner, mover and leaver changes are applied automatically.

## Components

authn (with authn-crds), identity-lifecycle (with identity-lifecycle-crds), frontend, and the Keycloak charts keycloak-operator, keycloak, krateo-keycloak-realm, keycloak-config-kog and keycloak-provider-kog. Portal pages: access-requests-page (people request access, admins approve).
