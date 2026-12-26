---
title: Choose what to install
description: Switch Krateo's optional features on or off, at installation or later, and check that everything they need is there.
sidebar_position: 7
type: how-to
---

By default, Krateo installs the portal, sign-in, the blueprint engine, the generator for providers and the observability stack. Everything else is an optional feature.

## Optional features

Each feature is a switch in the values file. Some do nothing until you configure them, and some need another feature or something from your infrastructure.

| Feature | What it adds | What it needs |
|---|---|---|
| `ingress` | A gateway with HTTPS and automatic certificates | A public hostname and an account e-mail for the certificate authority |
| `externalDns` | DNS records that follow the platform's address | A supported DNS service and a credential for the zone |
| `keycloak` | Keycloak for sign-in, with its database | A hostname for it and HTTPS |
| `identityLifecycle` | Accounts of people who join, change role or leave | An identity provider to manage |
| `accessReview` | Regular reviews of who holds which role | |
| `breakGlass` | Emergency access for a limited time, approved by a second person | The roles that may be requested |
| `announcements` | Notices to all users or to one tenant, with a page for administrators | |
| `serviceDesk` | A ticket queue and a page to raise a ticket | The groups that may use it |
| `showback` | Usage and cost for each tenant | A price list |
| `tenantOnboarding` | A namespace, a role and a quota for each new tenant | The tenant groups |
| `cloudnativePg` | The operator for PostgreSQL databases | |
| `cnpgBackups` | Backups of these databases to object storage | `cloudnativePg` or `keycloak`, and cert-manager |
| `backupCopy` | A second copy of the backups in another location | Two buckets and their credentials |
| `restoreCheck` | A weekly test that restores a backup | `cnpgBackups` and a backup copy |
| `auditWorm` | The audit seal: a second, sealed copy of the audit records | |
| `otelExport` | Sends logs, metrics and traces to your own monitoring | An address that receives OTLP |

These are the most used ones. The [installer's configuration reference](https://github.com/krateo-platformops/installer/blob/main/docs/configuration.md) lists every feature, and `kubectl explain installers.spec.features` describes them on your cluster.

## Switch a feature on

1. Add the feature to your values file, in two places: its value under `features`, and its name under `valuesOwnedFeatures`. The second one tells the installer to apply it on upgrades too. This example switches on announcements:

   ```yaml
   features:
     announcements: true
   valuesOwnedFeatures:
     - announcements
   ```

   If the name is missing from `valuesOwnedFeatures`, Helm stops with an error that names the feature. Otherwise the change would be ignored without a word.

2. Apply the file with the version you already run:

   ```sh
   VERSION=$(helm list -n krateo-system -f '^installer$' -o json | sed -E 's/.*"chart":"installer-([^"]+)".*/\1/')
   helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
     --version $VERSION --namespace krateo-system --timeout 30m \
     -f krateo-values.yaml
   ```

3. Wait until the new component is ready. Within a few minutes it appears in the list as `True`:

   ```sh
   kubectl get compositions -n krateo-system \
     -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,REASON:.status.conditions[?(@.type=="Ready")].reason'
   ```

To set the feature's own options, add them under `componentValues`. See [Change a component's values safely](./change-a-component-s-values-safely.md).

## Check that nothing is missing

If a component needs something that isn't there, the installer doesn't create it, and shows no error. It lists it in a report instead:

```sh
kubectl get configmap krateo-withheld-report -n krateo-system -o jsonpath='{.data.withheld\.yaml}'
```

`{}` means that every component you asked for has been created. Otherwise the report names the component and says what it's waiting for. Switch on or install what's missing, and the installer creates the component by itself.

## Switch a feature off

Set its value to `false`, leave its name in `valuesOwnedFeatures`, and apply the file again. The installer removes the feature's components, starting with those that nothing else depends on.

Removing a component usually also removes what it installed, including its data. Before you switch off a feature that stores data, such as `keycloak` or `showback`, make sure that you have a backup or no longer need the data.
