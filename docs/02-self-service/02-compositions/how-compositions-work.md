---
title: How compositions work
description: What becomes of an order. Krateo installs it as a Helm release, names and labels what the release creates, and keeps it in the state that the composition declares.
sidebar_position: 1
type: explanation
---

A **composition** is one order of a blueprint. Krateo installs it as a Helm release, and keeps the release in the state that the composition declares.

This page follows one order from the [Quickstart](../../01-get-started/quickstart.md): `my-game`, a composition of the blueprint `golden-path`. To run the commands, order it first.

## The order

A composition is a Kubernetes resource. Its kind comes from the blueprint, here `GoldenPath`, and its `spec` holds what was ordered. This is the `spec` of `my-game` right after the order:

```yaml {3,10}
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

The order set only the marked lines. Kubernetes filled in the others, because they have a `default` in the chart's schema. A field without one isn't shown in `spec`: Helm uses the value from the chart's `values.yaml` when it installs.

## The release

Krateo installs the blueprint's chart as a Helm release, in the composition's namespace, with the `spec` as the values. It also passes the chart a few values of its own, such as the composition's name: [Name the objects of a chart](../01-blueprints/name-the-objects-of-a-chart.md#all-the-values-that-krateo-adds) lists them.

From then on, the composition and the release move together:

| You do this to the composition | Krateo does this to the release |
|---|---|
| Create it | `helm install` |
| Change its `spec` | `helm upgrade` with the new values |
| Delete it | `helm uninstall` |

This prints the name of the release:

```sh
kubectl -n demo-system get goldenpath my-game -o jsonpath='{.status.releaseName}'
```

```
my-game-zf44zzv4
```

The name is that of the composition, with a dash and eight characters derived from its UID, so yours ends differently. Without them, two compositions could fight over one release: two blueprints with different kinds can each have a composition called `my-game` in the same namespace. The name stays the same for the life of the composition.

## What the release creates

The status also lists every object that the release installed:

```sh
kubectl -n demo-system get goldenpath my-game \
  -o jsonpath='{range .status.managed[*]}{.resource}/{.name}{"\n"}{end}'
```

```
configmaps/my-game-zf44zzv4
configmaps/my-game-zf44zzv4-nginx
services/my-game-zf44zzv4
deployments/my-game-zf44zzv4
```

Most charts name their objects after the release, so the game's Service is called `my-game-zf44zzv4`, not `my-game`. You don't need that name to find it, because Krateo labels every object in the release:

```sh
kubectl -n demo-system get services,deployments -l krateo.io/composition-name=my-game
```

This lists the game's Service and Deployment. The Pods don't have the label: the chart doesn't declare them, Kubernetes creates them from the Deployment. [Fields of a composition](./composition-fields.md#labels-on-what-krateo-creates) lists all the labels.

## What Krateo keeps

Krateo checks every composition at a regular interval, by default every 60 seconds. If somebody has changed or deleted one of the objects in `status.managed`, Krateo puts it back. That's why the Deployment came back when you deleted it in the Quickstart.

If Krateo has to repair the same part five times within an hour, the composition gets the warning event `RepairedAgain`. Something else keeps changing that part, or the chart renders a different value each time. Find the cause and stop it there.

## Next steps

- [Create, modify and delete a composition](./create-modify-and-delete-a-composition.md)
