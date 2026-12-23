---
title: How compositions work
description: A composition is one order of a blueprint. Krateo installs it as a Helm release, names the release, labels what it creates and keeps it in the state the composition declares.
sidebar_position: 1
type: explanation
---

A composition is one order of a blueprint. In the [Quickstart](../../01-get-started/quickstart.md), `my-game` is a composition of the `golden-path` blueprint: a resource of kind `GoldenPath` whose `spec` holds what was ordered, such as the company name and the office pet.

This page explains what Krateo does with a composition, and what that means for the charts you write and the commands you run.

## A composition is a Helm release

Each blueprint has its own controller. When you create a composition, that controller installs the blueprint's chart as a Helm release, in the composition's namespace, with the composition's `spec` as the values. Helm merges the chart's `values.yaml` underneath, as it does for a plain `helm install`.

From then on, the composition and the release move together:

| You do this to the composition | Krateo does this to the release |
|---|---|
| Create it | `helm install` |
| Change its `spec` | `helm upgrade` with the new values |
| Delete it | `helm uninstall` |

Krateo doesn't wait for the release with `helm --wait`. It installs the release, then reports the composition's health in its `Ready` condition, from the health of the objects the release created.

When you create a composition, Kubernetes fills in every value you left out with the blueprint's default, from the chart's `values.yaml`. So the stored `spec` shows the whole configuration, not just what you typed. `my-game` was ordered with a company name and a pet, and its `spec` reads:

```yaml
spec:
  company:
    name: Acme
    product: shoes
  difficulty: normal
  finalMessage: ""
  language: auto
  office:
    pathColor: '#ffb52e'
    pet: dog
    time: evening
  team: Team Aurora
```

## The release name has a suffix

Krateo names the release after the composition, followed by a dash and eight characters derived from the composition's UID: `my-game` becomes `my-game-zf44zzv4`. The suffix stops two compositions with the same name from fighting over one release. That can happen, because two blueprints with different kinds can each have a composition called `my-game` in the same namespace.

The suffix comes from the UID, so it stays the same for the life of the composition. Krateo records the name in the composition's `krateo.io/release-name` label and in `status.releaseName`:

```sh
kubectl -n demo-system get goldenpath my-game -o jsonpath='{.status.releaseName}'
```

Most charts name their objects after the release, so the objects get the suffix too. The game's Service is called `my-game-zf44zzv4`, not `my-game`. That's why the Quickstart looks the Service up by label instead of by name.

To set the release name yourself, see [Choose the release name](./advanced/choose-the-release-name.md).

## What Krateo adds to the values

Before every install and upgrade, Krateo adds these values under `global`. They describe the composition, so a chart can use them in its templates:

| Value | What it holds | For `my-game` |
|---|---|---|
| `global.compositionName` | The composition's name | `my-game` |
| `global.compositionNamespace` | Its namespace | `demo-system` |
| `global.compositionId` | Its UID | `d9ffdda0-…` |
| `global.compositionApiVersion` | Its apiVersion | `composition.krateo.io/v1-0-0` |
| `global.compositionGroup` | Its API group | `composition.krateo.io` |
| `global.compositionKind` | Its kind | `GoldenPath` |
| `global.compositionResource` | Its resource, the plural | `goldenpaths` |
| `global.compositionInstalledVersion` | The version of its kind | `v1-0-0` |
| `global.gracefullyPaused` | `"true"` while a [graceful pause](./pause-and-resume.md) is requested, else `"false"` | `"false"` |
| `global.krateoNamespace` | The namespace Krateo runs in | `krateo-system` |

These values win over keys with the same name in the composition's own `spec.global`. Other keys you put in `spec.global` are kept.

If you want an object's name to be predictable, name it after `global.compositionName` instead of the release name. For example, `name: {{ .Values.global.compositionName }}` gives a Service called `my-game`.

## Labels on what Krateo creates

Krateo labels every object that the chart creates, so you can find what belongs to a composition:

| Label | Value for `my-game` |
|---|---|
| `krateo.io/composition-name` | `my-game` |
| `krateo.io/composition-namespace` | `demo-system` |
| `krateo.io/composition-id` | the composition's UID |
| `krateo.io/composition-kind` | `GoldenPath` |
| `krateo.io/composition-group` | `composition.krateo.io` |
| `krateo.io/composition-resource` | `goldenpaths` |
| `krateo.io/composition-installed-version` | `v1-0-0` |
| `krateo.io/krateo-namespace` | `krateo-system` |

The labels go on the objects the chart declares, not on the Pods and ReplicaSets that Kubernetes creates from them. This lists the game's Service and Deployment:

```sh
kubectl -n demo-system get services,deployments -l krateo.io/composition-name=my-game
```

The composition also records everything its release manages, in `status.managed`:

```sh
kubectl -n demo-system get goldenpath my-game -o jsonpath='{range .status.managed[*]}{.resource}/{.name}{"\n"}{end}'
```

```
configmaps/my-game-zf44zzv4
configmaps/my-game-zf44zzv4-nginx
services/my-game-zf44zzv4
deployments/my-game-zf44zzv4
```

## Krateo puts back what drifts

A change to a composition's `spec` is applied at once. On top of that, the controller checks every composition again at a regular interval, every 60 seconds as Krateo ships. Each time, it renders the chart with the composition's values and compares the result with what runs in the cluster:

- An object that was deleted is created again.
- A field the chart sets that someone changed by hand is set back.

That's what the Quickstart's **Break it** step shows: the deleted Deployment came back within a minute.

So change a composition, never the objects it created. A `kubectl edit` on the game's Deployment is undone at the next check. To change how often a blueprint's compositions are checked, see [Tune the controller](../01-blueprints/advanced/tune-the-controller.md). To stop Krateo from changing a composition for a while, see [Pause and resume](./pause-and-resume.md).

## Deleting a composition uninstalls it

When you delete a composition, Krateo first deletes the objects of the release that carry finalizers, and gives them up to five minutes to finish. Those are usually resources that a provider removes from outside the cluster, such as a repository or a virtual machine. Then it runs `helm uninstall`, and the composition is gone.

To keep what a composition created when you delete it, see [Limit what Krateo may do](./advanced/limit-what-krateo-may-do.md).

:::warning
Deleting a blueprint deletes all its compositions, and everything they created. The only exception is when another blueprint of the same kind takes the compositions over.
:::

## Which controller reconciles a composition

Each version of a blueprint gets its own kind version and its own controller. `golden-path` 1.0.0 serves `composition.krateo.io/v1-0-0`, and the controller that reconciles its compositions is the Deployment `goldenpaths-v1-0-0-controller`. Some blueprints share a pool of controllers instead. The blueprint's status says which, and where it runs:

```sh
kubectl -n demo-system get compositiondefinition golden-path -o jsonpath='{.status.controller}'
```

Kubernetes stamps the label `krateo.io/composition-version` on every composition when it's written. The label tells the controllers which version, and so which controller, the composition belongs to. Don't edit it. When the blueprint moves to a new chart version, Krateo moves its compositions to the new version and controller. See [Release a new chart version](../01-blueprints/release-a-new-chart-version.md).

## Next steps

- [Create, change and delete a composition](./create-change-and-delete-a-composition.md)
- [Pause and resume](./pause-and-resume.md)
