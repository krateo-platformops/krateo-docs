---
title: Blueprint versions and upgrades
description: Move a blueprint to a new chart version, and choose whether its existing compositions follow at once, when you approve, or never.
sidebar_position: 4
type: how-to
---

When you release a new version of a blueprint's chart, you change `spec.chart.version` on its CompositionDefinition. Krateo then serves a new API version for the kind, starts a controller for it and, by default, upgrades every existing composition to the new chart. `spec.upgradePolicy` lets you hold the existing compositions back.

## What changes with the version

Each chart version is its own API version of the kind: chart `1.0.0` is `composition.krateo.io/v1-0-0`, chart `1.0.1` is `v1-0-1`. The kind keeps serving older API versions while anything still uses them, so for a while one kind can have compositions on several versions.

Which version a composition is on is recorded in its label `krateo.io/composition-version`, and the controller for that version is the one that installs it. Moving a composition to a new version means changing that label. Krateo does it for you, as the upgrade policy says.

`kubectl get` shows the label in the `VERSION` column:

```sh
kubectl get goldenpaths -n demo-system
```

```
NAME      AGE   VERSION
my-game   2h    v1-0-1
```

The `apiVersion` you see with `kubectl get -o yaml` may not be the version a composition is on, so don't rely on it after an upgrade. Read the label `krateo.io/composition-version` instead, in the composition's manifest or in the `VERSION` column. The `apiVersion` is right again once Krateo stops serving the old version, about five minutes after the last composition has left it.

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
kubectl get goldenpaths -A
```

The approval names one version. The next time you change the chart version, approve that one too.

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

This walkthrough moves a blueprint between two versions of the same chart, under each policy, and rolls it back. It uses fireworks-app, a small web page with fireworks, published as 1.0.0 and 1.1.0. You need a cluster with Krateo, such as the [Quickstart](../../01-get-started/quickstart.md)'s. Each step takes a few seconds.

### 1. Publish version 1.0.0 and order an app

Publish the blueprint:

```sh
kubectl apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: fireworks-app
  namespace: demo-system
spec:
  chart:
    url: oci://ghcr.io/krateo-platformops/charts/fireworks-app
    version: "1.0.0"
EOF
```

```sh
kubectl wait compositiondefinition/fireworks-app -n demo-system --for=condition=Ready --timeout=10m
```

Order one app from it. `ClusterIP` keeps the app off the node's ports, so you can run more than one:

```sh
kubectl apply -f - <<'EOF'
apiVersion: composition.krateo.io/v1-0-0
kind: FireworksApp
metadata:
  name: my-fireworks
  namespace: demo-system
spec:
  color: gold
  service:
    type: ClusterIP
EOF
```

```sh
kubectl wait fireworksapp/my-fireworks -n demo-system --for=condition=Ready --timeout=5m
```

The app is on the blueprint's only version:

```sh
kubectl get fireworksapps -n demo-system
```

```
NAME           AGE   VERSION
my-fireworks   9s    v1-0-0
```

### 2. Upgrade with the default policy

Move the blueprint to 1.1.0. The policy is `Automatic`, because you didn't set one:

```sh
kubectl patch compositiondefinition fireworks-app -n demo-system --type merge -p '{"spec":{"chart":{"version":"1.1.0"}}}'
```

```sh
kubectl wait compositiondefinition/fireworks-app -n demo-system --for=condition=Ready --timeout=10m
```

A few seconds later the app is on the new version:

```sh
kubectl get fireworksapps -n demo-system
```

```
NAME           AGE   VERSION
my-fireworks   28s   v1-1-0
```

Krateo started a controller for `v1-1-0` and stopped the one for `v1-0-0`, which no composition needs any more:

```sh
kubectl get deployments -n krateo-system -l app.kubernetes.io/instance=fireworksapps
```

```
NAME                              READY   UP-TO-DATE   AVAILABLE   AGE
fireworksapps-v1-1-0-controller   1/1     1            1           10s
```

About five minutes later, Krateo stops serving `v1-0-0`. If `kubectl` then answers `the server could not find the requested resource`, its cache of the API is out of date. `kubectl api-resources` refreshes it.

### 3. Roll back

Set the version back to 1.0.0:

```sh
kubectl patch compositiondefinition fireworks-app -n demo-system --type merge -p '{"spec":{"chart":{"version":"1.0.0"}}}'
```

```sh
kubectl wait compositiondefinition/fireworks-app -n demo-system --for=condition=Ready --timeout=10m
```

The app follows it back:

```sh
kubectl get fireworksapps -n demo-system
```

```
NAME           AGE     VERSION
my-fireworks   8m35s   v1-0-0
```

### 4. Approve an upgrade by hand

Upgrade to 1.1.0 again, this time with the `Manual` policy:

```sh
kubectl patch compositiondefinition fireworks-app -n demo-system --type merge -p '{"spec":{"upgradePolicy":"Manual","chart":{"version":"1.1.0"}}}'
```

```sh
kubectl wait compositiondefinition/fireworks-app -n demo-system --for=condition=Ready --timeout=10m
```

New orders use 1.1.0. Order a second app:

```sh
kubectl apply -f - <<'EOF'
apiVersion: composition.krateo.io/v1-1-0
kind: FireworksApp
metadata:
  name: new-fireworks
  namespace: demo-system
spec:
  color: rainbow
  service:
    type: ClusterIP
EOF
```

```sh
kubectl wait fireworksapp/new-fireworks -n demo-system --for=condition=Ready --timeout=5m
```

The first app stays where it was, and both controllers run, one for each version:

```sh
kubectl get fireworksapps -n demo-system
```

```
NAME            AGE     VERSION
my-fireworks    9m57s   v1-0-0
new-fireworks   8s      v1-1-0
```

```sh
kubectl get deployments -n krateo-system -l app.kubernetes.io/instance=fireworksapps
```

```
NAME                              READY   UP-TO-DATE   AVAILABLE   AGE
fireworksapps-v1-0-0-controller   1/1     1            1           73s
fireworksapps-v1-1-0-controller   1/1     1            1           57s
```

Approve the move:

```sh
kubectl annotate compositiondefinition fireworks-app -n demo-system krateo.io/upgrade-to-version=v1-1-0
```

A few seconds later, both apps are on 1.1.0:

```sh
kubectl get fireworksapps -n demo-system
```

```
NAME            AGE   VERSION
my-fireworks    10m   v1-1-0
new-fireworks   18s   v1-1-0
```

### 5. Hold compositions where they are

Roll the blueprint back to 1.0.0 with the `Paused` policy:

```sh
kubectl patch compositiondefinition fireworks-app -n demo-system --type merge -p '{"spec":{"upgradePolicy":"Paused","chart":{"version":"1.0.0"}}}'
```

```sh
kubectl wait compositiondefinition/fireworks-app -n demo-system --for=condition=Ready --timeout=10m
```

New orders now use 1.0.0, but both apps stay on 1.1.0, and no annotation moves them:

```sh
kubectl get fireworksapps -n demo-system
```

```
NAME            AGE     VERSION
my-fireworks    13m     v1-1-0
new-fireworks   3m22s   v1-1-0
```

To let them move, set the policy back to `Automatic`:

```sh
kubectl patch compositiondefinition fireworks-app -n demo-system --type merge -p '{"spec":{"upgradePolicy":"Automatic"}}'
```

A few seconds later, both apps are back on 1.0.0:

```sh
kubectl get fireworksapps -n demo-system
```

```
NAME            AGE     VERSION
my-fireworks    13m     v1-0-0
new-fireworks   3m33s   v1-0-0
```

### 6. Clean up

Deleting the blueprint removes both apps and their controllers:

```sh
kubectl delete compositiondefinition fireworks-app -n demo-system
```

## Next steps

- [Pin a chart by digest](./advanced/pin-a-chart-by-digest.md)
- [Create, modify and delete a composition](../02-compositions/create-modify-and-delete-a-composition.md)
