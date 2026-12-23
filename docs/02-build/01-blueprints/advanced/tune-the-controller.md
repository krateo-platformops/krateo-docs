---
title: Tune the controller
description: Change how many compositions a blueprint's controller handles at once, how often it checks them, its resources, and whether it shares a process, stops when idle or follows a profile.
sidebar_position: 4
type: how-to
---

Each blueprint has a controller: the process that installs its compositions as Helm releases and puts back what drifts. By default every blueprint gets its own controller, a Deployment named after the kind and version, such as `goldenpaths-v1-0-0-controller` in `krateo-system`. Its settings suit most blueprints. `spec.controller` on the CompositionDefinition changes them for one blueprint, without restarting any other controller.

To find a blueprint's controller, read its status rather than guessing the name:

```sh
kubectl get compositiondefinition golden-path -n demo-system -o jsonpath='{.status.controller}{"\n"}'
```

```
{"deployment":"goldenpaths-v1-0-0-controller","mode":"Dedicated","namespace":"krateo-system"}
```

## Speed and resources

| Field | Default | What it does |
|---|---|---|
| `workers` | 10 | How many compositions the controller works on at the same time, from 1 to 512. Raise it for a blueprint with many compositions |
| `resyncInterval` | `60s` | How often the controller checks every composition for drift, even when nothing changed. A Go duration, such as `10m` |
| `resources` | the chart's default | CPU and memory requests and limits of the controller. Replaces the default as a whole, so set every value you need |

The defaults are Krateo's, set in core-provider's chart, and an installation can change them.

A longer `resyncInterval` means less load on the cluster with many compositions, and slower repair of drift: a deleted object comes back at the next check. Changes to a composition are still handled at once.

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

## Share a process: pools

Every controller is a pod, and a cluster with many blueprints runs many small pods. `pool` puts the blueprint's controller into a shared Deployment, `cdc-pool-<name>`, with the other blueprints that name the same pool:

```yaml
spec:
  controller:
    pool: team-apps
```

- The pool's Deployment is created with its first member. Its size comes from core-provider's chart values, `cdc.pool.default` for every pool and `cdc.pool.overrides.<name>` for one.
- The pool holds the permissions of all its members together. Put blueprints with similar permissions in one pool.
- Pools work only for blueprints on the local cluster, and not with `scaleToZero` below. A blueprint [pinned by digest](./pin-a-chart-by-digest.md) leaves its pool while the pin is set.
- `status.controller.mode` is then `Pool`, and `status.controller.deployment` names the pool.

Krateo itself runs most of its own components in pools.

## Stop when idle: scale to zero

A blueprint that is rarely ordered can stop its controller while it has no compositions:

```yaml
spec:
  controller:
    scaleToZero: true
    scaleToZeroHoldDown: 30m
```

The controller goes to 0 replicas once the kind has had no compositions for `scaleToZeroHoldDown` (default `10m`), and starts again when the first composition is created, which takes a few seconds more than usual. While it is stopped, the blueprint reads `Ready=True` with the reason `ScaledToZero`. Scale to zero works only for blueprints on the local cluster.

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

| Field | What it does |
|---|---|
| `helm.timeout` | How long a Helm install, upgrade, rollback or uninstall may take. Default `15m` |
| `helm.maxHistory` | How many revisions of each release Helm keeps, at least 2. Default 3 |
| `runtime.goMemLimit` | The Go memory limit of the controller: `{from: request}`, `{from: limit}` or `{size: 384MiB}` |
| `reconcile.resyncInterval` | As `resyncInterval` above |

A blueprint uses it with:

```yaml
spec:
  controller:
    profile: slow-installs
```

A value set on the blueprint itself wins over the profile, which wins over the default. The condition `ControllerProfileResolved` says whether the profile was found and applied. A profile that is missing or invalid leaves the controller as it was. In a pool, only `resyncInterval` applies, because the other settings belong to the whole pool's process.

## One controller per kind

A controller never runs more than one replica, because two would install the same releases twice. To handle more compositions, raise `workers`.
