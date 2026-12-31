---
title: Controller pools
description: Run the controllers of several blueprints in one pod, to save memory and pods on a cluster with many blueprints.
sidebar_position: 5
type: how-to
---

Each blueprint has a controller of its own, which is a pod. The pod reserves memory and counts against the node's pod limit, even when it's idle, and most blueprints have only a few compositions. A **pool** runs the controllers of several blueprints in one pod instead.

Krateo does this for most of its own components, in three pools named `crds`, `pages` and `platform`.

## Put a blueprint in a pool

A blueprint names its pool in `spec.controller.pool`. This puts the Quickstart's game into a pool named `team-apps`:

```sh {11-12}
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
    version: "1.2.0"
  controller:
    pool: team-apps
EOF
```

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

Krateo creates the pool with its first member: a Deployment named `cdc-pool-` and the pool's name. The blueprint has no controller of its own any more:

```sh
kubectl get deployments -n krateo-system cdc-pool-team-apps
```

```
NAME                 READY   UP-TO-DATE   AVAILABLE   AGE
cdc-pool-team-apps   1/1     1            1           70s
```

The blueprint names the pool in its status:

```sh
kubectl get compositiondefinition golden-path -n demo-system \
  -o jsonpath='{.status.controller}{"\n"}'
```

```
{"deployment":"cdc-pool-team-apps","mode":"Pool","namespace":"krateo-system","pool":"team-apps"}
```

To add more blueprints, give them the same pool.

## Which blueprints fit together

A pool holds the permissions of all its members together, so put blueprints with similar permissions in the same pool. Its members also share one process: a slow chart delays the others, and a crash stops them all.

These blueprints can't be in a pool:

- one that runs its controller on another cluster, with `spec.deploy.targetRef`
- one that is [pinned by digest](./pin-a-chart-by-digest.md). It leaves its pool while the pin is set.
- one that should [stop when it's idle](./tune-the-controller.md#stop-when-idle-scale-to-zero), because the pod is shared

## Size a pool

By default, a pool requests 100m of CPU and 660Mi of memory, with a 1Gi memory limit, and works on 10 compositions at a time across all its members. A blueprint's own controller requests 50m of CPU and 128Mi of memory, so a pool saves memory from about six members on.

Pool sizes are settings of core-provider, the Krateo component that runs the controllers. You set them in the values file of [the installer](../../../08-administration/installing-and-upgrading-krateo.md), the Helm chart that installs Krateo, under `core-provider`. This sizes `team-apps`, and leaves every other pool as it is:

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

## Leave a pool

Remove the field, and the blueprint gets its own controller again:

```sh
kubectl patch compositiondefinition golden-path -n demo-system --type json \
  -p '[{"op":"remove","path":"/spec/controller/pool"}]'
```

Krateo first stops the blueprint's controller in the pool, then starts its own one. In between, for some seconds up to about a minute, nobody handles its compositions. Running apps aren't affected. Krateo deletes the pool when its last member leaves.

## Next steps

- [Annotations for chart objects](./annotations-for-chart-objects.md)
