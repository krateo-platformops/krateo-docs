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
    version: "1.0.0"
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

`.spec` and `.helm` only say what was ordered. To show what is actually running, such as a Service's address or the ready replicas of a Deployment, the blueprint can name a [RESTAction](../../03-restactions/write-a-restaction.md) in `spec.apiRef`. The controller runs it for each composition on every pass, and its result is under `.api`, by the names of its steps.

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
- **It needs snowplow,** the service that runs RESTActions. If the RESTAction fails, the fields that read `.api` keep their last value, the composition's condition `ApiResolved` says why, and its `Ready` isn't affected.
- **It runs once per composition per pass,** by default every 60 seconds. Keep the RESTAction small.
- `apiRef.extras` adds fixed values for the RESTAction to read, such as a region. The three composition values always win over a key with the same name.

## Decide when a composition is ready

Krateo decides a composition's `Ready` from the objects its chart created: when they are all healthy, it is ready. That isn't always enough. A chart may create its objects in stages, or an app may need more than running pods.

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

Rules that keep the verdict honest:

- **Project `{}` when you have nothing to say,** not `{ready: true}`. With `{ready: true}`, a composition whose objects Krateo couldn't read would still count as ready.
- **Always give a result.** An expression with no output leaves the last verdict in place, so a composition could stay `Creating` forever.
- **A failed object still wins.** If Krateo sees an object of the composition fail, the composition is `Unavailable` whatever the verdict says. Your message comes first.

## Next steps

- [Write a RESTAction](../../03-restactions/write-a-restaction.md)
- [How compositions work](../../02-compositions/how-compositions-work.md): how Krateo decides `Ready` from what a chart creates
