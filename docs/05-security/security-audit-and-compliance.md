---
title: Security, audit and compliance
description: Audit records come from the platform services and can be queried and exported.
sidebar_position: 5
type: explanation
status: draft
capability: '4.4'
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Audit records come from the platform services and can be queried and exported. With the audit seal switched on, the platform keeps a second copy of the audit records and seals it at short intervals. If a sealed record in that copy is changed or deleted later, the check shows it. The Audit page reads the original records, not the sealed copy. The seal doesn't protect against someone who has full control of the database. Secrets come from an external secret manager.

## Components

- [krateo-audit-worm](/components/operations/observability)
- [audit-page](/components/self-service/portal)
- [external-secrets](https://external-secrets.io/): upstream
