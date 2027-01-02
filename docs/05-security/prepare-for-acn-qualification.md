---
title: Prepare a cloud service for ACN qualification
description: If you offer cloud services to Italian public administrations, see what Krateo contributes to an ACN qualification and what you and your infrastructure provider have to supply.
sidebar_position: 16
type: explanation
---

A private company that offers cloud services to public administrations in Italy needs a qualification from the national cybersecurity agency, ACN. Public bodies and the companies they control follow a similar process, called *adeguamento*. If you run Krateo and want to offer such a service, this page shows which part of the work the software can take over.

:::note
ACN qualifies a cloud service of a provider, not the software behind it. Krateo isn't qualified, and using it doesn't qualify your service. This page isn't legal advice: read the regulation, and ask ACN or an adviser if in doubt.
:::

The rules are in ACN's [regulation on digital infrastructure and cloud services](https://www.acn.gov.it/portale/documents/d/guest/regolamentocloud) (decree 21007/24 of 27 June 2024, in Italian), which we read on 2 January 2027. Check ACN's site for a later version.

## The four levels

The administration classifies its data, and the class sets the lowest level that your service may have.

| Level | Highest class of data | Certificates that a private provider needs |
|---|---|---|
| **QC1** | ordinary | ISO/IEC 27001 with the extensions 27017 and 27018, or CSA STAR Level 2. A self-declaration for ISO 9001 |
| **QC2** | critical | In addition, self-declarations for ISO 22301 and ISO 20000 |
| **QC3** | strategic | In addition, certificates for ISO 22301 and ISO/IEC 20000, and CSA STAR Level 2 |
| **QC4** | strategic | As QC3, with more security measures, such as encryption keys to which only the administration has access |

Each level includes the ones before it, and adds security measures too, not only certificates. The certificates must come from an accredited body and cover the whole time of the qualification. It lasts at most 36 months, and you apply for the renewal 90 days before it ends.

**Start with your infrastructure.** Your service has to run on a cloud service or an infrastructure that is qualified or adapted for the same level or a higher one (annex 4, section 2.2). If the layer below doesn't have that level, nothing in Krateo can make up for it. Look your provider up in ACN's catalog, and check that the entry covers the service and the data centers that you use.

## Who delivers what

The codes are those of annex 3, section 2, for ordinary data. QU.PR-01 is in annex 4, section 2.6. Higher levels ask for more. The table lists only measures to which Krateo contributes something, and it doesn't say that a measure is met.

| Measure | Krateo delivers | You, the operator, supply | Your infrastructure provider supplies |
|---|---|---|---|
| Data flows are known (ID.AM-03) | The list of [outside services](../08-administration/outside-services.md), each with its setting | The approved list of your own flows | The flows of its services |
| Identities and credentials (PR.AC-01) | Sign-in with an account for each person, and [access reviews](./run-an-access-review.md)* | Rules for credentials, quick changes when people move or leave, and a plan of audits | The same for its staff |
| Remote access (PR.AC-03, PR.MA-02) | One sign-in for the portal, and [access for a limited time](./time-bound-and-break-glass-access.md)* | A second factor for remote access, and logs of remote sessions on separate systems that the remote accounts can't reach | Control of access to machines and control plane |
| Least privilege (PR.AC-04) | Roles based on Kubernetes RBAC, for each [tenant](../04-tenancy/tenants-and-isolation.md) too | Who holds which role. Separate the people who manage data, keys and logs | Separate roles for its key service |
| Several factors (PR.AC-07) | Works with an identity provider that asks for a second factor | The rule that at least privileged users need it, and everybody who reaches data. A description for the administration and ACN | |
| Data at rest and its location (PR.DS-01) | Keeps its own data in the cluster | The choice of regions in the European Union, also for backups, unless you document a legal or technical reason. The same for every outside service that you switch on | The location, encrypted storage and key management |
| Data in transit (PR.DS-02): at QC1 while data moves to the cloud, from QC2 for all flows | HTTPS for the public addresses, once you have [set it up](../08-administration/networking-ingress-and-certificates.md) | Certificates, and current protocols | Encryption [between nodes](../08-administration/encrypt-traffic-between-nodes.md) |
| Changes and going back (PR.IP-03) | Versions, and steps to [upgrade and go back](../08-administration/upgrade-krateo.md) | The process, its exceptions, and who approves | Notice of its own changes |
| Backups (PR.IP-04) | [Backups of the sign-in database](../06-operations/backup-and-disaster-recovery.md), a second copy in storage with a lock time that you set, and a weekly restore test* | Backups of everything else, and regular restore exercises | Storage at a remote site, encrypted |
| Logs kept for at least 24 months (PR.PT-01) | The [audit trail](./query-the-audit-trail.md), and [export](../08-administration/choose-what-to-install.md)* to your own archive | The archive for everything that Krateo keeps for a shorter time. Logs, traces and metrics stay in Krateo for 7 days | The audit log of the Kubernetes API |
| Redundancy (PR.PT-05) | Puts its components back when they drift | The layout of the cluster | Redundant network and connectivity |
| Events and incidents (DE.AE-03, RS.CO-01) | [Alerts and incidents](../06-operations/alerts-and-incidents.md), and a [runbook](../06-operations/incident-runbook.md) to fill in | People on duty, and the notice to the administration within 1 hour after an incident or data breach is registered and classified | Notice of incidents in its part |
| Transparent costs (QU.PR-01) | [Costs for each tenant](../08-administration/choose-what-to-install.md), from your price list* | The price list and the contract | Its prices |

\* Off by default, or needs to be set up first. [Choose what to install](../08-administration/choose-what-to-install.md) shows how.

## What Krateo doesn't bring

Plan these yourself or with your infrastructure provider:

- **Protection of the network:** intrusion detection, a web application firewall, and protection against malware.
- **Encryption keys of the customer.** At QC1, the administration can ask to manage them itself. From QC2 on, it must be able to bring its own key, and at QC4 to keep it. All this depends on the storage and the key service underneath.
- **A second site** for disaster recovery, from QC2 on. At QC1, the backups are kept at a remote site.
- **Support and contracts:** service levels with penalties, insurance, support hours and language.
- **Management:** certificates, policies, risk assessments, training, penetration tests, and the list of administrations that use your service, which you send to ACN every six months.

## How to start

1. Find out which class of data your customers have. It sets the lowest level.
2. Check the level of your infrastructure provider in ACN's catalog.
3. Go through annexes 3 and 4 of the regulation, and give each measure an owner: you, your provider, or a function of Krateo.
4. Switch on the functions that you need, and test them in your installation.
5. Apply on ACN's platform. ACN has 60 days to check the application, and can take up to 60 more. The clock stops while it waits for your answers, and you have 15 days to give them.

## Next steps

- [Krateo and your ISO certificate](./prepare-for-iso-certification.md)
- [What Krateo needs from your infrastructure](../01-get-started/what-krateo-needs-from-your-infrastructure.md)
- [Security, audit and compliance](./security-audit-and-compliance.md)
