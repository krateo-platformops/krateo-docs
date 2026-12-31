---
title: Upgrade policies
description: Decide whether the compositions of a blueprint move to a new chart version at once, when you approve it, or never.
sidebar_position: 6
type: how-to
---

When you change the chart version of a blueprint, `spec.upgradePolicy` decides what happens to the compositions that already exist:

| Policy | Existing compositions |
|---|---|
| `Automatic` (default) | Move to the new version at once |
| `Manual` | Stay on their version until you approve the move |
| `Paused` | Stay on their version. Krateo never moves them. |

Compositions that stay on an old version keep its controller, so Krateo still keeps them in their declared state. The policy doesn't affect new orders: each one uses the version in its `apiVersion`.

The examples continue with the game from [Blueprint versions and upgrades](./blueprint-versions-and-upgrades.md): `first-game`, on version 1.1.0 of `golden-path`.

## Hold the compositions back: Manual

Upgrade to 1.2.0, this time with the `Manual` policy:

```sh
kubectl patch compositiondefinition golden-path -n demo-system --type merge \
  -p '{"spec":{"upgradePolicy":"Manual","chart":{"version":"1.2.0"}}}'
```

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

Order a second game, from the new version:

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

## Change a composition that stays on the old version

To change `first-game` now, name its version in the command:

```sh
kubectl -n demo-system patch goldenpaths.v1-1-0.composition.krateo.io first-game \
  --type merge -p '{"spec":{"office":{"pet":"robot"}}}'
```

`goldenpaths.v1-1-0.composition.krateo.io` means "the GoldenPath compositions, at version `v1-1-0`". With only `goldenpath first-game`, `kubectl` picks a version by itself, and a change sent through `v1-2-0` moves `first-game` to `v1-2-0`, without your approval. The same goes for `kubectl annotate` and `kubectl edit`.

## Approve the upgrade

When you are ready, approve the move with an annotation that names the new version:

```sh
kubectl annotate compositiondefinition golden-path -n demo-system \
  krateo.io/upgrade-to-version=v1-2-0
```

This can take a minute or two. Then both games are on 1.2.0:

```sh
kubectl get goldenpaths -n demo-system
```

```
NAME         AGE     VERSION
first-game   3m38s   v1-2-0
new-game     41s     v1-2-0
```

An approval moves all the compositions of the blueprint, and only to the version that it names. The next version needs a new approval.

## Never move the compositions: Paused

Roll the blueprint back to 1.1.0 with the `Paused` policy:

```sh
kubectl patch compositiondefinition golden-path -n demo-system --type merge \
  -p '{"spec":{"upgradePolicy":"Paused","chart":{"version":"1.1.0"}}}'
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
kubectl patch compositiondefinition golden-path -n demo-system --type merge \
  -p '{"spec":{"upgradePolicy":"Automatic"}}'
```

This can take a minute or two. Then both games are back on 1.1.0:

```sh
kubectl get goldenpaths -n demo-system
```

```
NAME         AGE    VERSION
first-game   6m3s   v1-1-0
new-game     3m6s   v1-1-0
```

## Clean up

Delete the two games, and put the blueprint back to the version of the Quickstart:

```sh
kubectl delete goldenpath first-game new-game -n demo-system
kubectl patch compositiondefinition golden-path -n demo-system --type merge \
  -p '{"spec":{"chart":{"version":"1.2.0"}}}'
```

## Next steps

- [Pin a chart by digest](./advanced/pin-a-chart-by-digest.md)
