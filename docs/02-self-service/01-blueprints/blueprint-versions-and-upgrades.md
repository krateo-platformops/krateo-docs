---
title: Blueprint versions and upgrades
description: Move a blueprint and its compositions to a new chart version, roll back, and find out which version a composition is on.
sidebar_position: 5
type: how-to
---

To release a new version of a blueprint, you publish the new chart version and change `spec.chart.version` in the CompositionDefinition. By default, Krateo then upgrades all the compositions of the blueprint.

This page upgrades the Quickstart's game, `golden-path`, from 1.1.0 to 1.2.0, and rolls it back. You need a cluster with Krateo, such as the [Quickstart](../../01-get-started/quickstart.md)'s. If you still have `my-game`, it moves back and forth too, and is listed next to the game that you order here.

## Start on version 1.1.0

Publish the blueprint in the older version:

```sh
kubectl apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: golden-path
  namespace: demo-system
spec:
  chart:
    url: oci://ghcr.io/krateo-platformops/charts
    repo: golden-path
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

```sh
kubectl get goldenpaths -n demo-system
```

```
NAME         AGE   VERSION
first-game   20s   v1-1-0
```

Each chart version is a version of the kind `GoldenPath`: chart 1.1.0 is `composition.krateo.io/v1-1-0`, and chart 1.2.0 is `v1-2-0`. The column `VERSION` says which one a composition is on.

## Upgrade

Change the version of the chart:

```sh
kubectl patch compositiondefinition golden-path -n demo-system --type merge \
  -p '{"spec":{"chart":{"version":"1.2.0"}}}'
```

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

A few seconds later, the game is on the new version:

```sh
kubectl get goldenpaths -n demo-system
```

```
NAME         AGE   VERSION
first-game   40s   v1-2-0
```

1. Krateo added the version `v1-2-0` to the kind, and started a controller for it.
2. It moved the game to `v1-2-0`, and the new controller upgraded it to chart 1.2.0.
3. It stopped the controller for `v1-1-0`, because no composition needs it any more. Only the new one is left:

```sh
kubectl get deployments -n krateo-system -l app.kubernetes.io/instance=goldenpaths
```

```
NAME                            READY   UP-TO-DATE   AVAILABLE   AGE
goldenpaths-v1-2-0-controller   1/1     1            1           17s
```

New orders need the new version in their `apiVersion`. An order in a version that no controller serves any more can still be accepted, but nothing picks it up.

To decide yourself when the compositions move, set an [upgrade policy](./upgrade-policies.md).

## Roll back

Set the version back to the previous one:

```sh
kubectl patch compositiondefinition golden-path -n demo-system --type merge \
  -p '{"spec":{"chart":{"version":"1.1.0"}}}'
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

## When a new version changes the schema

A new chart version can remove or rename a value. A composition that sets the old value loses it when it moves, also when it moves back in a rollback. Krateo saves the dropped values in the annotation `krateo.io/pruned-fields` of the composition, and records a warning event:

```sh
kubectl get events -n demo-system --field-selector reason=CompositionFieldsPruned
```

If the values are too large to save, the event says so, and you restore them from your own copy of the manifest.

A new version can also make a rule stricter, for example with a smaller `maximum`. Compositions with values that break the new rule still move, and the blueprint's condition `MigratedValuesValid` is `False` and names them. A change to such a composition in the new version is refused until its values meet the new rule. While Krateo still serves the old version, for about five minutes, `kubectl` can use that one, with the old rules.

To avoid both, keep new versions compatible: add fields with defaults, and remove or tighten them only in a version that you announce.

## Which version a composition is on

Read the column `VERSION`, not the `apiVersion` that `kubectl get -o yaml` shows. Krateo serves the old version until about five minutes after the last composition has left it. As long as it serves both, `kubectl` can show the `apiVersion` `v1-1-0` for a game that is on `v1-2-0`.

The column shows the label `krateo.io/composition-version`, so a script can read that.

## If kubectl can't find your compositions

Some minutes after an upgrade, `kubectl` can fail with an error such as `Unable to list "composition.krateo.io/v1-1-0, Resource=goldenpaths"`, or `the server could not find the requested resource`. Your compositions are still there, and they keep running. Only `kubectl` looks in the wrong place:

1. `kubectl` keeps a list of the kinds and their versions on your machine, so that it doesn't have to ask the cluster for it each time.
2. About five minutes after the last composition has left `v1-1-0`, Krateo stops serving that version.
3. The list on your machine still has `v1-1-0`, so `kubectl` asks for the games in that version, and the cluster doesn't know it any more.

This command gets a new list from the cluster:

```sh
kubectl api-resources --api-group=composition.krateo.io
```

Then run your command again.

:::caution
`kubectl delete goldenpaths --all` doesn't show the error. It answers `No resources found` and deletes nothing, although your compositions still exist.
:::

## Clean up

[Upgrade policies](./upgrade-policies.md) continues with this game. If you stop here, delete it, and put the blueprint back to the version of the Quickstart:

```sh
kubectl delete goldenpath first-game -n demo-system
kubectl patch compositiondefinition golden-path -n demo-system --type merge \
  -p '{"spec":{"chart":{"version":"1.2.0"}}}'
```

## Next steps

- [Upgrade policies](./upgrade-policies.md)
