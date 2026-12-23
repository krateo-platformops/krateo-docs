---
title: Release a new chart version
description: Move a blueprint to a new chart version, and choose whether its existing compositions follow at once, when you approve, or never.
sidebar_position: 4
type: how-to
---

When you release a new version of a blueprint's chart, you change `spec.chart.version` on its CompositionDefinition. Krateo then serves a new API version for the kind, starts a controller for it and, by default, upgrades every existing composition to the new chart. `spec.upgradePolicy` lets you hold the existing compositions back.

## What changes with the version

Each chart version is its own API version of the kind: chart `1.0.0` is `composition.krateo.io/v1-0-0`, chart `1.0.1` is `v1-0-1`. The kind keeps serving older API versions while anything still uses them, so for a while one kind can have compositions on several versions.

Which version a composition is on is recorded in its label `krateo.io/composition-version`, and the controller for that version is the one that installs it. Moving a composition to a new version means changing that label. Krateo does it for you, as the upgrade policy says.

## Upgrade a blueprint

Change the version, here from 1.0.0 to 1.0.1:

```sh
kubectl patch compositiondefinition golden-path -n demo-system --type merge -p '{"spec":{"chart":{"version":"1.0.1"}}}'
```

Wait until the blueprint is ready on the new version:

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

`kubectl wait` waits for `Ready` about the current spec: it ignores a `Ready` that is left over from the old version. `kubectl get compositiondefinition golden-path -n demo-system -o wide` then shows the new API version, and `GENERATION` equal to `OBSERVED`.

With the default policy, each composition is then upgraded to chart 1.0.1 by the new controller, and the old controller stops once no composition uses the old version.

## Choose an upgrade policy

`spec.upgradePolicy` decides what happens to existing compositions. New orders always use the current version.

| Policy | Existing compositions |
|---|---|
| `Automatic` (default) | Move to the new version at once |
| `Manual` | Stay on their version until you approve the move with an annotation |
| `Paused` | Stay on their version. They never move |

With `Manual` or `Paused`, the old version's controller keeps running, so compositions on the old version are still kept in their declared state.

### Approve a move by hand

Set the policy when you change the version:

```sh
kubectl patch compositiondefinition golden-path -n demo-system --type merge -p '{"spec":{"upgradePolicy":"Manual","chart":{"version":"1.0.1"}}}'
```

New orders use 1.0.1. Existing compositions stay on 1.0.0. When you are ready, approve the move with the annotation `krateo.io/upgrade-to-version`, set to the new API version:

```sh
kubectl annotate compositiondefinition golden-path -n demo-system krateo.io/upgrade-to-version=v1-0-1
```

Krateo then moves every composition of the blueprint to `v1-0-1`. To check which version each composition is on:

```sh
kubectl get goldenpaths -A -L krateo.io/composition-version
```

## When the new schema drops a field

A new chart version can remove or rename a value. A composition that still sets the old field loses it when it moves: the new API version doesn't have it, so Kubernetes drops it. Krateo records a `CompositionFieldsPruned` warning event on the composition, and saves the dropped values in its annotation `krateo.io/pruned-fields`. If they are too large to save, the event says so, and you restore them from your own copy of the manifest:

```sh
kubectl get events -n demo-system --field-selector reason=CompositionFieldsPruned
```

A new version can also make a value stricter, for example a smaller `maximum`. Compositions whose values the new version refuses still move, and the blueprint's condition `MigratedValuesValid` is `False` and names them. Kubernetes then refuses a change to those fields until they meet the new rules. Fix the values, or keep the old rules for a release.

To avoid both, keep new chart versions compatible: add fields with defaults, and remove or tighten them only in a version you announce.

## Roll back

Set `spec.chart.version` back to the previous version. With `Automatic`, the compositions follow it back. Fields the newer version added and the older one doesn't have are dropped on the way, as described above.

## Next steps

- [Pin a chart by digest](./advanced/pin-a-chart-by-digest.md)
- [Create, change and delete a composition](../02-compositions/create-change-and-delete-a-composition.md)
