---
title: Krateo and your ISO certificate
description: What Krateo contributes to ISO/IEC 27001, ISO 22301 and ISO/IEC 20000-1, and what the operator and the infrastructure provider have to supply.
sidebar_position: 15
type: explanation
---

Your organization has an ISO certificate, or wants one, and Krateo runs in the part that the certificate covers. This page shows what Krateo contributes, and what you and your infrastructure provider have to add.

:::note
An ISO certificate is given to an organization for its management system, never to a piece of software. Krateo isn't certified, and installing it doesn't make you compliant. Whether your measures are enough is decided by your auditor.
:::

## Three parties

| Who | What they supply |
|---|---|
| **Krateo**, the software | Functions, and the records that they leave |
| **The operator**: whoever installs and runs Krateo | The rules, the decisions, the people, and the proof that the rules are followed |
| **The infrastructure provider**: a public cloud, a hosting company or your own data center | The machines, storage, network and buildings, and its own certificates for them |

If you run your own hardware, you're both the operator and the infrastructure provider.

## ISO/IEC 27001: information security

The numbers are those of Annex A in the 2022 edition. The table lists only controls to which Krateo contributes something. Many others, such as training or physical security, don't concern the software at all.

| Topic | Krateo delivers | The operator supplies | The infrastructure provider supplies |
|---|---|---|---|
| Access control and access rights (5.15, 5.18) | Roles based on Kubernetes RBAC, and [access reviews](./run-an-access-review.md) with a report* | Who gets which role, how often you review, and a check of who is in each group | The same for its own staff |
| Identities and sign-in (5.16, 8.5) | [Sign-in with your identity provider](./sign-in-with-your-identity-provider.md), or with [its own Keycloak](./identity-on-krateo-end-to-end.md)* | The accounts, the rules for passwords and second factors, and taking rights away when somebody leaves | |
| Privileged access (8.2) | [Access for a limited time](./time-bound-and-break-glass-access.md), approved by a second administrator* | Which roles can be requested, and who may approve | Control of who can reach the machines and the control plane |
| Cloud services and suppliers (5.19 to 5.23) | A list of the [outside services](../08-administration/outside-services.md) that Krateo can send data to, each with its setting | The choice of suppliers, the contracts and the regular check | Its contract, its certificates and its list of subcontractors |
| Incidents (5.24 to 5.28) | [Alerts and incidents](../06-operations/alerts-and-incidents.md), and a [runbook](../06-operations/incident-runbook.md) to fill in | What counts as a security incident, whom to inform and by when, and the review afterwards | Notice of incidents in its part |
| Logging (8.15) | The [audit trail](./query-the-audit-trail.md) of sign-ins and of changes made in the portal, and a [sealed copy](./security-audit-and-compliance.md#the-audit-seal)* | How long to keep records, who may read them, and who looks at them | The audit log of the Kubernetes API, if it runs the control plane |
| Monitoring (8.16) | Logs, metrics, traces and alerts for the platform, and [export to your own monitoring](../08-administration/choose-what-to-install.md)* | Who reacts, and when | Monitoring of hardware, network and control plane |
| Backup (8.13) | [Backups of the sign-in database](../06-operations/backup-and-disaster-recovery.md), a second copy, and a weekly restore test* | How much data you may lose, backups of everything else, and restore exercises | Storage for the copies, in places that don't fail together |
| Redundancy (8.14) | Puts its components back when they drift | The layout of the cluster | Several zones, spare nodes, and a control plane with an agreed uptime |
| Configuration and changes (8.9, 8.32) | One values file and one version number describe the installation; blueprints have versions | Keeping the file in Git, approving changes, and a ticket for each | Notice before it changes its own services |
| Encryption (8.24) | HTTPS for the public addresses, once you have [set it up](../08-administration/networking-ingress-and-certificates.md) | The rules for keys, and the choice of encrypted storage | Encryption on disk and [between nodes](../08-administration/encrypt-traffic-between-nodes.md), and the keys for them |

\* Off by default, or needs to be set up first. [Choose what to install](../08-administration/choose-what-to-install.md) shows how.

## ISO 22301: business continuity

Continuity depends first on the infrastructure and on your plans.

| Topic | Krateo delivers | The operator supplies | The infrastructure provider supplies |
|---|---|---|---|
| Analysis and targets | Service level measurements for the platform | The effect of an outage, and how long it may last | The uptime it agrees to |
| Solutions | Installation from a file, and the backups above | The design: one site or two, and how you switch | Zones, sites and storage |
| Plans and exercises | Steps for [backup and recovery](../06-operations/backup-and-disaster-recovery.md) to start from | Your own plan, regular exercises, and a note of how long each took | Its plan for its part, and its test results |

## ISO/IEC 20000-1: service management

| Topic | Krateo delivers | The operator supplies |
|---|---|---|
| Service catalog | The [catalog](../02-self-service/index.md), with a version for each blueprint | The description and the owner of each service |
| Service levels | [SLOs](../06-operations/read-slos-and-plan-maintenance.md) for the platform | The agreements with your users, and the reports to them |
| Costs | [Costs for each tenant](../08-administration/choose-what-to-install.md), from your price list* | The price list and the budget |
| Changes and releases | Versions, and steps to [upgrade and go back](../08-administration/upgrade-krateo.md) | The calendar, the approval and the notice to your users |
| Incidents and requests | Incidents, maintenance windows, and a service desk* | The people who answer, their hours and your rules for passing on |

The infrastructure provider supplies the service levels and the costs of its part.

## Before the audit

1. **Switch the records on early.** An auditor looks at a period in the past, and a feature leaves no records for the time before you switched it on.
2. **Check how long each kind of record is kept.** Logs, traces and metrics stay for 7 days. If your auditor comes once a year, save what you need somewhere else in time.
3. **Keep your own decisions.** Krateo doesn't hold your risk assessment, contracts, training records or management reviews.
4. **Ask your infrastructure provider** for its certificates, and check that they cover the services and the region that you use.
5. **Rehearse.** Run one access review and one restore, and file the results.

## Next steps

- [Security, audit and compliance](./security-audit-and-compliance.md)
- [What Krateo needs from your infrastructure](../01-get-started/what-krateo-needs-from-your-infrastructure.md)
- [Prepare a cloud service for ACN qualification](./prepare-for-acn-qualification.md)
