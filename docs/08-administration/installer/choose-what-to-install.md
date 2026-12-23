---
title: Choose what to install
description: Turn optional parts of Krateo on and off with feature flags, at install time or on a running platform.
sidebar_position: 4
type: how-to
---

Krateo's components are grouped by **feature flags**, under `features` in the installer's values. Each component belongs to one flag. When a flag is on, the installer installs its components. When it's off, it doesn't.

## What a default install includes

Two flags are on by default:

| Flag | What it installs |
|---|---|
| `portal` | The portal and everything it needs: sign-in (`authn`), the portal's backend (`snowplow`), the portal pages, the Marketplace catalog, the Git and GitHub providers, the observability stack (ClickHouse and the OpenTelemetry collectors), the event stream that updates pages live, and alerts and incidents. |
| `oasgenProvider` | oasgen-provider, which generates a controller for any REST API from its OpenAPI document. |

core-provider, the engine that installs everything else, is always there: `helm install` brings it up.

## Optional features

Everything else is off until you turn it on. Some of the flags:

| Flag | What it installs | What else it needs |
|---|---|---|
| `ingress` | An edge for the cluster: the Gateway API CRDs, a Gateway controller, cert-manager and certificate issuers. | Values for each of those components, under `componentValues`. Leave it off if your cluster already has an ingress or a Gateway. |
| `externalDns` | external-dns, which creates DNS records for the portal. | The top-level `externalDns` settings: a DNS provider, its credentials, and the zones it may manage. |
| `keycloak` | Keycloak, with its operator, its database and the Krateo realm, for single sign-on. | |
| `serviceDesk` | The service desk page and the Zendesk provider, so that users raise tickets from the portal. | A Zendesk account. |
| `openstack` | The roles and the admission policy for offering OpenStack resources. | An OpenStack cloud. |
| `configConnector` | Google Config Connector, to create Google Cloud resources from compositions. | A Google Cloud service account. |
| `breakGlass` | Time-bound privileged access that a second person approves. | `componentValues.break-glass.scopes`: what the access grants. |
| `accessReview` | Access review campaigns, in which reviewers confirm or revoke who has access to what. | |
| `announcements` | Notices for all users or one tenant, shown in the portal. | |
| `showback` | Usage records rated against price lists, to show each team what it uses and costs. | |
| `otelExport` | A collector that sends Krateo's own telemetry to an external system. | `componentValues.otel-collector-export.destinations`. |
| `coreAgents` | Krateo's AI agents. The flags `specialistAgents`, `agentGateway`, `structureGraph`, `repoGraph` and `webSearch` add to them. | Access to a private chart registry, through `registryAuth`, and a language model. |

The installer chart lists every flag with its default in [`files/feature-defaults.yaml`](https://github.com/krateo-platformops/installer/blob/main/chart/files/feature-defaults.yaml), and its [`values.yaml`](https://github.com/krateo-platformops/installer/blob/main/chart/values.yaml) describes most of them. For some flags, the installer refuses to install while a setting they need is missing, and its error says which setting.

## Turn a feature on at install time

Add the flag to your values file. List it under `valuesOwnedFeatures` too:

```yaml
features:
  serviceDesk: true
valuesOwnedFeatures:
  - serviceDesk
```

Then install as usual, as in [Install for production](../../01-get-started/install-for-production.md).

`valuesOwnedFeatures` says that your values file owns this flag. Without it, the installer applies `features` only on the first install, and `helm upgrade` never changes them. That's so a flag turned on later on the running platform isn't turned off again by the next upgrade. Because an install and an upgrade would then disagree, the installer refuses a values file that sets a flag to something other than its default without listing it, and its error names the flag.

List every flag your values file sets, even one that matches the default. A later installer version may change a default, and a listed flag stays as you set it.

## Turn a feature on or off on a running platform

**With your values file**, if it owns the flag: change the flag in the file, list it under `valuesOwnedFeatures`, and run `helm upgrade` at the version you already run, as in [Change a value](./change-a-value.md#in-your-values-file).

**On the `Installer` resource**, for a flag that your values file doesn't own:

```sh
kubectl patch installer installer -n krateo-system --type merge \
  -p '{"spec":{"features":{"serviceDesk":true}}}'
```

A flag changed this way stays as it is through later upgrades. Don't do this for a flag listed in `valuesOwnedFeatures`: the next upgrade sets it back to the value in your file.

When you turn a feature **on**, new CompositionDefinitions appear in `krateo-system`, and the components come up one after another, each after those it depends on. Watch them with:

```sh
kubectl get compositiondefinitions -n krateo-system --watch
```

When you turn a feature **off**, the installer removes its components in reverse order, those that depend on others first. Removing a component uninstalls its Helm release, and **its data goes with it**: turning off `portal`, for example, removes the observability stack and the events and metrics it stored.

## If a component doesn't appear

Some components need something that the installer doesn't install, such as an API that another product provides. Their flag can be on, and still the component doesn't appear, without an error. The `krateo-withheld-report` ConfigMap lists these components and why. See [Withheld components](./how-the-installer-works.md#withheld-components).
