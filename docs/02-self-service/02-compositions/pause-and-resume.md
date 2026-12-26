---
title: Pause and resume
description: Stop Krateo from changing a composition for a while, either at once with krateo.io/paused or after one more upgrade with krateo.io/gracefully-paused.
sidebar_position: 3
type: how-to
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

Krateo keeps every composition in the state it declares: it applies changes to the `spec` and sets back what drifts. Sometimes you need it to stop for a while, for example during maintenance, while you change an object by hand, or while you move data.

There are two ways to pause a composition:

| | `krateo.io/paused` | `krateo.io/gracefully-paused` |
|---|---|---|
| When it stops | At once | After one more upgrade |
| What the chart sees | Nothing | `global.gracefullyPaused` is `"true"` in the last upgrade |
| Use it to | Freeze the composition as it is, for example for maintenance | Let the chart wind down first, for example scale to zero |

Both annotations take `"true"`. Any other value means not paused. While a composition is paused, its `Ready` stays `True`: a pause is a choice, not a failure. Its `Synced` turns `False`, because nothing is keeping it in step.

## Pause at once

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

From then on, Krateo doesn't touch the composition:

- Changes to its `spec` aren't applied.
- What drifts isn't set back.
- A delete waits: the composition stays in `Terminating` until you resume it.

Its conditions read:

```
Ready=True ReconcilePaused
Synced=False ReconcilePaused
```

### Resume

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

## Pause gracefully

A graceful pause lets the chart prepare before Krateo stops. A chart can read the value `global.gracefullyPaused` to wind down, for example by scaling its workloads to zero:

```yaml title="templates/deployment.yaml"
{{- $paused := eq (dig "gracefullyPaused" "false" (.Values.global | default dict)) "true" }}
spec:
  replicas: {{ if $paused }}0{{ else }}{{ .Values.replicas }}{{ end }}
```

The value is the string `"true"` or `"false"`, not a boolean, so compare it as a string. `dig` reads it safely when the chart is installed without Krateo, where `global` may not exist.

To request a graceful pause:

```sh
kubectl -n demo-system annotate goldenpath my-game krateo.io/gracefully-paused=true
```

Setting the annotation is itself a change: Krateo runs one more upgrade with `global.gracefullyPaused` set to `"true"`, and the pause is in effect after it. A chart that doesn't read the value stays as it is. Until the upgrade is done, `Synced` says that the pause is pending:

```
Synced=False GracefulPausePending
```

The upgrade also applies any other change waiting in the `spec`. When it's done, the pause is in effect. Krateo records the time in the annotation `krateo.io/gracefully-paused-time`, and the conditions read:

```
Ready=True ReconcileGracefullyPaused
Synced=False ReconcileGracefullyPaused
```

If you change the `spec` while the composition is gracefully paused, the change waits. `Ready` turns `Unknown`, with the reason `ReconcileGracefullyPaused` and a message that a change is pending.

Don't delete a gracefully paused composition. Resume it first, so that Krateo can uninstall the release.

### Resume

```sh
kubectl -n demo-system annotate goldenpath my-game krateo.io/gracefully-paused-
```

Krateo runs `helm upgrade` again, with `global.gracefullyPaused` set to `"false"` and any change that waited. Until that check has judged the composition, `Ready` and `Synced` read `Unknown`, with the reason `NotObserved`.
