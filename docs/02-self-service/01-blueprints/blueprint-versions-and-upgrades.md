---
title: Blueprint versions and upgrades
description: Move a blueprint to a new chart version, and choose whether its existing compositions follow at once, when you approve, or never.
sidebar_position: 4
type: how-to
---

When you release a new version of a blueprint's chart, you change `spec.chart.version` on its CompositionDefinition. Krateo then serves a new API version for the kind, starts a controller for it and, by default, upgrades every existing composition to the new chart. `spec.upgradePolicy` lets you hold the existing compositions back.

## What changes with the version

Each chart version is its own API version of the kind: chart `1.1.0` is `composition.krateo.io/v1-1-0`, chart `1.2.0` is `v1-2-0`. The kind keeps serving older API versions while anything still uses them, so for a while one kind can have compositions on several versions.

Which version a composition is on is recorded in its label `krateo.io/composition-version`, and the controller for that version is the one that installs it. Moving a composition to a new version means changing that label. Krateo does it for you, as the upgrade policy says.

`kubectl get` shows the label in the `VERSION` column:

```sh
kubectl get goldenpaths -n demo-system
```

```
NAME      AGE   VERSION
my-game   2h    v1-2-0
```

The `apiVersion` you see with `kubectl get -o yaml` may not be the version a composition is on, so don't rely on it after an upgrade. Read the label `krateo.io/composition-version` instead, in the composition's manifest or in the `VERSION` column. The `apiVersion` is right again once Krateo stops serving the old version, about five minutes after the last composition has left it.

## Upgrade a blueprint

Change the version, here from 1.1.0 to 1.2.0:

```sh
kubectl patch compositiondefinition golden-path -n demo-system --type merge -p '{"spec":{"chart":{"version":"1.2.0"}}}'
```

Wait until the blueprint is ready on the new version:

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

`kubectl wait` waits for `Ready` about the current spec: it ignores a `Ready` that is left over from the old version. `kubectl get compositiondefinition golden-path -n demo-system -o wide` then shows the new API version, and `GENERATION` equal to `OBSERVED`.

With the default policy, each composition is then upgraded to chart 1.2.0 by the new controller, and the old controller stops once no composition uses the old version.

## Choose an upgrade policy

When you change the chart version, `spec.upgradePolicy` decides what happens to the compositions that already exist:

| Policy | Existing compositions |
|---|---|
| `Automatic` (default) | Move to the new version at once |
| `Manual` | Stay on their version until you approve the move with an annotation |
| `Paused` | Stay on their version. Krateo never moves them |

With `Manual` or `Paused`, the old version's controller keeps running, so compositions on the old version are still kept in their declared state.

The policy doesn't affect new orders: each one uses the version in its `apiVersion`. Order with the current version, because Krateo stops serving an older one as soon as no composition uses it.

### Change a composition that stays on the old version

With `Manual` or `Paused`, `my-game` can stay on `v1-1-0` after you publish chart 1.2.0, while `v1-2-0` is the current version. To change it, name its version in the command:

```sh
kubectl -n demo-system patch goldenpaths.v1-1-0.composition.krateo.io my-game --type merge -p '{"spec":{"office":{"pet":"robot"}}}'
```

`goldenpaths.v1-1-0.composition.krateo.io` means "the GoldenPath compositions, at version `v1-1-0`". With only `goldenpath my-game`, `kubectl` picks a version by itself, and a change sent through `v1-2-0` moves `my-game` to `v1-2-0`, without your approval. The same goes for `kubectl annotate` and `kubectl edit`.

### Approve a move by hand

Set the policy when you change the version:

```sh
kubectl patch compositiondefinition golden-path -n demo-system --type merge -p '{"spec":{"upgradePolicy":"Manual","chart":{"version":"1.2.0"}}}'
```

The current version is now 1.2.0. Existing compositions stay on 1.1.0. When you are ready, approve the move with the annotation `krateo.io/upgrade-to-version`, set to the new API version:

```sh
kubectl annotate compositiondefinition golden-path -n demo-system krateo.io/upgrade-to-version=v1-2-0
```

Krateo then moves every composition of the blueprint to `v1-2-0`. To check which version each composition is on:

```sh
kubectl get goldenpaths -A
```

The approval names one version. The next time you change the chart version, approve that one too.

### If kubectl can't find your compositions

`kubectl` remembers for a while which versions exist. After a version is gone, it may still ask for that one. Then `kubectl get` fails with an error such as `Unable to list "composition.krateo.io/v1-1-0, Resource=goldenpaths"`.

:::caution
`kubectl delete goldenpaths --all` can answer `No resources found` in this case, although your compositions still exist and keep running.
:::

This command makes `kubectl` read the list again:

```sh
kubectl api-resources --api-group=composition.krateo.io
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

## Try it step by step

This walkthrough moves a blueprint between two versions of the same chart, under each policy, and rolls it back. It uses the Quickstart's game, golden-path, published as 1.1.0 and 1.2.0. You need a cluster with Krateo, such as the [Quickstart](../../01-get-started/quickstart.md)'s.

Every game of this blueprint follows it. If you still have `my-game` from the Quickstart, it moves back and forth too, and is listed next to the games you order here.

### 1. Publish version 1.1.0 and order a game

Publish the blueprint:

```sh
kubectl apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: golden-path
  namespace: demo-system
spec:
  chart:
    url: oci://ghcr.io/krateo-platformops/charts/golden-path
    version: "1.1.0"
EOF
```

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

Order a game from it:

```sh
kubectl apply -f - <<'EOF'
apiVersion: composition.krateo.io/v1-1-0
kind: GoldenPath
metadata:
  name: first-game
  namespace: demo-system
spec:
  office:
    pet: dog
EOF
```

```sh
kubectl wait goldenpath/first-game -n demo-system --for=condition=Ready --timeout=5m
```

The game is on version 1.1.0:

```sh
kubectl get goldenpaths -n demo-system
```

```
NAME         AGE   VERSION
first-game   20s   v1-1-0
```

### 2. Upgrade with the default policy

Move the blueprint to 1.2.0. The policy is `Automatic`, because you didn't set one:

```sh
kubectl patch compositiondefinition golden-path -n demo-system --type merge -p '{"spec":{"chart":{"version":"1.2.0"}}}'
```

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

A few seconds later the game is on the new version:

```sh
kubectl get goldenpaths -n demo-system
```

```
NAME         AGE   VERSION
first-game   40s   v1-2-0
```

Krateo started a controller for `v1-2-0` and stopped the one for `v1-1-0`, which no composition needs any more:

```sh
kubectl get deployments -n krateo-system -l app.kubernetes.io/instance=goldenpaths
```

```
NAME                            READY   UP-TO-DATE   AVAILABLE   AGE
goldenpaths-v1-2-0-controller   1/1     1            1           17s
```

About five minutes later, Krateo stops serving `v1-1-0`. If `kubectl` then answers `the server could not find the requested resource`, its cache of the API is out of date. `kubectl api-resources` refreshes it.

### 3. Roll back

Set the version back to 1.1.0:

```sh
kubectl patch compositiondefinition golden-path -n demo-system --type merge -p '{"spec":{"chart":{"version":"1.1.0"}}}'
```

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

The game follows it back:

```sh
kubectl get goldenpaths -n demo-system
```

```
NAME         AGE    VERSION
first-game   111s   v1-1-0
```

### 4. Approve an upgrade by hand

Upgrade to 1.2.0 again, this time with the `Manual` policy:

```sh
kubectl patch compositiondefinition golden-path -n demo-system --type merge -p '{"spec":{"upgradePolicy":"Manual","chart":{"version":"1.2.0"}}}'
```

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

The current version is 1.2.0. Order a second game from it:

```sh
kubectl apply -f - <<'EOF'
apiVersion: composition.krateo.io/v1-2-0
kind: GoldenPath
metadata:
  name: new-game
  namespace: demo-system
spec:
  office:
    pet: robot
EOF
```

```sh
kubectl wait goldenpath/new-game -n demo-system --for=condition=Ready --timeout=5m
```

The first game stays where it was, and both controllers run, one for each version:

```sh
kubectl get goldenpaths -n demo-system
```

```
NAME         AGE     VERSION
first-game   3m18s   v1-1-0
new-game     21s     v1-2-0
```

```sh
kubectl get deployments -n krateo-system -l app.kubernetes.io/instance=goldenpaths
```

```
NAME                            READY   UP-TO-DATE   AVAILABLE   AGE
goldenpaths-v1-1-0-controller   1/1     1            1           2m34s
goldenpaths-v1-2-0-controller   1/1     1            1           84s
```

Approve the move:

```sh
kubectl annotate compositiondefinition golden-path -n demo-system krateo.io/upgrade-to-version=v1-2-0
```

A few seconds later, both games are on 1.2.0:

```sh
kubectl get goldenpaths -n demo-system
```

```
NAME         AGE     VERSION
first-game   3m38s   v1-2-0
new-game     41s     v1-2-0
```

### 5. Hold compositions where they are

Roll the blueprint back to 1.1.0 with the `Paused` policy:

```sh
kubectl patch compositiondefinition golden-path -n demo-system --type merge -p '{"spec":{"upgradePolicy":"Paused","chart":{"version":"1.1.0"}}}'
```

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

The current version is 1.1.0 again, but both games stay on 1.2.0, and an approval doesn't move them:

```sh
kubectl get goldenpaths -n demo-system
```

```
NAME         AGE     VERSION
first-game   5m43s   v1-2-0
new-game     2m46s   v1-2-0
```

To let them move, set the policy back to `Automatic`:

```sh
kubectl patch compositiondefinition golden-path -n demo-system --type merge -p '{"spec":{"upgradePolicy":"Automatic"}}'
```

A few seconds later, both games are back on 1.1.0:

```sh
kubectl get goldenpaths -n demo-system
```

```
NAME         AGE    VERSION
first-game   6m3s   v1-1-0
new-game     3m6s   v1-1-0
```

### 6. Clean up

Delete the two games, and put the blueprint back to the version of the Quickstart:

```sh
kubectl delete goldenpath first-game new-game -n demo-system
kubectl patch compositiondefinition golden-path -n demo-system --type merge -p '{"spec":{"chart":{"version":"1.2.0"}}}'
```

If you don't need the blueprint any more, you can delete it instead.

:::danger[This deletes what people ordered]
This also deletes the games on the blueprint's current version, in all namespaces, with their data. It can't be undone. Games on an older version keep running, but nothing looks after them any more: move or delete them first. [Remove a blueprint](./publish-a-blueprint.md#remove-a-blueprint) has the details.
:::

```sh
kubectl delete compositiondefinition golden-path -n demo-system
```

## Next steps

- [Pin a chart by digest](./advanced/pin-a-chart-by-digest.md)
- [Create, modify and delete a composition](../02-compositions/create-modify-and-delete-a-composition.md)
