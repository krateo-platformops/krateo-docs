---
title: Tune the controller
description: Change how many compositions a blueprint's controller handles at once, how often it checks them, its resources, and whether it shares a process, stops when idle or follows a profile.
sidebar_position: 4
type: how-to
---

Each blueprint has a controller: the process that installs its compositions as Helm releases and puts back what drifts. By default every blueprint gets its own controller, a Deployment named after the kind and version, such as `goldenpaths-v1-0-0-controller` in `krateo-system`. Its settings suit most blueprints. `spec.controller` on the CompositionDefinition changes them for one blueprint, without restarting any other controller.

The blueprint's status names its controller and where it runs:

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

Every controller is a pod. Each pod reserves memory and counts against the node's pod limit, even when it's idle, and most blueprints have only a few compositions. So a cluster with many blueprints runs many pods that do little. A **pool** runs the controllers of several blueprints in one pod instead. Krateo does this for most of its own components, in three pools named `crds`, `pages` and `platform`.

### Put blueprints in a pool

Each blueprint names the pool it joins, in `spec.controller.pool`. This example publishes two blueprints, the Quickstart's game and fireworks-app, both in a pool named `team-apps`. If golden-path is already published, the first command only adds the pool to it.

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
    version: "1.0.0"
  controller:
    pool: team-apps
EOF
```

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
    version: "1.1.0"
  controller:
    pool: team-apps
EOF
```

```sh
kubectl wait compositiondefinition/golden-path compositiondefinition/fireworks-app -n demo-system --for=condition=Ready --timeout=10m
```

Krateo creates the pool with its first member: a Deployment named `cdc-pool-` and the pool's name. Neither blueprint has a controller of its own:

```sh
kubectl get deployments -n krateo-system cdc-pool-team-apps
```

```
NAME                 READY   UP-TO-DATE   AVAILABLE   AGE
cdc-pool-team-apps   1/1     1            1           70s
```

Both blueprints name the pool in their status:

```sh
kubectl get compositiondefinition golden-path -n demo-system -o jsonpath='{.status.controller}{"\n"}'
```

```
{"deployment":"cdc-pool-team-apps","mode":"Pool","namespace":"krateo-system","pool":"team-apps"}
```

To take a blueprint out of the pool, remove the field. It gets its own controller again:

```sh
kubectl patch compositiondefinition golden-path -n demo-system --type json -p '[{"op":"remove","path":"/spec/controller/pool"}]'
```

The blueprint's own controller starts before it leaves the pool, so the node needs room for both for a moment. Krateo deletes the pool when its last member leaves. To clean up the example, delete the second blueprint, which also deletes its compositions:

```sh
kubectl delete compositiondefinition fireworks-app -n demo-system
```

### Size a pool

A pool's pod is sized for the whole pool, not for one blueprint. By default it requests 100m of CPU and 660Mi of memory, with a 1Gi memory limit, and works on 10 compositions at a time across all its members. A blueprint's own controller requests 50m of CPU and 128Mi of memory, so a pool saves memory from about six members on.

Pool sizes are settings of core-provider, the Krateo component that runs the controllers. You set them in the values file of [the installer](../../../08-administration/installer/how-the-installer-works.md), the Helm chart that installs Krateo, under `core-provider`. This sizes `team-apps`, and leaves every other pool as it is:

```yaml
core-provider:
  cdc:
    pool:
      overrides:
        team-apps:
          workers: 4
          resources:
            requests:
              cpu: 50m
              memory: 256Mi
            limits:
              memory: 512Mi
```

The values for one pool are merged over the defaults for all pools, `cdc.pool.default`, key by key. Apply the file with `helm upgrade`, at the version you already run:

```sh
VERSION=$(kubectl get compositiondefinition installer -n krateo-system -o jsonpath='{.spec.chart.version}')
helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
  --version "$VERSION" \
  --namespace krateo-system \
  -f krateo-values.yaml
```

Core-provider restarts with the new settings and resizes the pool. `workers` is the pool's total: a member that sets its own `spec.controller.workers` takes that as its share.

### Notes

A pool holds the permissions of all its members together, so put blueprints with similar permissions in the same pool. Its members also share one process: a slow chart delays the others, and a crash stops them all.

Pools work only for blueprints whose controller runs in this cluster, which is the default. A blueprint can instead run its controller on another cluster, with `spec.deploy.targetRef`, and then it can't join a pool.

A pool can't [scale to zero](#stop-when-idle-scale-to-zero), because its pod is shared. For the same reason, a blueprint [pinned by digest](./pin-a-chart-by-digest.md) leaves its pool while the pin is set.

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
