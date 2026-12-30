---
title: Tune the controller
description: Change how many compositions a blueprint's controller handles at once, how often it checks them and what it may use, stop it when idle, and share settings between blueprints.
sidebar_position: 4
type: how-to
---

Each blueprint has a controller: the process that installs its compositions as Helm releases and puts back what drifts. Its settings suit most blueprints. `spec.controller` on the CompositionDefinition changes them for one blueprint, without restarting any other controller.

## Speed and resources

This blueprint works on fewer compositions at the same time, checks them less often, and sets the CPU and memory of its controller:

```sh
kubectl apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: my-app
  namespace: demo-system
spec:
  chart:
    url: oci://registry.example.com/charts/my-app
    version: "0.1.0"
  controller:
    workers: 4
    resyncInterval: 10m
    resources:
      requests:
        cpu: 50m
        memory: 256Mi
      limits:
        memory: 512Mi
EOF
```

| Field | Default | What it does |
|---|---|---|
| `workers` | 10 | How many compositions the controller works on at the same time, from 1 to 512. Raise it for a blueprint with many compositions |
| `resyncInterval` | `60s` | How often the controller checks every composition for drift, even when nothing changed. A Go duration, such as `10m` |
| `resources` | the chart's default | CPU and memory requests and limits of the controller. Replaces the default as a whole, so set every value you need |

The defaults are Krateo's, set in core-provider's chart, and an installation can change them.

A longer `resyncInterval` means less load on the cluster with many compositions, and slower repair of drift: a deleted object comes back at the next check. Changes to a composition are still handled at once.

A controller never runs more than one replica, because two would install the same releases twice. To handle more compositions, raise `workers`.

## Stop when idle: scale to zero

A blueprint that is rarely ordered can stop its controller while it has no compositions:

```yaml
spec:
  controller:
    scaleToZero: true
    scaleToZeroHoldDown: 30m
```

The controller goes to 0 replicas once the kind has had no compositions for `scaleToZeroHoldDown` (default `10m`), and starts again when the first composition is created, which takes a few seconds more than usual. While it is stopped, the blueprint reads `Ready=True` with the reason `ScaledToZero`. Scale to zero works only for blueprints whose controller runs in this cluster.

## Share settings: controller profiles

A **ControllerProfile** is a named set of settings that several blueprints can use. It is cluster-wide:

```sh
kubectl apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: ControllerProfile
metadata:
  name: slow-installs
spec:
  helm:
    timeout: 30m
    maxHistory: 5
  reconcile:
    resyncInterval: 5m
EOF
```

A blueprint uses it with:

```yaml
spec:
  controller:
    profile: slow-installs
```

| Field | What it does |
|---|---|
| `helm.timeout` | How long Helm waits for each hook and each resource. Default `15m` |
| `helm.maxHistory` | How many revisions of each release Helm keeps, at least 2. Default 3 |
| `runtime.goMemLimit` | The Go memory limit of the controller: `{from: request}`, `{from: limit}` or `{size: 384MiB}` |
| `reconcile.resyncInterval` | As `resyncInterval` above |

A value set on the blueprint itself wins over the profile, which wins over the default. The condition `ControllerProfileResolved` says whether the profile was found and applied. A profile that is missing or invalid leaves the controller as it was. In a [pool](./controller-pools.md), only `resyncInterval` applies, because the other settings belong to the whole pool's process.

## Next steps

- [Controller pools](./controller-pools.md)
