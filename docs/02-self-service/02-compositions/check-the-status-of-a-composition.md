---
title: Check the status of a composition
description: See whether a composition works, find out why it isn't ready, read its events and ask Krateo for a check right away.
sidebar_position: 3
type: how-to
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

A composition's status says whether everything that it created works, and if not, why. Read it when an order isn't ready yet, or when a service has stopped working.

The examples use `my-game` from the [Quickstart](../../01-get-started/quickstart.md). If you deleted it, [create it again](./create-modify-and-delete-a-composition.md#create-a-composition).

## See whether it works

In the portal, the composition's page shows its status, its conditions and its recent events:

![The my-game page in the portal: the status says Ready and that all 4 resources are healthy, and the conditions and recent events are on the right](../../01-get-started/img/quickstart-ready.png)

With `kubectl`, print all the conditions:

```sh
kubectl -n demo-system get goldenpath my-game \
  -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}: {.message}{"\n"}{end}'
```

```
ChartRenderable=True Renderable: chart-inspector rendered the chart against this cluster
RBACComplete=True Applied: every RBAC object derived from the chart was applied
Ready=True Available: Composition is up-to-date
Synced=True ReconcileSuccess:
FieldsDeclared=True AllDeclared: every field the chart sets is declared by its kind
```

Each condition answers one question:

- **`Ready`:** is what the composition created healthy?
- **`Synced`:** did the last check of the composition complete?
- **`ChartRenderable`:** does the chart render with these values?
- **`RBACComplete`:** could Krateo give the controller the permissions the chart needs?
- **`FieldsDeclared`:** is every field the chart sets one that its kind declares? `False` names the fields Kubernetes would ignore.

A composition of a blueprint that has a [custom status](../01-blueprints/advanced/custom-status-and-health.md) also reports `ApiResolved`.

## How Krateo decides that it's ready

Krateo doesn't wait for the release with `helm --wait`. It installs the release, then looks at the health of every object in `status.managed`:

| Object | Is healthy when |
|---|---|
| Deployment, StatefulSet, DaemonSet | its rollout has finished |
| Job | it has succeeded |
| A resource that reports its own `Ready` condition | that condition is `True` |
| An object with no health of its own, such as a ConfigMap | always |

`Ready` is `True` when all of them are healthy.

A custom resource that reports no `Ready` can't be judged. It doesn't hold the composition back, and the message counts it. If Krateo can judge none of the objects, `Ready` is `Unknown`.

## Find out why it isn't ready

Read the reason of `Ready` first, then its message. These are the reasons you meet most:

| Reason | Ready | Meaning |
|---|---|---|
| `Available` | True | Everything the composition created is healthy. |
| `Creating` | False | Something is still starting. |
| `HelmOperationInProgress` | False | An install, upgrade or uninstall is running. |
| `Unavailable` | False | Something the composition created is failing. The message names it. |
| `Degraded` | False | The chart reports a problem in its own status. See [Custom status and health](../01-blueprints/advanced/custom-status-and-health.md). |
| `InstallFailing` | False | The first install failed three times in a row. Krateo keeps trying. See [Recover a stuck install](./advanced/recover-a-stuck-install.md). |
| `ReconcilePaused`, `ReconcileGracefullyPaused` | True | Somebody [paused the composition](./pause-and-resume.md). `Unknown` means that a change waits until it's resumed. |

[Troubleshoot by Ready reason](../../06-operations/troubleshoot-by-ready-reason.md) shows how to get from the reason to the cause, and [Ready reasons](/components/reference/ready-reasons) lists every reason with what clears it.

### If the values are refused

`ChartRenderable` is then `False`, and its reason says who refused them:

- **`ValuesSchemaViolation`:** the chart's schema. `status.refusedValues` lists up to 20 fields, each with its path and what's wrong with it, such as `missing` or `notInList`. It never shows the values themselves:

  ```sh
  kubectl -n demo-system get goldenpath my-game -o jsonpath='{.status.refusedValues}{"\n"}'
  ```

- **`TemplateRefused`:** a template of the chart, either because of a rule in it or because the template has a fault. The message names the file and the line. The chart's own sentence is shown only if [the platform team allows it](../01-blueprints/write-a-chart-for-krateo.md#explain-why-an-order-is-refused).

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
| `RepairedAgain` (warning) | The same part had to be repaired five times within an hour. See [What Krateo keeps](./how-compositions-work.md#what-krateo-keeps). |
| `ObjectsShared` (warning) | An object of this composition also belongs to another Helm release. Krateo reports it and doesn't stop either of them from changing it. |
| `Cannot...` (warning) | An operation failed. The message is the error. |

Kubernetes keeps events for an hour by default, so an older composition may show none. If your Krateo runs its observability stack, you can search older ones in [ClickStack](/components/operations/observability), which stores every Kubernetes event.

## Ask for a check now

Krateo checks every composition at a regular interval anyway. To have it check one right away, for example after you fixed something it depends on:

<Tabs groupId="quickstart-way">
<TabItem value="portal" label="Portal" default>

On the composition's page, select **Sync now** and confirm.

</TabItem>
<TabItem value="kubectl" label="kubectl">

Set the annotation `krateo.io/reconcile-requested-at` to a new value. A timestamp is a good choice, because each one is new:

```sh
kubectl -n demo-system annotate goldenpath my-game --overwrite \
  krateo.io/reconcile-requested-at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
```

When the check has run, Krateo copies the value to `status.lastReconcileRequest`:

```sh
kubectl -n demo-system get goldenpath my-game -o jsonpath='{.status.lastReconcileRequest}{"\n"}'
```

</TabItem>
</Tabs>

The check starts at once. `Ready` and `Synced` then say how it went. A paused or deleting composition ignores the request.

## Next steps

- [Pause and resume](./pause-and-resume.md)
