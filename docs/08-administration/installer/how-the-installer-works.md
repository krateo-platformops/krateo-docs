---
title: How the installer works
description: One Helm chart installs all of Krateo. It describes the whole platform in one Installer resource, and Krateo installs itself from it, one component after another.
sidebar_position: 1
type: explanation
capability: '7.1'
---

Krateo is made of many components: the portal, sign-in, the portal's backend, the observability stack, controllers, and more. You don't install them one by one. You install one Helm chart, the **installer**, and it installs the rest.

The installer uses Krateo's own model to do that. Krateo turns Helm charts into services, as the [Quickstart](../../01-get-started/quickstart.md) shows with a game. The installer treats each of Krateo's components the same way: as a blueprint, with one composition that installs it. Krateo installs itself.

## One resource describes the whole platform

The installer keeps the description of the platform in one Kubernetes resource of kind `Installer`, named `installer`, in the `krateo-system` namespace. Its `spec` holds:

| Field | What it says |
|---|---|
| `components` | Every component, with its chart, its version, the feature that turns it on, and the components it needs first. These versions are the **pins**. Each installer version ships its own set. |
| `features` | Which optional parts of Krateo are on. See [Choose what to install](./choose-what-to-install.md). |
| `componentValues` | Your values for each component, keyed by component name. See [Change a value](./change-a-value.md). |
| `exposure` | How browsers reach the portal. See [Install for production](../../01-get-started/install-for-production.md). |
| Other settings | Registry credentials, namespaces and more. See [Installer settings](./installer-settings.md). |

See it on your cluster:

```sh
kubectl get installer installer -n krateo-system -o yaml
```

The `Installer` resource is the source of truth. When it changes, Krateo changes the platform to match. When something else changes a component, Krateo puts it back the way the `Installer` resource says.

## What happens when you install

```mermaid
flowchart TD
  helm["helm install installer"] --> engine["core-provider<br/>(the engine)"]
  helm --> cd["CompositionDefinition installer"]
  helm --> cr["Installer resource"]
  engine --> render["Installs the installer chart again,<br/>from the Installer resource"]
  render --> cds["One CompositionDefinition<br/>per component"]
  render --> comps["One composition per component,<br/>in dependency order"]
  comps --> releases["One Helm release<br/>per component"]
```

1. **`helm install` brings up the engine.** The chart installs core-provider, the controller that turns charts into services. This is what `bootstrap.coreProvider.enabled: true` in your values does. Only this first install needs it.
2. **The chart registers itself.** It creates a CompositionDefinition named `installer` that points at the installer chart, and the `Installer` resource, with your values as its `spec`.
3. **Krateo installs the chart again, from the `Installer` resource.** core-provider treats the `Installer` resource as a composition, like any other. It installs the installer chart a second time, as the Helm release `installer-platform`, with the `Installer` resource's `spec` as the values.
4. **That release installs the components.** For each component whose feature is on, it creates a CompositionDefinition, and then the component's composition. A composition is created only after the components it depends on are `Ready`. Each composition becomes a Helm release named after the component, such as `snowplow` or `frontend`.

So you see two Helm releases for the installer:

```sh
helm list -n krateo-system --filter '^installer'
```

- **`installer`** is your `helm install`. It holds core-provider, and it's the release you upgrade.
- **`installer-platform`** is the one Krateo manages from the `Installer` resource. You never change it directly.

## The installer keeps reconciling

The installer doesn't install the components once and stop. Like every composition, the `Installer` resource is checked again every minute or so. Each time, Krateo installs whatever is now possible: a component whose dependencies have just become `Ready`, or a load balancer address that has just been assigned. That is why the platform comes up in waves, and why the first install takes about 10 minutes.

The same loop applies your changes. When you change the `Installer` resource, the next pass brings the components in line with it.

It also undoes changes made elsewhere. Each component's composition is written by the installer, so if you edit a component's composition, or its Helm release, the installer puts it back on its next pass. To change a component, change the `Installer` resource, as [Change a value](./change-a-value.md) shows.

## Withheld components

Some components need something that the installer doesn't install itself, such as an API that another product provides. If a component's feature is on but what it needs isn't there, the installer doesn't create its composition. Nothing fails, and nothing reports an error on the component: it simply isn't there.

The installer lists these components, with the reason for each, in the `krateo-withheld-report` ConfigMap:

```sh
kubectl get configmap krateo-withheld-report -n krateo-system -o jsonpath='{.data.summary}{"\n"}{.data.withheld\.yaml}{"\n"}'
```

On a complete install, it prints something like:

```text
declared=43 emitted=43 withheld=0 ignored-pin-owned-overrides=0
{}
```

When a component is withheld, read the reason, install what it needs, and the installer creates the component at its next pass.

## Ready

The `Installer` resource reports `Ready` within a few minutes, while it is still creating components. To know that the whole platform is up, wait for the components too:

```sh
kubectl wait installers --all -n krateo-system --for=condition=Ready --timeout=15m
kubectl wait compositiondefinitions --all -n krateo-system --for=condition=Ready --timeout=20m
```

## Components

- [installer](/components/administration/installer)
- [core-provider](/components/build/core-provider)
