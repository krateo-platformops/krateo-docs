---
title: Pause and resume
description: Stop Krateo from changing a composition for a while with krateo.io/paused, or pass the pause on to the operators behind its resources with krateo.io/gracefully-paused.
sidebar_position: 4
type: how-to
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

Krateo keeps every composition in the state it declares: it applies changes to the `spec` and sets back what drifts. Sometimes you need it to stop for a while, for example during maintenance, or while you change an object by hand.

The examples use `my-game` from the [Quickstart](../../01-get-started/quickstart.md). If you deleted it, [create it again](./create-modify-and-delete-a-composition.md#create-a-composition).

## Pause a composition

<Tabs groupId="quickstart-way">
<TabItem value="portal" label="Portal" default>

On the composition's page, open **More actions**, select **Pause** and confirm.

</TabItem>
<TabItem value="kubectl" label="kubectl">

```sh
kubectl -n demo-system annotate goldenpath my-game krateo.io/paused=true
```

</TabItem>
</Tabs>

Krateo stops at once. From then on, it doesn't touch the composition:

- Changes to its `spec` aren't applied.
- What drifts isn't set back.
- A delete waits: the composition stays in `Terminating` until you resume it.

Its conditions read:

```
Ready=True ReconcilePaused
Synced=False ReconcilePaused
```

`Ready` stays `True`, because a pause is a choice, not a failure. `Synced` is `False`, because nothing keeps the composition in step.

If you change the `spec` now, `Ready` turns `Unknown`, with a message that Krateo applies the change when you resume the composition.

## Resume a composition

<Tabs groupId="quickstart-way">
<TabItem value="portal" label="Portal" default>

On the composition's page, open **More actions**, select **Resume** and confirm.

</TabItem>
<TabItem value="kubectl" label="kubectl">

```sh
kubectl -n demo-system annotate goldenpath my-game krateo.io/paused-
```

The `-` after the key removes the annotation. Setting it to `"false"` works too.

</TabItem>
</Tabs>

Krateo checks the composition again at once. It applies the changes made while it was paused, and sets back what drifted.

## Pause the operators behind it too

Some blueprints leave work to another operator. For example, a chart can create its database as a `Cluster` of [CloudNativePG](https://cloudnative-pg.io/), and the operator of CloudNativePG then runs that database. A pause stops only Krateo. The operator doesn't know about it, and goes on working on the database.

A **graceful pause** passes the pause on. Before Krateo stops, it runs one more upgrade, with the value `global.gracefullyPaused` set to `"true"`. The chart turns this value into what its operator understands as a pause.

### Prepare the chart

CloudNativePG stops working on a `Cluster` that has the annotation [`cnpg.io/reconciliationLoop: disabled`](https://cloudnative-pg.io/docs/current/failure_modes/#disabling-reconciliation). This template sets it while the composition is paused:

```yaml title="templates/database.yaml" {5-8}
apiVersion: postgresql.cnpg.io/v1
kind: Cluster
metadata:
  name: {{ .Release.Name }}-db
  {{- if eq (dig "gracefullyPaused" "false" (.Values.global | default dict)) "true" }}
  annotations:
    cnpg.io/reconciliationLoop: disabled
  {{- end }}
spec:
  instances: 3
  storage:
    size: 1Gi
```

To see what the chart creates during a graceful pause, render it with the value. This is the output for a chart that contains only this template:

```sh
helm template my-app ./my-app --set-string global.gracefullyPaused=true
```

```yaml {7-8}
---
# Source: my-app/templates/database.yaml
apiVersion: postgresql.cnpg.io/v1
kind: Cluster
metadata:
  name: my-app-db
  annotations:
    cnpg.io/reconciliationLoop: disabled
spec:
  instances: 3
  storage:
    size: 1Gi
```

- Without a pause, the value is `"false"`, and the annotation isn't there.
- The value is a string, not a boolean, so the template compares it with `"true"`, and the command uses `--set-string`.
- `dig` returns `"false"` if there is no `global`, so the chart also installs without Krateo.

With this annotation, the database keeps running, but CloudNativePG doesn't repair it or fail over to another instance until you resume the composition. That's why CloudNativePG recommends it only for emergencies. To stop the database instead, and keep its volumes, set the annotation [`cnpg.io/hibernation: "on"`](https://cloudnative-pg.io/docs/current/declarative_hibernation/) in the same place.

### Pause gracefully

Set `krateo.io/gracefully-paused` instead of `krateo.io/paused`:

```sh
kubectl -n demo-system annotate goldenpath my-game krateo.io/gracefully-paused=true
```

Until the upgrade is done, `Synced` says that the pause is pending:

```
Synced=False GracefulPausePending
```

The upgrade also applies any other change waiting in the `spec`. When it's done, the pause is in effect, and the conditions read:

```
Ready=True ReconcileGracefullyPaused
Synced=False ReconcileGracefullyPaused
```

If the chart doesn't read the value, as in `my-game`, the upgrade changes none of its objects, and only Krateo pauses.

If you change the `spec` now, the change waits. `Ready` turns `Unknown`, with the reason `ReconcileGracefullyPaused` and a message that a change is pending.

Don't delete a gracefully paused composition. Resume it first, so that Krateo can uninstall the release.

### Resume after a graceful pause

```sh
kubectl -n demo-system annotate goldenpath my-game krateo.io/gracefully-paused-
```

Krateo runs `helm upgrade` again, with `global.gracefullyPaused` set to `"false"` and any change that waited. The chart no longer sets the operator's annotation, so the operator goes back to work too. While the upgrade runs, `Ready` reads `False`, with the reason `HelmOperationInProgress`.

## Next steps

- [Fields of a composition](./composition-fields.md)
