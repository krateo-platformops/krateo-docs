---
title: Progress
description: Show how much of something is done or used, as a bar, a circle or a bar in colored parts.
sidebar_position: 7
type: how-to
---

A `Progress` shows a percentage as a bar or a circle: how far a migration is, or how much of a quota is used.

![A bar filled to 50 percent, with the text 2 of 4 tasks done under it](./img/progress.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Progress
metadata:
  name: release-progress
  namespace: widget-demo
spec:
  widgetData:
    percent: 25
    label: 1 of 4 tasks done
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [progresses]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: progresses
        name: release-progress
        namespace: widget-demo
        verb: GET
'
```

The page shows a bar that is a quarter full, with **25%** at its end and the label under it.

## Fill it from the cluster

In this example, a ConfigMap holds the tasks of a release. The RESTAction returns them, and the widget computes the percentage and the label:

```sh {23-25,27-36}
kubectl create configmap progress-tasks -n widget-demo \
  --from-literal=tests=done --from-literal=docs=done \
  --from-literal=security-review=open --from-literal=announcement=open

kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: progress-release
  namespace: widget-demo
spec:
  api:
    - name: tasks
      path: /api/v1/namespaces/widget-demo/configmaps/progress-tasks
      filter: "[.tasks.data[]]"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Progress
metadata:
  name: release-progress
  namespace: widget-demo
spec:
  apiRef:
    name: progress-release
    namespace: widget-demo
  widgetData:
    percent: 0
    label: ""
  widgetDataTemplate:
    - forPath: percent
      expression: >
        ${ (.tasks | map(select(. == "done")) | length) * 100 / (.tasks | length)
           | floor }
    - forPath: label
      expression: >
        ${ "\(.tasks | map(select(. == "done")) | length) of \(.tasks | length) tasks done" }
EOF
```

`.tasks` is the list that the RESTAction returned, here the words `done` and `open`, two of each. `select` keeps the tasks that are done, and `length` counts them. `floor` rounds down, because `percent` must be a whole number.

Finish a task, and the bar grows to 75% without a reload:

```sh
kubectl patch configmap progress-tasks -n widget-demo --type merge \
  -p '{"data": {"security-review": "done"}}'
```

## Show several states in one bar

`segments` draws a bar in colored parts, with a legend under it. The widget then ignores `percent`:

```sh {9-12}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Progress
metadata:
  name: release-progress
  namespace: widget-demo
spec:
  widgetData:
    segments:
      - {percent: 50, color: green, label: 2 done}
      - {percent: 25, color: orange, label: 1 in review}
      - {percent: 25, color: gray, label: 1 open}
EOF
```

![A bar in three parts, green, orange and gray, with a legend under it](./img/progress-segments.png)

## Fields

| Field | What it does |
|---|---|
| `percent` | How full the bar is, a whole number from 0 to 100 |
| `label`, `description` | A line of text under the bar, and a gray line under that |
| `type` | `line` by default. `circle` draws a circle, and `dashboard` a circle that is open at the bottom. |
| `strokeColor` | The color of the bar and the label, by name, such as `green`, `orange` or `red` |
| `status` | `success` shows a check mark instead of the number, `exception` a red bar and a cross, and `active` a light that moves along the bar. At 100%, the check mark comes by itself. |
| `showInfo` | `false` hides the number at the end of the bar |
| `segments` | The parts of the bar. Each has a `percent`, a `color` and a `label`, all required. |
