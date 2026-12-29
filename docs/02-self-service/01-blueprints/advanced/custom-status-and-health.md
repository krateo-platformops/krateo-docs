---
title: Custom status and health
description: Add your own fields to a composition's status with statusDataTemplate, read live data for them with a RESTAction, and let the chart decide when a composition is ready.
sidebar_position: 1
type: how-to
---

By default, a composition's status says whether it is `Ready` and lists what its chart created. A blueprint can add fields of its own to that status, such as the address of the app or how many copies are running, and can give its own verdict on when the composition is ready. Both are set on the CompositionDefinition, so every composition of the blueprint gets them.

## Add fields from the composition

`spec.statusDataTemplate` is a list of fields to write under the composition's `status`. Each entry has:

- `forPath`: where to write, under `status`. A dotted path such as `network.host` writes a nested field.
- `expression`: a [jq](https://jqlang.org/manual/) expression inside `${ }`, evaluated on every reconcile. Text without `${ }` is written as it is.
- the field's type: `type` for a single value (`string`, `integer`, `number`, `boolean`), `schema` for an object or a list, or `preserveUnknownFields: true` for any structure. Set exactly one.

The expression can read:

| Key | What it holds |
|---|---|
| `.spec` | the composition's spec, with defaults applied |
| `.status` | the composition's status, for example `.status.managed`, the list of objects the chart created |
| `.self` | the whole composition |
| `.helm` | the Helm release: `url`, `version`, `status`, `revision` and `name` |
| `.api` | the result of a RESTAction, if the blueprint has an `apiRef` (see below) |

This blueprint adds two fields to every game: the pet the order chose, and the Helm revision:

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

Krateo adds the fields to the kind's schema, and the controller fills them in on its next pass:

```sh
kubectl get goldenpath my-game -n demo-system -o jsonpath='{.status.pet} {.status.helmRevision}{"\n"}'
```

Some names under `status` belong to Krateo, such as `conditions`, `managed`, `releaseName` and `observedGeneration`. A `forPath` that uses one of them is refused, and the blueprint's `Synced` condition says why.

If an expression gives no result, the field is left as it was. Write an expression that always gives a value, for example with `// "unknown"` as a fallback, if the field must change.

## Read live data with a RESTAction

`.spec` and `.helm` only say what was ordered. To show what is actually running, such as a Service's address or the ready replicas of a Deployment, the blueprint can name a [RESTAction](../../04-restactions/write-a-restaction.md) in `spec.apiRef`. The controller runs it for each composition on every pass, and its result is under `.api`, by the names of its steps.

Krateo passes each run three values about the composition: `compositionName`, `compositionNamespace` and `compositionId`. Use them to read only that composition's objects. This RESTAction lists the Deployments of one composition by the label Krateo puts on everything a chart creates:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: golden-path-status
  namespace: demo-system
spec:
  api:
    - name: deployments
      path: ${ "/apis/apps/v1/namespaces/" + .compositionNamespace + "/deployments?labelSelector=" + ("krateo.io/composition-id=" + .compositionId | @uri) }
EOF
```

The blueprint names it, and projects the number of ready copies:

```yaml
spec:
  apiRef:
    name: golden-path-status
    namespace: demo-system
  statusDataTemplate:
    - forPath: readyReplicas
      expression: ${ [.api.deployments.items[]?.status.readyReplicas // 0] | add // 0 }
      type: integer
```

What you need to know about `apiRef`:

- **It runs with an identity of its own, not yours.** Krateo creates one for the blueprint's controller, and grants it exactly the reads the RESTAction makes. The condition `ApiRefRBACComplete` says whether that worked. Its reasons are in [Ready reasons](/components/reference/ready-reasons).
- **It needs snowplow,** the service that runs RESTActions. If the whole RESTAction fails, the fields that read `.api` keep their last value. If only some of its steps fail, Krateo uses what the others returned, so an expression with a default such as `// 0` writes that default. The composition's condition `ApiResolved` says which happened. If your `health` expression reads `.api`, missing data can change `Ready`.
- **It runs once per composition per pass,** by default every 60 seconds. Keep the RESTAction small.
- `apiRef.extras` adds fixed values for the RESTAction to read, such as a region. The three composition values always win over a key with the same name.

## Decide when a composition is ready

Krateo decides a composition's `Ready` from the objects its chart created: when they are all healthy, it is ready. A custom resource that reports no `Ready` can't be judged: it doesn't hold the composition back, and the message counts it. If Krateo can judge none of the objects, `Ready` is `Unknown`. That isn't always enough. A chart may create its objects in stages, or an app may need more than running pods.

A blueprint can give its own verdict by projecting the field `health`:

| `status.health` | The composition's `Ready` |
|---|---|
| `{ready: false, reason: "Creating", message: "..."}` | `False`, reason `Creating`, with your message |
| `{ready: false, reason: "Degraded", message: "..."}` | `False`, reason `Degraded`, if the composition was ready before. Otherwise `Creating` |
| `{ready: false}` with any other reason | `False`, reason `Unavailable` |
| `{}`, with no `ready` key | Krateo decides, as without the field |

This verdict holds the game at `Creating` while a Deployment has fewer ready copies than it asks for:

```yaml
spec:
  apiRef:
    name: golden-path-status
    namespace: demo-system
  statusDataTemplate:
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

Rules for a verdict you can rely on:

- **Project `{}` when you have nothing to say,** not `{ready: true}`. With `{ready: true}`, a composition whose objects Krateo couldn't read would still count as ready.
- **Always give a result.** An expression with no output leaves the last verdict in place, so a composition could stay `Creating` forever.
- **A failed object still wins.** If Krateo sees an object of the composition fail, the composition is `Unavailable` whatever the verdict says. Your message comes first.

## Try it step by step

This walkthrough adds status fields and a verdict of its own to the Quickstart's game. You need a cluster with Krateo, such as the [Quickstart](../../../01-get-started/quickstart.md)'s. The last step takes everything away again.

### 1. Add fields from the composition

Publish the blueprint with two status fields: the pet the order chose, and the Helm revision:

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
kubectl get goldenpath first-game -n demo-system -o jsonpath='{.status.pet} {.status.helmRevision}{"\n"}'
```

```
dog 1
```

Change the pet. Krateo upgrades the release, and a few seconds later both fields have changed:

```sh
kubectl patch goldenpath first-game -n demo-system --type merge -p '{"spec":{"office":{"pet":"robot"}}}'
```

```sh
kubectl get goldenpath first-game -n demo-system -o jsonpath='{.status.pet} {.status.helmRevision}{"\n"}'
```

```
robot 2
```

### 2. Read live data with a RESTAction

Create a RESTAction that lists the game's Deployments:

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

Point the blueprint at it, and add a field with the number of ready copies:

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
kubectl get goldenpath first-game -n demo-system -o jsonpath='{.status.readyReplicas}{"\n"}'
```

```
1
```

### 3. Decide when the game is ready

Add a verdict of your own. This one is deliberately simple, so you can trigger it: a game without an office pet isn't ready:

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
kubectl patch goldenpath first-game -n demo-system --type merge -p '{"spec":{"office":{"pet":"none"}}}'
```

```sh
kubectl wait goldenpath/first-game -n demo-system --for=condition=Ready=false --timeout=2m
```

Read the reason and the message. The reason is `Degraded`, because the game was ready before:

```sh
kubectl get goldenpath first-game -n demo-system -o jsonpath='{.status.conditions[?(@.type=="Ready")].reason}: {.status.conditions[?(@.type=="Ready")].message}{"\n"}'
```

```
Degraded: the office needs a pet
```

Choose a pet, and the game is ready again:

```sh
kubectl patch goldenpath first-game -n demo-system --type merge -p '{"spec":{"office":{"pet":"cat"}}}'
```

```sh
kubectl wait goldenpath/first-game -n demo-system --for=condition=Ready --timeout=2m
```

### 4. Clean up

Delete the game:

```sh
kubectl delete goldenpath first-game -n demo-system
```

Take the fields away from the blueprint, and delete the RESTAction:

```sh
kubectl patch compositiondefinition golden-path -n demo-system --type json -p '[{"op":"remove","path":"/spec/statusDataTemplate"},{"op":"remove","path":"/spec/apiRef"}]'
kubectl delete restaction game-status -n demo-system
```

## Next steps

- [Write a RESTAction](../../04-restactions/write-a-restaction.md)
- [How compositions work](../../02-compositions/how-compositions-work.md): how Krateo decides `Ready` from what a chart creates
