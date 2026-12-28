---
title: How compositions work
description: A composition is one order of a blueprint. Krateo installs it as a Helm release, names the release, labels what it creates and keeps it in the state the composition declares.
sidebar_position: 1
type: explanation
---

A composition is one order of a blueprint. In the [Quickstart](../../01-get-started/quickstart.md), `my-game` is a composition of the `golden-path` blueprint: a resource of kind `GoldenPath` whose `spec` holds what was ordered, such as the company name and the office pet.

## A composition is a Helm release

Each blueprint has its own controller. When you create a composition, that controller installs the blueprint's chart as a Helm release, in the composition's namespace, with the composition's `spec` as the values. Helm merges the chart's `values.yaml` underneath, as it does for a plain `helm install`.

From then on, the composition and the release move together:

| You do this to the composition | Krateo does this to the release |
|---|---|
| Create it | `helm install` |
| Change its `spec` | `helm upgrade` with the new values |
| Delete it | `helm uninstall` |

Krateo doesn't wait for the release with `helm --wait`. It installs the release, then reports the composition's health in its `Ready` condition, from the health of the objects the release created.

Kubernetes fills in the values you left out, for every field that has a `default` in the chart's schema. A field without one isn't shown in `spec`: Helm uses the value from `values.yaml` when it installs. `my-game` was ordered with a company name and a pet, and its `spec` reads:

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

## What Krateo adds to the values

Before every install and upgrade, Krateo adds these values under `global`. They describe the composition, so a chart can use them in its templates:

| Value | What it holds | For `my-game` |
|---|---|---|
| `global.compositionName` | The composition's name | `my-game` |
| `global.compositionNamespace` | Its namespace | `demo-system` |
| `global.compositionId` | Its UID | `d9ffdda0-…` |
| `global.compositionApiVersion` | Its apiVersion | `composition.krateo.io/v1-2-0` |
| `global.compositionGroup` | Its API group | `composition.krateo.io` |
| `global.compositionKind` | Its kind | `GoldenPath` |
| `global.compositionResource` | Its resource, the plural | `goldenpaths` |
| `global.compositionInstalledVersion` | The version of its kind | `v1-2-0` |
| `global.gracefullyPaused` | `"true"` while a [graceful pause](./pause-and-resume.md) is requested, else `"false"` | `"false"` |
| `global.krateoNamespace` | The namespace Krateo runs in | `krateo-system` |

If the composition's own `spec.global` sets one of these keys, Krateo's value overrides it. Other keys you put in `spec.global` reach the chart unchanged.

If you want an object's name to be predictable, name it after `global.compositionName` instead of the release name. For example, `name: {{ .Values.global.compositionName }}` gives a Service called `my-game`.

## Labels on what Krateo creates

Krateo labels every object in the release, so a label selector finds them. Helm hooks and the files in `crds/` don't get the labels.

| Label | Value for `my-game` |
|---|---|
| `krateo.io/composition-name` | `my-game` |
| `krateo.io/composition-namespace` | `demo-system` |
| `krateo.io/composition-id` | the composition's UID |
| `krateo.io/composition-kind` | `GoldenPath` |
| `krateo.io/composition-group` | `composition.krateo.io` |
| `krateo.io/composition-resource` | `goldenpaths` |
| `krateo.io/composition-installed-version` | `v1-2-0` |
| `krateo.io/krateo-namespace` | `krateo-system` |

The labels go on the objects the chart declares, not on the Pods and ReplicaSets that Kubernetes creates from them. This lists the game's Service and Deployment:

```sh
kubectl -n demo-system get services,deployments -l krateo.io/composition-name=my-game
```

The composition also lists every object its release installed, and that Krateo keeps in the declared state, in `status.managed`:

```sh
kubectl -n demo-system get goldenpath my-game -o jsonpath='{range .status.managed[*]}{.resource}/{.name}{"\n"}{end}'
```

```
configmaps/my-game-zf44zzv4
configmaps/my-game-zf44zzv4-nginx
services/my-game-zf44zzv4
deployments/my-game-zf44zzv4
```

## Deleting a composition uninstalls it

When you delete a composition, Krateo first deletes the objects that another controller must clean up (they carry that controller's finalizer), and gives them up to five minutes. Those are usually resources that a provider removes from outside the cluster, such as a repository or a virtual machine. Then it runs `helm uninstall`, and the composition is gone. Objects that the chart marks `helm.sh/resource-policy: keep` stay.

Krateo does this in two steps because `helm uninstall` alone deletes custom resources last, after the Secrets they may need. A provider that must sign in to remove a repository would then find its credentials already gone, and the resource would be stuck with its finalizer.

To keep what a composition created when you delete it, see [Management and deletion policies](./advanced/management-and-deletion-policies.md).

:::warning
Deleting a blueprint deletes all its compositions, and everything they created. The only exception is when another blueprint of the same kind takes the compositions over. See [Remove a blueprint](../01-blueprints/publish-a-blueprint.md#remove-a-blueprint) for details.
:::

## Which controller reconciles a composition

Each version of a blueprint gets its own kind version and its own controller. `golden-path` 1.2.0 serves `composition.krateo.io/v1-2-0`, and the controller that reconciles its compositions is the Deployment `goldenpaths-v1-2-0-controller`. Some blueprints share a pool of controllers instead. The blueprint's status says which, and where it runs:

```sh
kubectl -n demo-system get compositiondefinition golden-path -o jsonpath='{.status.controller}'
```

Kubernetes stamps the label `krateo.io/composition-version` on every composition when it's written. The label tells the controllers which version, and so which controller, the composition belongs to. Don't edit it. When the blueprint moves to a new chart version, Krateo moves its compositions to the new version and controller. See [Blueprint versions and upgrades](../01-blueprints/blueprint-versions-and-upgrades.md).

## Next steps

- [Create, modify and delete a composition](./create-modify-and-delete-a-composition.md)
- [Pause and resume](./pause-and-resume.md)
