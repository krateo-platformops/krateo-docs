---
title: Installing and upgrading Krateo
description: One Helm chart installs the whole platform and keeps it as you described it. What it does on the first install, on every change and on an upgrade.
sidebar_position: 2
type: explanation
capability: '7.1'
---

Krateo consists of more than 40 components, and each has its own version. You don't install them one by one. You install one Helm chart, the installer. It knows which versions were tested together, and it installs them in the right order.

## One chart, one file, one resource

Three things describe your platform:

- **The installer chart.** Each version of it pins the version of every component. Upgrading Krateo means moving to a newer version of this one chart.
- **Your values file.** It holds only what differs from the defaults: how browsers reach the portal, which optional features are on, and settings of single components. Keep it in version control.
- **The Installer resource.** The chart writes your values into a Kubernetes resource of the kind `Installer`. Krateo works from this resource. It's the live description of your platform.

```mermaid
flowchart LR
  file["Your values file"] --> helm["helm install<br/>helm upgrade"]
  chart["Installer chart<br/>(pinned versions)"] --> helm
  helm --> inst["Installer resource"]
  inst --> defs["One CompositionDefinition<br/>per component"]
  inst --> comps["One composition<br/>per component"]
  comps --> run["Running components"]
```

## What happens on the first install

1. Helm installs core-provider, the engine that turns Helm charts into Kubernetes resources.
2. A job registers the installer chart with core-provider, in the same way as you register a blueprint, and creates the `Installer` resource from your values.
3. The controller of the `Installer` resource registers every component and starts the ones that need nothing else.
4. As soon as a component is ready, the ones that depend on it follow: first sign-in, then the content service, then the portal and its pages. This is why components appear in waves.

An installation therefore takes several minutes after `helm install` has returned. [Install for production](../01-get-started/install-for-production.md#watch-it-converge) shows how to wait for the end of it.

## What happens afterwards

The controller keeps comparing the platform with the `Installer` resource. This has two consequences:

- **Krateo repairs itself.** If somebody deletes a component or changes it by hand, the controller puts it back.
- **You change the platform in one place.** A change to a component's own resource is undone at the next comparison. A change to your values file, applied with `helm upgrade`, stays. See [Change a component's values safely](./change-a-component-s-values-safely.md).

## What an upgrade does

An upgrade is a `helm upgrade` to a newer version of the installer chart. It replaces the pinned versions with the newer ones, adds the settings of your values file, and leaves everything else in the `Installer` resource as it is. Then the same process as on the first install brings each component to its new version, in the order of their dependencies.

Going back works in the same way, with an older version number. `helm rollback` doesn't: it changes what Helm shows, but not the platform. See [Upgrade Krateo](./upgrade-krateo.md).

## Next steps

- [The Installer resource](./the-installer-resource.md): what it contains and how to read its state
- [Choose what to install](./choose-what-to-install.md): the optional features
- [Change a component's values safely](./change-a-component-s-values-safely.md)
- [Upgrade Krateo](./upgrade-krateo.md)

## Components

- [installer](/components/administration/installer)
- [core-provider](/components/self-service/core-provider)
