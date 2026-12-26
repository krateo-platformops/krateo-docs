---
title: Recover a stuck install
description: What Krateo does when a composition's Helm install fails or is interrupted, when it needs you, and how to set a rollout deadline for a chart's StatefulSets and DaemonSets.
sidebar_position: 2
type: how-to
---

The install or upgrade of a composition's Helm release can fail, or stop halfway, for example when the controller's pod restarts in the middle of it. Krateo recovers most of these cases by itself. This page explains what it does, and what to do when it asks you to check.

## What Krateo recovers by itself

While Helm works on a release, it marks the release with a pending state: `pending-install`, `pending-upgrade` or `pending-rollback`. Helm refuses any other operation on a release in a pending state. When the operation ends, the state becomes `deployed` or `failed`. But if the process running it stops in the middle, the release keeps its pending state, and Helm refuses every later operation on it: the release is stuck.

| What happened | What Krateo does | What you see |
|---|---|---|
| The composition's release is being installed or upgraded | Waits. Each hook and each wait gets 15 minutes. | `Ready=False`, `HelmOperationInProgress` |
| The release is stuck in a pending state, as described above | Waits up to 16 minutes, then rolls the release back once. It doesn't wait if the pod that started the operation is gone. | `Ready=False`, `PendingHelmOperation` |
| The first install failed | Installs the release again, with every install hook. The first retry comes after 1 second, and the wait doubles after each failure, up to 1 minute between attempts. There is no limit on attempts | From the third failed attempt, `Ready=False`, `InstallFailing` |
| The first install was interrupted | Installs the release again, with every install hook, up to three times | An `InterruptedInstallRetried` event for each attempt |

Each new attempt also records an event, `FailedInstallRetried` or `InterruptedInstallRetried`:

```sh
kubectl -n demo-system events --for goldenpath/my-game
```

`InstallFailing` means the install failed three times in a row, so its cause is unlikely to go away by itself. Read the message, which names the attempts and the last error, then fix the chart or the values. Krateo keeps trying, and the next attempt that succeeds clears it.

## When Krateo asks you to check the hooks

A Helm hook is a Job or another object that a chart runs at a moment of the install, for example to create a database before the app starts. If an operation stopped halfway, some hooks may not have run. In some of those cases Krateo can't simply run the operation again, so it marks the composition with the annotation `krateo.io/hooks-unverified`, whose value is when it was set. While the annotation is there, `Ready` reads `False`, with the reason `HooksMayNotHaveRun`. That happens when:

- an interrupted first install wasn't installed again, because it reached three attempts, because retries are turned off (see below), or because the [management policy](./management-and-deletion-policies.md) withholds `create`;
- a first install that never deployed was rolled back to itself, which clears the stuck state but runs no install hooks.

To clear it:

1. Find out what the chart's hooks should have done, and check that it's done. For example, check that the database exists.
2. If something is missing, do it by hand, or run the hook's Job again.
3. Remove the annotation:

   ```sh
   kubectl -n demo-system annotate goldenpath my-game krateo.io/hooks-unverified-
   ```

Krateo checks the composition again at once. A later successful upgrade also removes the annotation, but not the one Krateo runs in place of the retry.

## Turn off automatic retries

When a composition's first install fails or is interrupted, Krateo installs its release again, as described above, and so runs the chart's install hooks again. If the hooks aren't safe to run twice, for example a Job that would create a second copy of something, turn these retries off. Set the annotation on the blueprint, for all its compositions:

```sh
kubectl -n demo-system annotate compositiondefinition golden-path krateo.io/interrupted-install-recovery=manual
```

Or set it on one composition:

```sh
kubectl -n demo-system annotate goldenpath my-game krateo.io/interrupted-install-recovery=manual
```

Any value of the annotation turns the retries off, not only `manual`. Krateo then doesn't run the install hooks again, and the composition waits with `HooksMayNotHaveRun` until you follow the steps above. But it doesn't leave the release alone:

- **An install that was interrupted at its first attempt** is rolled back to itself. This keeps what it created.
- **An install that failed**, or a later attempt that was interrupted, is upgraded to the composition's values. This runs the chart's upgrade hooks, not its install hooks.

:::warning
That upgrade can delete an object that the first attempt created and that the current values no longer contain, even if something else uses this object by now. So don't change values that rename objects while a composition waits.
:::

## Set a rollout deadline for a chart's StatefulSets and DaemonSets

This applies to the StatefulSets, DaemonSets and ReplicaSets that a chart's templates create. A Deployment says when its rollout has failed: after `spec.progressDeadlineSeconds` without progress, Kubernetes marks it, and the composition turns `Unavailable`. StatefulSets, DaemonSets and ReplicaSets have no such field, so Krateo gives them one: if their rollout makes no progress for 600 seconds, the composition reads `Ready=False`, with the reason `Unavailable`.

To change the deadline for one of them, set the annotation `krateo.io/progress-deadline-seconds` in the chart, to a positive number of seconds:

```yaml title="templates/statefulset.yaml"
metadata:
  name: {{ .Values.global.compositionName }}-db
  annotations:
    krateo.io/progress-deadline-seconds: "1800"
```

Any other value is ignored, and the default applies. On a Deployment the annotation has no effect: set its own `spec.progressDeadlineSeconds` instead.

## Related

- [Tune the controller](../../01-blueprints/advanced/tune-the-controller.md): a longer Helm timeout for a blueprint whose hooks take more than 15 minutes
- [Ready reasons](/components/reference/ready-reasons): every reason, with what clears it
