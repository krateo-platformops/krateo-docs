---
title: Fields of a composition
description: The status fields, labels and annotations of a composition, and where this chapter explains them.
sidebar_position: 5
type: reference
---

This page lists what Krateo writes on a composition, and the annotations that you can set. The links lead to the page that explains a field with an example.

The fields of the `spec` are the values of the blueprint's chart. `kubectl explain` lists them:

```sh
kubectl explain goldenpath.spec
```

## status

| Field | What it holds |
|---|---|
| `conditions` | [Whether the composition works](./check-the-status-of-a-composition.md#see-whether-it-works), and if not, why |
| `releaseName` | The name of [the Helm release](./how-compositions-work.md#the-release), such as `my-game-zf44zzv4` |
| `helmChartUrl`, `helmChartVersion` | The chart the release was installed from |
| `managed` | [Every object the release manages](./how-compositions-work.md#what-the-release-creates), with its resource, name and namespace |
| `observedGeneration` | The [generation](./create-modify-and-delete-a-composition.md#modify-a-composition) of the `spec` that Krateo applied last |
| `firstReadyTime` | When the composition was first `Ready` |
| `lastReconcileRequest`, `lastReconcileRequestTime` | The value of the last [request for a check](./check-the-status-of-a-composition.md#ask-for-a-check-now) that Krateo handled, and when |

`kubectl` shows a few more fields, which Krateo uses for its own work. A blueprint can add [fields of its own](../01-blueprints/advanced/custom-status-and-health.md).

## Annotations you can set

Set them on the composition:

| Annotation | What it does |
|---|---|
| `krateo.io/paused` | With `"true"`, Krateo [stops at once](./pause-and-resume.md#pause-a-composition). Any other value means not paused. |
| `krateo.io/gracefully-paused` | With `"true"`, Krateo stops after one more upgrade, which [passes the pause on](./pause-and-resume.md#pause-the-operators-behind-it-too) to the chart. Any other value means not paused. |
| `krateo.io/reconcile-requested-at` | A new value [asks for a check now](./check-the-status-of-a-composition.md#ask-for-a-check-now). The same value again asks for nothing. |
| `krateo.io/deletion-policy` | With `orphan`, [the release stays](./advanced/management-and-deletion-policies.md#keep-the-release-the-deletion-policy) when you delete the composition |
| `krateo.io/management-policy` | Which of install, upgrade and uninstall [Krateo may do](./advanced/management-and-deletion-policies.md#limit-what-krateo-may-do-the-management-policy) |
| `krateo.io/interrupted-install-recovery` | Turns [automatic retries](./advanced/recover-a-stuck-install.md#turn-off-automatic-retries) of the first install off |

Two more annotations go on the [objects of a chart](../01-blueprints/advanced/annotations-for-chart-objects.md).

Krateo sets these itself:

| Annotation | What it says |
|---|---|
| `krateo.io/gracefully-paused-time` | When the graceful pause took effect |
| `krateo.io/hooks-unverified` | Some hooks of the chart may not have run. The value is when Krateo set the annotation. [Check the hooks](./advanced/recover-a-stuck-install.md#check-the-hooks), then remove it. |
| `krateo.io/pruned-fields` | The values that the composition lost in a move to [a new version of its blueprint](../01-blueprints/blueprint-versions-and-upgrades.md) |

## Labels on the composition

| Label | What it holds |
|---|---|
| `krateo.io/release-name` | The name of the Helm release |
| `krateo.io/composition-version` | Which [version of the blueprint](../01-blueprints/blueprint-versions-and-upgrades.md), and so which controller, the composition belongs to. Don't edit it. |

## Labels on what Krateo creates

Krateo puts these labels on every object the chart declares, but not on Helm hooks and the files in `crds/`:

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
