---
title: Create, modify and delete a composition
description: Publish a blueprint, order a service from it from the portal or with kubectl, modify what you ordered, read its status and events, and delete it.
sidebar_position: 2
type: how-to
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

A composition is an ordinary Kubernetes resource, so you can work with it from the portal, with `kubectl`, or from Git with Argo CD or Flux. This page uses the portal and `kubectl`, and the `golden-path` blueprint from the [Quickstart](../../01-get-started/quickstart.md). It works on any cluster with Krateo, whether or not you followed the Quickstart.

## Publish the blueprint

A composition needs its blueprint. Publish golden-path, the [Quickstart](../../01-get-started/quickstart.md)'s game. If you already published this version, this changes nothing:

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
EOF
```

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

[Publish a blueprint](../01-blueprints/publish-a-blueprint.md) explains what this does.

## Create a composition

<Tabs groupId="quickstart-way">
<TabItem value="portal" label="Portal" default>

1. Open **Blueprints** and find the blueprint's card.
2. On the card, select **Create**.
3. Enter a **Name** and choose a **Composition namespace**, then fill in the rest of the form.
4. Select **Review**, then **Create composition**. The portal shows the exact resource it's about to create. Select **Confirm create**.

The portal opens the composition's page.

</TabItem>
<TabItem value="kubectl" label="kubectl">

```sh
kubectl apply -f - <<'EOF'
apiVersion: composition.krateo.io/v1-2-0
kind: GoldenPath
metadata:
  name: my-game
  namespace: demo-system
spec:
  company:
    name: Acme
  office:
    pet: dog
EOF
```

You set only what you want to change. Kubernetes fills in the values you left out, for every field that has a `default` in the chart's schema. A field without one isn't shown in `spec`: Helm uses the value from `values.yaml` when it installs.

Wait until it's ready:

```sh
kubectl -n demo-system wait goldenpath/my-game --for=condition=Ready --timeout=5m
```

</TabItem>
</Tabs>

A composition's name can have at most 44 characters. You need permission to create the blueprint's kind in that namespace. Without it, the API server refuses the composition, and the portal shows the error.

## Read its status

A composition reports five conditions:

| Condition | What it says |
|---|---|
| `Ready` | Whether what the composition created is healthy. It is `True` when every object in `status.managed` is: a Deployment, StatefulSet or DaemonSet has finished its rollout, a Job has succeeded, and a resource that reports its own `Ready` condition reports it `True`. Objects with no health of their own, such as a ConfigMap, count as healthy. A custom resource that reports no `Ready` can't be judged: it doesn't hold the composition back, and the message counts it. If Krateo can judge none of the objects, `Ready` is `Unknown`. Its reason says why. |
| `Synced` | Whether the last check of the composition completed. |
| `ChartRenderable` | Whether the chart renders with these values. |
| `RBACComplete` | Whether Krateo could give the controller the permissions the chart needs. |
| `FieldsDeclared` | Whether every field the chart sets is one its kind declares. `False` names the fields Kubernetes would ignore. |

A composition of a blueprint that has a [custom status](../01-blueprints/advanced/custom-status-and-health.md) also reports `ApiResolved`.

To print them:

```sh
kubectl -n demo-system get goldenpath my-game -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}: {.message}{"\n"}{end}'
```

```
ChartRenderable=True Renderable: chart-inspector rendered the chart against this cluster
RBACComplete=True Applied: every RBAC object derived from the chart was applied
Ready=True Available: Composition is up-to-date
Synced=True ReconcileSuccess:
FieldsDeclared=True AllDeclared: every field the chart sets is declared by its kind
```

The reason of `Ready` is the first thing to read when something is wrong. These are the ones you meet most:

| Reason | Ready | Meaning |
|---|---|---|
| `Available` | True | Everything the composition created is healthy. |
| `Creating` | False | Something is still starting. |
| `HelmOperationInProgress` | False | An install or uninstall is running. |
| `Unavailable` | False | Something the composition created is failing. The message names it. |
| `Degraded` | False | The chart reports a problem in its own status. See [Custom status and health](../01-blueprints/advanced/custom-status-and-health.md). |
| `InstallFailing` | False | The first install failed three times in a row. Krateo keeps trying. |
| `ReconcilePaused` | True | Someone paused the composition. See [Pause and resume](./pause-and-resume.md). |
| `ReconcileGracefullyPaused` | True, or Unknown when a change is waiting for the pause to end | Someone paused the composition gracefully. |

[Ready reasons](/components/reference/ready-reasons) lists every reason with what clears it, and [Troubleshoot by Ready reason](../../06-operations/troubleshoot-by-ready-reason.md) says what to do.

The status also records the release and what it manages:

| Field | What it holds |
|---|---|
| `status.releaseName` | The Helm release, `my-game-zf44zzv4` |
| `status.helmChartUrl`, `status.helmChartVersion` | The chart the release was installed from |
| `status.managed` | Every object the release manages, with its resource, name and namespace |
| `status.firstReadyTime` | When the composition was first `Ready` |

## Read its events

Krateo records an event when it installs, upgrades or uninstalls the release, and a warning when an operation fails:

```sh
kubectl -n demo-system events --for goldenpath/my-game
```

| Event reason | When |
|---|---|
| `CompositionCreated` | The release was installed. |
| `CompositionUpdated` | The release was upgraded. |
| `CompositionDeleted` | The release was uninstalled. |
| `ChildTeardownAbandoned` (warning) | An object of the release didn't go away within five minutes of the delete, and Krateo uninstalled the release anyway. Something may be left behind outside the cluster. |
| `Cannot...` (warning) | An operation failed. The message is the error. |

Kubernetes keeps events for an hour by default, so an older composition may show none. If your Krateo runs its observability stack, [ClickStack](/components/operations/observability) stores every Kubernetes event, and you can search older ones there.

## Modify a composition

Modify the composition, never the objects it created: Krateo sets those back at its next check. While the blueprint serves two versions, [name the composition's own version](../01-blueprints/blueprint-versions-and-upgrades.md#change-a-composition-while-two-versions-are-served) in your commands.

<Tabs groupId="quickstart-way">
<TabItem value="portal" label="Portal" default>

1. On the composition's page, select **Edit values**.
2. Modify the values.
3. Select **Save changes**, then **Confirm update**.

</TabItem>
<TabItem value="kubectl" label="kubectl">

Patch only the values that change:

```sh
kubectl -n demo-system patch goldenpath my-game --type merge -p '{"spec":{"office":{"time":"day"}}}'
```

`kubectl edit` and a new `kubectl apply` of the whole resource work too.

</TabItem>
</Tabs>

Krateo runs `helm upgrade` with the new values within seconds. To know when the change has been applied, compare the composition's `metadata.generation` with `status.observedGeneration`. Every change to the `spec` raises the generation, and Krateo writes the generation it applied to `status.observedGeneration`, together with the `Ready` it judged:

```sh
kubectl -n demo-system get goldenpath my-game -o jsonpath='{.metadata.generation} {.status.observedGeneration}{"\n"}'
```

When the two numbers match, `Ready` describes the new values.

## Ask for a check now

Krateo checks every composition at a regular interval anyway. To have it check one right away, for example after you fixed something it depends on, set the annotation `krateo.io/reconcile-requested-at` to a new value. A timestamp is a good choice, because each one is new:

```sh
kubectl -n demo-system annotate goldenpath my-game krateo.io/reconcile-requested-at="$(date -u +%Y-%m-%dT%H:%M:%SZ)" --overwrite
```

The check starts at once. When it has run, Krateo copies the value to `status.lastReconcileRequest`, and the time to `status.lastReconcileRequestTime`:

```sh
kubectl -n demo-system get goldenpath my-game -o jsonpath='{.status.lastReconcileRequest}{"\n"}'
```

That says the check ran, not that it succeeded: `Ready` and `Synced` say how it went. Setting the same value again asks for nothing. A paused or deleting composition ignores the request.

## Delete a composition

<Tabs groupId="quickstart-way">
<TabItem value="portal" label="Portal" default>

On the composition's page, open **More actions**, select **Delete** and confirm.

</TabItem>
<TabItem value="kubectl" label="kubectl">

```sh
kubectl -n demo-system delete goldenpath my-game
```

</TabItem>
</Tabs>

Krateo uninstalls the release and deletes what the composition created, except objects the chart marks `helm.sh/resource-policy: keep`. While it works, `Ready` reads `Deleting`. Objects that are removed from outside the cluster, such as a repository, get up to five minutes before Krateo uninstalls the release anyway. A paused composition isn't deleted until you resume it.

To keep what the composition created, see [Management and deletion policies](./advanced/management-and-deletion-policies.md).
