---
title: Installer values
description: The settings of the installer chart, their defaults, and which of them an upgrade changes on a running platform.
sidebar_position: 7
type: reference
---

These are the settings you put into your values file, `krateo-values.yaml`. Your cluster has the complete list for your version:

```sh
kubectl explain installers.spec
kubectl explain installers.spec.exposure
```

To see which settings you applied last, run `helm get values installer -n krateo-system`.

## Overview

| Setting | Default | What it does | Changed by `helm upgrade` |
|---|---|---|---|
| `bootstrap.coreProvider.enabled` | `false` | Must be `true` in your values file. It tells the chart to install Krateo's engine and register itself. | Keep it `true` |
| `features` | see below | Switches optional parts on or off | Only those named in `valuesOwnedFeatures` |
| `valuesOwnedFeatures` | empty | The features that your values file decides on, also on an upgrade | |
| `componentValues` | none | Settings of single components | Yes. A setting you delete from the file stays; set it to `null` to remove it. |
| `exposure` | `LoadBalancer` | How browsers reach the portal | Yes |
| `registryAuth` | off | Credentials for a private chart registry | Yes |
| `ociRepo` | `oci://ghcr.io/krateo-platformops/charts` | Where the components' charts come from | No |
| `namespaces.krateo` | `krateo-system` | The namespace of the platform | No |
| `components` | none | Changes how a single component is installed, such as its version | See [Versions of components](#versions-of-components) |

A setting that an upgrade doesn't change must be right at the installation. If you change it in the file later, nothing happens, and Helm doesn't warn you.

## `features`

On by default: `coreProvider`, `oasgenProvider` and `portal`. All others are off. [Choose what to install](../08-administration/choose-what-to-install.md) lists the most used ones and what each needs.

## `componentValues`

One entry for each component, with the settings of its chart:

```yaml
componentValues:
  frontend:
    replicaCount: 2
```

The installer knows the settings of every component. If you misspell one, Helm stops with an error, and nothing changes. See [Change a component's values safely](../08-administration/change-a-component-s-values-safely.md).

## `exposure`

| Setting | What it does |
|---|---|
| `type` | `LoadBalancer`: each address gets its own load balancer. `NodePort`: ports on the nodes, for test clusters. `Gateway`: routes for a gateway that you name. |
| `gatewayRef.name`, `gatewayRef.namespace` | The gateway to use. Needed with `Gateway`, together with `baseDomain` or `hosts`. |
| `baseDomain` | The domain from which the host names are built, for example `authn.<domain>` |
| `hosts` | Host names for single components, instead of the built ones |

[Install for production](../01-get-started/install-for-production.md) shows complete examples.

## `registryAuth`

If you keep the charts in a private registry:

```yaml
ociRepo: oci://registry.example.com/krateo
registryAuth:
  enabled: true
  username: <user>
  passwordRef:
    name: chart-registry
    key: token
```

`passwordRef` names a Secret in `krateo-system`. For several registries, use `registryAuth.registries`, with one entry for each. A component whose registry has no entry gets no credentials.

These settings are for charts. The container images come from the registries that the charts name.

## Versions of components

Every release of the installer contains one tested set of component versions. Change them by upgrading the installer, not one by one. `components` can replace a single version, for example to try a fix, but that combination hasn't been tested, and it stays in place until you remove it.
