---
title: Steps
description: Show the stages of a process, which ones are done and which one is running.
sidebar_position: 9
type: how-to
---

`Steps` shows the stages of a process: the ones that are done, the one that is running, and the ones still to come. For things that have already happened, with their times, use a [Timeline](./timeline.md).

![The steps Build, Test and Release, side by side. Build is done, Test is the current step, Release hasn't started.](./img/steps.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Steps
metadata:
  name: release-steps
  namespace: widget-demo
spec:
  widgetData:
    current: 1
    items:
      - title: Build
        description: The image is in the registry
      - title: Test
        description: Runs against a copy of the database
      - title: Release
        description: Goes to all customers
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [steps]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: steps
        name: release-steps
        namespace: widget-demo
        verb: GET
'
```

`current` counts from 0, so `1` is the second step. The page marks **Build** with a tick and **Test** with **NOW**. **Release** is gray.

## Fill it from the cluster

Keep the stage in a ConfigMap, where a pipeline can change it:

```sh {27-29,31,39-41}
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: orders-release
  namespace: widget-demo
data:
  stage: test
---
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: steps-release
  namespace: widget-demo
spec:
  api:
    - name: release
      path: /api/v1/namespaces/widget-demo/configmaps/orders-release
      filter: .release.data
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Steps
metadata:
  name: release-steps
  namespace: widget-demo
spec:
  apiRef:
    name: steps-release
    namespace: widget-demo
  widgetData:
    current: 0
    items:
      - title: Build
        description: The image is in the registry
      - title: Test
        description: Runs against a copy of the database
      - title: Release
        description: Goes to all customers
  widgetDataTemplate:
    - forPath: current
      expression: "${ {build: 0, test: 1, release: 2}[.release.stage] }"
EOF
```

`.release` is the data of the ConfigMap, which the RESTAction returned. The expression looks up the number of its `stage`. Move the release on, and the page follows:

```sh
kubectl patch configmap orders-release -n widget-demo --type merge -p '{"data": {"stage": "release"}}'
```

## Fields

| Field | What it does |
|---|---|
| `items` | The steps, in order. Required. |
| `items[].title` | The name of the step. Required. |
| `items[].description` | The text under the name |
| `items[].status` | The state of this step, whatever `current` says: `finish`, `process`, `error` or `wait` |
| `items[].who` | Who acts in this step, written next to its number: **STEP 2 · PLATFORM TEAM** |
| `items[].time` | A time to show after the description: `{value: "2026-12-01T10:00:00Z"}` shows "4 weeks ago" |
| `items[].link` | A link under the description, with a `label` and the page to open in `navigateTo` |
| `current` | The number of the current step, counted from 0. The steps before it are done. |
| `status` | `error` marks the current step as failed |
| `orientation` | `horizontal` or `vertical`. By default, the steps are side by side if there's room, and one below the other if not. |
| `percent` | How far the current step is, from 0 to 100. Only for steps that have a title and nothing else: the bar of the step fills up. |
