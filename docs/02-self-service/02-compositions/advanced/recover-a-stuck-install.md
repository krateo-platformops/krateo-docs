---
title: Recover a stuck install
description: What Krateo does when a composition's Helm install fails or is interrupted, and what to do when it needs you.
sidebar_position: 2
type: how-to
---

The install or upgrade of a composition's Helm release can fail, or stop halfway, for example when the controller's pod restarts in the middle of it. Krateo recovers most of these cases by itself. The reason of the composition's `Ready` says whether it needs you:

| Reason | What happened | What to do |
|---|---|---|
| `HelmOperationInProgress` | The release is being installed, upgraded or uninstalled. | Wait |
| `PendingHelmOperation` | An operation [stopped halfway](#an-operation-that-stopped-halfway). | Wait |
| `InstallFailing` | [The first install failed](#a-first-install-that-fails) three times in a row. | Fix the chart or the values |
| `HooksMayNotHaveRun` | Some hooks of the chart may not have run. | [Check the hooks](#check-the-hooks) |

An install can take long: each hook and each wait gets 15 minutes.

## An operation that stopped halfway

While Helm works on a release, it marks the release with a pending state: `pending-install`, `pending-upgrade` or `pending-rollback`. If the process stops in the middle, the release keeps that state, and Helm refuses every later operation on it: the release is stuck.

Krateo waits up to 16 minutes, then rolls the release back once. It doesn't wait if the pod that started the operation is gone.

If it was the first install that stopped, there is nothing to go back to. Krateo then installs the release again, with every install hook, up to three times.

## A first install that fails

If the first install fails, Krateo installs the release again, with every install hook. The first retry comes after 1 second, and the wait doubles after each failure, up to 1 minute between attempts. There is no limit on attempts.

`InstallFailing` appears after the third failure in a row, because the cause is then unlikely to go away by itself. Read the message, which names the attempts and the last error, then fix the chart or the values. Krateo keeps trying, and the next attempt that succeeds clears it.

Each new attempt also records an event, `FailedInstallRetried` or `InterruptedInstallRetried`:

```sh
kubectl -n demo-system events --for goldenpath/my-game
```

## Check the hooks

A Helm hook is a Job or another object that a chart runs at a moment of the install, for example to create a database before the app starts. If an operation stopped halfway, some hooks may not have run, and in some cases Krateo can't simply run the operation again:

- An interrupted first install wasn't installed again, because it reached three attempts, because [retries are turned off](#turn-off-automatic-retries), or because the [management policy](./management-and-deletion-policies.md) withholds `create`.
- A first install that never deployed was rolled back to itself, which clears the stuck state but runs no install hooks.

Krateo then sets the annotation `krateo.io/hooks-unverified` on the composition. While it's there, `Ready` reads `False`, with the reason `HooksMayNotHaveRun`. To clear it:

1. Find out what the chart's hooks should have done, and check that it's done. For example, check that the database exists.
2. If something is missing, do it by hand, or run the hook's Job again.
3. Remove the annotation:

   ```sh
   kubectl -n demo-system annotate goldenpath my-game krateo.io/hooks-unverified-
   ```

Krateo checks the composition again at once. A later successful upgrade also removes the annotation, but not the one Krateo runs in place of the retry.

## Turn off automatic retries

Each retry of a first install runs the chart's install hooks again. If the hooks aren't safe to run twice, for example a Job that would create a second copy of something, turn the retries off. Set the annotation on the blueprint, for all its compositions:

```sh
kubectl -n demo-system annotate compositiondefinition golden-path \
  krateo.io/interrupted-install-recovery=manual
```

Or set it on one composition:

```sh
kubectl -n demo-system annotate goldenpath my-game \
  krateo.io/interrupted-install-recovery=manual
```

Any value of the annotation turns the retries off, not only `manual`. Krateo then doesn't run the install hooks again, and the composition waits with `HooksMayNotHaveRun` until you [check the hooks](#check-the-hooks). But it doesn't leave the release alone:

- **An install that was interrupted at its first attempt** is rolled back to itself. This keeps what it created.
- **An install that failed**, or a later attempt that was interrupted, is upgraded to the composition's values. This runs the chart's upgrade hooks, not its install hooks.

:::warning
That upgrade can delete an object that the first attempt created and that the current values no longer contain, even if something else uses this object by now. So don't change values that rename objects while a composition waits.
:::

## Next steps

- [Tune the controller](../../01-blueprints/advanced/tune-the-controller.md): a longer Helm timeout for a blueprint whose hooks take more than 15 minutes
- [Ready reasons](/components/reference/ready-reasons): every reason, with what clears it
