---
title: Backup and disaster recovery
description: Database backups can be copied to a second location that refuses overwrites and deletes.
sidebar_position: 4
type: explanation
status: draft
capability: '5.3'
audience: [eval, plat, sre, sec, fin]
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Database backups can be copied to a second location that refuses overwrites and deletes. A weekly check restores the identity database backup into a throwaway cluster to prove it works.

## Components

- [backup-copy](/components/tenancy/selfservice-blueprint): the write-once copier
- [cloudnative-pg](https://cloudnative-pg.io/documentation/)
- [plugin-barman-cloud](https://cloudnative-pg.io/documentation/): upstream

restore-check is a separate chart in [krateo-selfservice-blueprint](/components/tenancy/selfservice-blueprint), not part of [backup-copy](/components/tenancy/selfservice-blueprint) and not pinned on the [installer](/components/administration/installer).
