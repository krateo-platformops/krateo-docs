---
title: Custom status and health
description: Add your own fields to a composition's status with statusDataTemplate, read live data for them with a RESTAction, and let the blueprint decide when a composition is ready.
sidebar_position: 1
type: how-to
---

By default, a composition's status says whether it is `Ready`, and lists what its chart created. A blueprint can add fields of its own to that status, such as the address of the app, and can decide itself when a composition is ready. You set both on the CompositionDefinition, for all the compositions of the blueprint.

The examples add to the Quickstart's blueprint, `golden-path`, and order a game from it. You need a cluster with Krateo, such as the [Quickstart](../../../01-get-started/quickstart.md)'s. Each manifest replaces the whole blueprint, and the marked lines are new.

## Add fields to the status

This blueprint adds two fields to every game: the pet that the order chose, and the revision of the Helm release:

```sh {11-17}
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
  statusDataTemplate:
    - forPath: pet
      expression: ${ .spec.office.pet }
      type: string
    - forPath: helmRevision
      expression: ${ .helm.revision }
      type: integer
EOF
```

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

Order a game:

```sh
kubectl apply -f - <<'EOF'
apiVersion: composition.krateo.io/v1-2-0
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

Read the two fields:

```sh
kubectl get goldenpath first-game -n demo-system \
  -o jsonpath='{.status.pet} {.status.helmRevision}{"\n"}'
```

```
dog 1
```

- **`forPath`** is the name of the field under `status`. A dotted path, such as `network.host`, writes a nested field.
- **`expression`** is a [jq](https://jqlang.org/manual/) expression between `${` and `}`. Text without them is written as it is.
- **`type`** is `string`, `integer`, `number` or `boolean`. For an object or a list, describe it with `schema` instead. For any structure, set `preserveUnknownFields: true`.

Krateo evaluates the expressions each time it checks the composition. Change the pet, and Krateo upgrades the release. A few seconds later, both fields have changed:

```sh
kubectl patch goldenpath first-game -n demo-system --type merge \
  -p '{"spec":{"office":{"pet":"robot"}}}'
```

```sh
kubectl get goldenpath first-game -n demo-system \
  -o jsonpath='{.status.pet} {.status.helmRevision}{"\n"}'
```

```
robot 2
```

An expression can read:

| Key | What it holds |
|---|---|
| `.spec` | the composition's spec, with defaults applied |
| `.status` | the composition's status, for example `.status.managed`, the list of objects the chart created |
| `.self` | the whole composition |
| `.helm` | the Helm release: `url`, `version`, `status`, `revision` and `name` |
| `.api` | the result of a RESTAction, as in the next example |

If an expression gives no result, the field keeps its last value. To avoid that, add a default, such as `// "unknown"`.

Some names under `status` belong to Krateo, such as `conditions`, `managed`, `releaseName` and `observedGeneration`. If a `forPath` uses one, Krateo refuses it, and the blueprint's `Synced` condition says why.

## Show live data

`.spec` and `.helm` only say what was ordered. To show what is running, let the blueprint use a [RESTAction](../../04-restactions/write-a-restaction.md), a resource that collects data from the cluster. This one lists the Deployments of one game:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: game-status
  namespace: demo-system
spec:
  api:
    - name: deployments
      path: ${ "/apis/apps/v1/namespaces/" + .compositionNamespace + "/deployments?labelSelector=" + ("krateo.io/composition-id=" + .compositionId | @uri) }
EOF
```

The blueprint names it in `apiRef`, and has a new field with the number of ready copies:

```sh {11-13,21-23}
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
  apiRef:
    name: game-status
    namespace: demo-system
  statusDataTemplate:
    - forPath: pet
      expression: ${ .spec.office.pet }
      type: string
    - forPath: helmRevision
      expression: ${ .helm.revision }
      type: integer
    - forPath: readyReplicas
      expression: ${ [.api.deployments.items[]?.status.readyReplicas // 0] | add // 0 }
      type: integer
EOF
```

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

A few seconds later the field is there:

```sh
kubectl get goldenpath first-game -n demo-system \
  -o jsonpath='{.status.readyReplicas}{"\n"}'
```

```
1
```

1. Krateo runs the RESTAction each time it checks a game, by default every 60 seconds.
2. It passes three values about the game: `compositionName`, `compositionNamespace` and `compositionId`. The path uses them to get only this game's Deployments, by the label that Krateo puts on everything a chart creates. Fixed values of your own, such as a region, go into `apiRef.extras`.
3. The result is under `.api`, by the name of the call, `deployments`.

If the whole RESTAction fails, the fields that read `.api` keep their last value. If only some of its calls fail, Krateo uses what the others returned, so an expression with a default such as `// 0` writes that default. The composition's condition `ApiResolved` says which happened.

:::warning[The RESTAction doesn't run as the user]
Krateo creates an identity for the blueprint's controller, and grants it exactly the reads that the RESTAction makes. The result is part of the composition, so every user who may read the composition sees it, also without permission to read the Deployments.

The blueprint's condition `ApiRefRBACComplete` says whether Krateo could grant the reads.
:::

## Decide when a composition is ready

Krateo calls a composition ready when [everything its chart created is healthy](../../02-compositions/check-the-status-of-a-composition.md#how-krateo-decides-that-its-ready). Some apps need more than that. With a field named `health`, the blueprint gives its own verdict. Here, a game without an office pet isn't ready:

```sh {24-34}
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
  apiRef:
    name: game-status
    namespace: demo-system
  statusDataTemplate:
    - forPath: pet
      expression: ${ .spec.office.pet }
      type: string
    - forPath: helmRevision
      expression: ${ .helm.revision }
      type: integer
    - forPath: readyReplicas
      expression: ${ [.api.deployments.items[]?.status.readyReplicas // 0] | add // 0 }
      type: integer
    - forPath: health
      expression: >-
        ${ if .spec.office.pet == "none"
           then {ready: false, reason: "Degraded", message: "the office needs a pet"}
           else {} end }
      schema:
        type: object
        properties:
          ready: {type: boolean}
          reason: {type: string}
          message: {type: string}
EOF
```

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

Take the pet away, and wait for the game to stop being ready:

```sh
kubectl patch goldenpath first-game -n demo-system --type merge \
  -p '{"spec":{"office":{"pet":"none"}}}'
```

```sh
kubectl wait goldenpath/first-game -n demo-system --for=condition=Ready=false --timeout=2m
```

Read the reason and the message:

```sh
kubectl get goldenpath first-game -n demo-system \
  -o jsonpath='{.status.conditions[?(@.type=="Ready")].reason}: {.status.conditions[?(@.type=="Ready")].message}{"\n"}'
```

```
Degraded: the office needs a pet
```

The verdict can be one of these:

| `status.health` | The composition's `Ready` |
|---|---|
| `{ready: false, reason: "Creating", message: "..."}` | `False`, reason `Creating`, with your message |
| `{ready: false, reason: "Degraded", message: "..."}` | `False`, reason `Degraded`, if the composition was ready before, as this game was. Otherwise `Creating` |
| `{ready: false}` with any other reason | `False`, reason `Unavailable` |
| `{}` | Krateo decides, as without the field |

- **Return `{}` when you have nothing to say,** not `{ready: true}`. With `{ready: true}`, a composition whose objects Krateo couldn't read would still count as ready.
- **Always return something.** An expression without a result leaves the last verdict in place, so a composition could stay `Creating` forever.
- **A failed object still wins.** If something that the chart created fails, the composition is `Unavailable`, whatever the verdict says. Your message comes first.

<details>
<summary>Another example: not ready until all copies run</summary>

This verdict uses the RESTAction from above. It holds the game at `Creating` while a Deployment has fewer ready copies than it asks for:

```yaml
    - forPath: health
      expression: >-
        ${ if ([.api.deployments.items[]? | select((.status.readyReplicas // 0) < (.spec.replicas // 1))] | length) > 0
           then {ready: false, reason: "Creating", message: "the game is starting"}
           else {} end }
      schema:
        type: object
        properties:
          ready: {type: boolean}
          reason: {type: string}
          message: {type: string}
```

When a verdict reads `.api`, missing data can change `Ready`.

</details>

## Clean up

Delete the game, take the fields away from the blueprint, and delete the RESTAction:

```sh
kubectl delete goldenpath first-game -n demo-system
kubectl patch compositiondefinition golden-path -n demo-system --type json \
  -p '[{"op":"remove","path":"/spec/statusDataTemplate"},{"op":"remove","path":"/spec/apiRef"}]'
kubectl delete restaction game-status -n demo-system
```

## Next steps

- [Check a chart before publishing](./check-a-chart-before-publishing.md)
