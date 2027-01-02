---
title: Security, audit and compliance
description: What Krateo records about sign-ins and changes, how you can search and export it, and what remains your task.
sidebar_position: 5
type: explanation
capability: '4.4'
---

When something goes wrong, or an auditor asks, you want to know who did what, and when. This page shows where to look, and what Krateo can't tell you.

## Two trails

| Trail | What it shows | Who switches it on |
|---|---|---|
| Krateo's audit trail | Sign-ins to Krateo, and changes made in the portal | On by default in new installations. You can switch off the records of portal changes in Krateo's values file |
| Kubernetes' audit log | Requests to the Kubernetes API, also those from `kubectl` and from controllers | Your infrastructure provider or cluster administrator |

You need both. Krateo's trail is easier to read, and it has a page of its own in the portal. Kubernetes' log also covers people who go around the portal. How much it records depends on the audit policy of your cluster.

[Query the audit trail](./query-the-audit-trail.md) shows how to search the records, save them as a file, and switch the records of portal changes off.

## The audit seal

With the feature `auditWorm` switched on, the platform keeps a second copy of the audit records and seals it at short intervals. If a sealed record in that copy is changed or deleted later, the check shows it.

Know its limits:

- The Audit page reads the original records, not the sealed copy.
- The seal doesn't protect against someone who has write access to the audit tables in the database.

[Choose what to install](../08-administration/choose-what-to-install.md) shows how to switch a feature on.

## Personal data

Audit records contain names of people and can contain network addresses. Treat them like other personal data:

- Decide who may read them. In the portal, people see only the records of the namespaces that you allow them to see.
- Protect files that you export, and delete them when you no longer need them.
- Check which rules on storing such data apply to you.

## Passwords and keys

Blueprints and providers refer to a Kubernetes Secret by its name, so the value itself doesn't belong in an order. You can fill these Secrets from your own secret manager, for example with External Secrets Operator. See [Give a provider its credentials](../03-clouds/give-a-provider-its-credentials.md).

## Compliance is a task for people, too

Krateo gives you roles, policies, access reviews and records. It doesn't make an organization compliant with a standard by itself. You decide which rules apply, who checks the records and how often, and what happens after an incident. [Krateo and your ISO certificate](./prepare-for-iso-certification.md) shows who supplies what.

## Components

- [krateo-audit-worm](/components/operations/observability)
- [audit-page](/components/self-service/portal)
- [external-secrets](https://external-secrets.io/): upstream

## Next steps

- [Query the audit trail](./query-the-audit-trail.md)
- [Security model](./security-model.md)
