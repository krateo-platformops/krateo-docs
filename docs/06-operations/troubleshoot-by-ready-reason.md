---
title: Troubleshoot by Ready reason
description: Find out why a service isn't ready, from the composition down to the resource that causes it.
sidebar_position: 6
type: how-to
---

Every blueprint and every composition reports its state in `status.conditions`. Each condition has a `reason`, one fixed word, and a `message` that names the resource or setting behind it. Follow them down, and you usually reach the cause in three or four steps.

The examples use the `golden-path` blueprint from the [quickstart](../01-get-started/quickstart.md). For your own, use its kind and names.

## 1. Find what isn't healthy

List the blueprints and compositions that need a look:

```sh
kubectl get compositiondefinitions,compositions -A -o custom-columns='NAMESPACE:.metadata.namespace,KIND:.kind,NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,SYNCED:.status.conditions[?(@.type=="Synced")].status,REASON:.status.conditions[?(@.type=="Ready")].reason' \
  | awk 'NR==1 || $4!="True" || $5!="True"'
```

If only the heading is left, everything is fine. The two conditions answer different questions:

- **Ready:** does it work?
- **Synced:** has Krateo applied the latest change?

Look at both. A paused composition still says `Ready` is `True`, because what's running keeps running. Only `Synced` shows that changes no longer arrive.

In the first minutes after an installation or an upgrade, Krateo's own parts in `krateo-system` can appear here, too, and disappear again by themselves.

Start with the blueprint: `CompositionDefinition` is its kind. If it isn't ready, its compositions can't be created or changed.

## 2. Read the reason and the message

Print all conditions of one object:

```sh
kubectl get goldenpath my-game -n demo-system \
  -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}: {.message}{"\n"}{end}'
```

For a composition that hangs, the output looks like this:

```text
ChartRenderable=True Renderable: chart-inspector rendered the chart against this cluster
RBACComplete=True Applied: every RBAC object derived from the chart was applied
Ready=False Creating: 1 of 4 managed children are not ready: deployments/demo-system/my-game-29424888
Synced=True ReconcileSuccess:
```

Here Krateo has done its part, and one Deployment isn't ready.

## 3. Go to the resource it names

Read the events of the namespace, the newest last. They often name the cause directly:

```sh
kubectl events -n demo-system --types=Warning
```

In this example, the namespace has no room for another pod:

```text
Warning   FailedCreate   ReplicaSet/my-game-29424888-58b54bb4d4   Error creating: pods "…" is forbidden: exceeded quota
```

If there's no event, look at the resource itself. For a Deployment, these are its pods:

```sh
kubectl get pods -n demo-system
```

`ImagePullBackOff` means that the image can't be loaded, `CrashLoopBackOff` that the program ends again and again. `kubectl logs` shows why.

A resource of a cloud provider has conditions of its own. Go back to step 2 with its name: its message holds the cloud's answer. [Give a provider its credentials](../03-clouds/give-a-provider-its-credentials.md) explains the most common ones.

## 4. Fix it where it belongs

Change the composition or the blueprint, not the resource it created: Krateo sets resources back to what the blueprint says. You don't have to restart anything. Krateo tries again by itself, at growing intervals, so give it a few minutes.

Wait until it's ready:

```sh
kubectl wait goldenpath/my-game -n demo-system --for=condition=Ready --timeout=10m
```

## The most common reasons

For a blueprint:

| Reason | What it means | What to do |
|---|---|---|
| `ChartUnreadable` | the chart can't be loaded. The message says `not found` for a version that doesn't exist, and `denied` for a chart that doesn't exist or needs a login | correct the address or version, or give Krateo access to the registry |
| `ValuesSchemaMissing` | the chart has no `values.schema.json`, so Krateo can't build a form and an API from it | add the file to the chart |
| `ControllerNotRunning`, `ControllerRolloutFailed` | the controller for this kind doesn't start | read the events of its pod in `krateo-system` |

For a composition:

| Reason | What it means | What to do |
|---|---|---|
| `Creating` | something isn't ready yet. Normal for the first minutes | if it lasts, go to the resource the message names |
| `InstallFailing` | the installation ends with an error | read the message. Often a value is wrong |
| `Unavailable`, `Degraded` | it worked before, or parts of it still do | go to the resource the message names |
| `ReconcilePaused` | somebody paused it | [resume it](#resume-a-paused-composition) |
| `ReconcileError`, on `Synced` | the latest change couldn't be applied. What was running before keeps running | read the message. Krateo tries again |
| `ValuesSchemaViolation`, on `ChartRenderable` | the values don't fit the blueprint, often after a new version of it | correct the values |
| `TemplateRefused`, on `ChartRenderable` | a template of the chart stopped: a rule refuses the values, or the template has a fault. The message names the file and the line | read that line. Correct the values, or tell the chart's author |
| `GrantRefused`, on `RBACComplete` | the blueprint needs permissions that your platform doesn't allow | ask an administrator |

[Ready reasons, all components](/components/reference/ready-reasons) lists every reason, with what to do.

## Two cases without a reason

**The order is refused at once.** A value that the blueprint doesn't know or allow never becomes a composition. The error names the field:

```text
strict decoding error: unknown field "spec.doesNotExist"
```

This shows the fields and their values:

```sh
kubectl explain goldenpath.spec
```

**A manual change disappears.** That's intended. If you need to change a resource by hand for a moment, pause its composition first:

```sh
kubectl annotate goldenpath my-game -n demo-system krateo.io/paused=true
```

### Resume a paused composition

```sh
kubectl annotate goldenpath my-game -n demo-system krateo.io/paused-
```

Krateo then applies everything that changed in the meantime, and overwrites what you changed by hand.

## Next steps

- [Change a component's values safely](../08-administration/change-a-component-s-values-safely.md)
- [Architecture of Krateo](../08-administration/architecture-of-krateo.md)
