---
title: Security, audit and compliance
description: Audit records come from the platform services and are kept in a write-once store that can be queried and exported.
sidebar_position: 5
type: explanation
status: draft
capability: '4.4'
audience: [eval, plat, sre, sec, fin]
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Audit records come from the platform services and are kept in a write-once store that can be queried and exported. Secrets come from an external secret manager.

## Components

- [krateo-audit-worm](/components/operations/observability)
- [audit-page](/components/self-service/portal)
- [external-secrets](https://external-secrets.io/): upstream
