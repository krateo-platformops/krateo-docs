---
title: The Installer resource
description: The resource that describes your whole platform. What it contains, how to read its state, and what it means when a component is withheld.
sidebar_position: 6
type: explanation
---

The `Installer` resource is the live description of your platform. There is one, called `installer`, in the namespace `krateo-system`:

```sh
kubectl get installers -n krateo-system
```

You don't write it yourself. `helm install` and `helm upgrade` create and change it from your values file. Reading it tells you what Krateo is working towards.

## What it contains

| Field | What it holds | Where it comes from |
|---|---|---|
| `spec.components` | The version of every component | The installer chart. An upgrade replaces the whole list. |
| `spec.features` | Which parts of Krateo are on | Your values file on the first install. Later, only the features that you list in `valuesOwnedFeatures`. |
| `spec.componentValues` | Settings of single components | The chart's defaults and your values file, merged |
| `spec.exposure` | How browsers reach the portal | Your values file |

For example, this shows which features are on:

```sh
kubectl get installers installer -n krateo-system -o jsonpath='{.spec.features}'
```

And this shows the version of one component, here the portal's web interface:

```sh
kubectl get installers installer -n krateo-system \
  -o jsonpath='{.spec.components[?(@.name=="frontend")].version}'
```

`kubectl explain installers.spec` describes every field.

## It's a composition like any other

Krateo installs itself with its own mechanism. The installer chart is registered with a [CompositionDefinition](../02-self-service/service-catalog-blueprints-compositions-and-versions.md), and the `Installer` resource is a composition of it. The components are compositions too. This lists them all, with their state:

```sh
kubectl get compositions -n krateo-system \
  -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,REASON:.status.conditions[?(@.type=="Ready")].reason'
```

This is why the tools you use for your own services also work for Krateo itself: events, conditions, `kubectl describe`.

The version of the installer chart is part of the resource's API version. Chart 0.3.1031 serves `composition.krateo.io/v0-3-1031`. An upgrade changes it, so don't write the API version into scripts. `kubectl get installers` finds the right one.

## Read its state

`Ready` says whether the components that exist so far work. It doesn't say whether all of them exist already: on a first install it can be `True` for a moment while others are still to come. The report of withheld components closes this gap.

## Withheld components

The installer creates a component only when what it needs is there. Until then, it withholds the component, without an error. It writes down why:

```sh
kubectl get configmap krateo-withheld-report -n krateo-system -o yaml
```

- `summary` counts them, for example `declared=43 emitted=43 withheld=0`. `declared` is what your features ask for, and `emitted` what has been created.
- `withheld.yaml` lists each withheld component with its reason in words. It's `{}` when there is none.
- `ignored-overrides.yaml` lists settings of yours that have no effect because the chart decides them.

During an installation, withheld components are normal: they wait for others. If one is still there afterwards, it needs something that your cluster doesn't have, such as a feature that is off. The reason says what.

## Next steps

- [Choose what to install](./choose-what-to-install.md)
- [Change a component's values safely](./change-a-component-s-values-safely.md)
