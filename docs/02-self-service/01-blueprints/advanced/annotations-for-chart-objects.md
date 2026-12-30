---
title: Annotations for chart objects
description: Two annotations that a chart sets on its own objects. One gives a slow rollout more time, the other keeps an object until the pre-delete hooks have run.
sidebar_position: 6
type: how-to
---

These annotations are for the author of a chart. You set them in the chart's templates, on the object that needs them, and they apply to every composition of the blueprint.

## Give a slow rollout more time

A composition turns `Ready=False`, with the reason `Unavailable`, when a rollout has failed. For a StatefulSet, a DaemonSet or a ReplicaSet, that's when it makes no progress for 600 seconds.

An app that needs longer to start can ask for more time with `krateo.io/progress-deadline-seconds`:

```yaml title="templates/statefulset.yaml"
metadata:
  name: {{ .Values.global.compositionName }}-db
  annotations:
    krateo.io/progress-deadline-seconds: "1800"
```

The value is a positive number of seconds. Any other value is ignored, and the default applies.

On a Deployment the annotation has no effect, because Kubernetes has a field for it: set `spec.progressDeadlineSeconds` instead.

## Keep an object for the pre-delete hooks

A chart with a `pre-delete` hook may need another object while the hook runs, for example a Secret that the hook's Job reads. If that object carries a finalizer, it's already gone by then: when a composition is deleted, Krateo first deletes the objects of its release that carry finalizers, and only then runs `helm uninstall`.

Mark the object with `krateo.io/teardown: with-release`:

```yaml title="templates/externalsecret.yaml"
metadata:
  name: {{ .Values.global.compositionName }}-db
  annotations:
    krateo.io/teardown: with-release
```

Krateo leaves it alone, and Helm deletes it with the rest of the release, after the pre-delete hooks. `with-release` is the only value. Any other value is ignored.

<details>
<summary>Why Krateo deletes objects with finalizers first</summary>

A finalizer usually means that another controller still has to clean up outside the cluster, for example to remove a repository or a virtual machine. `helm uninstall` alone deletes custom resources last, after the Secrets they may need. A provider that must sign in to remove a repository would then find its credentials already gone, and the resource would be stuck with its finalizer.

</details>
