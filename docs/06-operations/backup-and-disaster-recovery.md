---
title: Backup and disaster recovery
description: Database backups can be copied to a second location that refuses overwrites and deletes.
sidebar_position: 4
type: explanation
status: draft
capability: '5.3'
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Database backups can be copied to a second location that refuses overwrites and deletes. A weekly check restores the identity database backup into a throwaway cluster to prove it works.

## Components

backup-copy (the write-once copier), cloudnative-pg and plugin-barman-cloud (upstream). restore-check is a separate chart in krateo-selfservice-blueprint, not part of backup-copy and not pinned on the installer.
