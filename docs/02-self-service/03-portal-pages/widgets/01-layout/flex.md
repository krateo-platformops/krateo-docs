---
title: Flex
description: Put widgets next to each other or below each other. Every page of the portal is a Flex.
sidebar_position: 1
type: how-to
---

A `Flex` puts widgets in a line, next to each other or below each other, and each widget keeps its own size. Every page is a `Flex` too: the [demo page](../index.md#set-up-the-demo-page) is one with `vertical: true`. For columns with fixed widths, use a [Row](./row.md).

![Three figures next to each other: 4 clusters, 12 teams and 37 databases](./img/flex.png)

## Create it

Three [Statistic](../02-data/statistic.md) widgets, and the `Flex` that lines them up:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Statistic
metadata:
  name: cluster-count
  namespace: widget-demo
spec:
  widgetData:
    title: Clusters
    value: 4
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Statistic
metadata:
  name: team-count
  namespace: widget-demo
spec:
  widgetData:
    title: Teams
    value: 12
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Statistic
metadata:
  name: database-count
  namespace: widget-demo
spec:
  widgetData:
    title: Databases
    value: 37
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: platform-figures
  namespace: widget-demo
spec:
  widgetData:
    allowedResources: [statistics]
    gap: 48
    wrap: true
    items:
      - resourceRefId: clusters
      - resourceRefId: teams
      - resourceRefId: databases
  resourcesRefs:
    items:
      - id: clusters
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: statistics
        name: cluster-count
        namespace: widget-demo
        verb: GET
      - id: teams
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: statistics
        name: team-count
        namespace: widget-demo
        verb: GET
      - id: databases
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: statistics
        name: database-count
        namespace: widget-demo
        verb: GET
EOF
```

Put it on the demo page:

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [flexes]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: flexes
        name: platform-figures
        namespace: widget-demo
        verb: GET
'
```

The figures stand next to each other, 48 pixels apart. The order comes from `items`. With `wrap: true`, the ones that don't fit in a narrow window go to a second line.

## Spread the widgets out

`justify` says what to do with the space that's left over. Apply the `Flex` again with `space-between`, which moves the first widget to the left edge and the last one to the right edge:

```sh {12}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: platform-figures
  namespace: widget-demo
spec:
  widgetData:
    allowedResources: [statistics]
    gap: 48
    wrap: true
    justify: space-between
    items:
      - resourceRefId: clusters
      - resourceRefId: teams
      - resourceRefId: databases
  resourcesRefs:
    items:
      - id: clusters
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: statistics
        name: cluster-count
        namespace: widget-demo
        verb: GET
      - id: teams
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: statistics
        name: team-count
        namespace: widget-demo
        verb: GET
      - id: databases
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: statistics
        name: database-count
        namespace: widget-demo
        verb: GET
EOF
```

![The same three figures spread over the width of the page](./img/flex-justify.png)

This is also how to put a title on the left of a line and a button on the right.

## Fields

| Field | What it does |
|---|---|
| `items` | The widgets to show, in order. Each `resourceRefId` is an `id` from `resourcesRefs`. Required. |
| `allowedResources` | The kinds of widget inside, as plural names such as `statistics`. Required. |
| `vertical` | `true` puts the widgets below each other. By default they are next to each other. |
| `gap` | The space between the widgets: `small` (4 pixels), `middle` (8), `large` (16) or a number of pixels. By default there is none. |
| `wrap` | `true` lets widgets that don't fit continue on the next line |
| `justify` | Where the widgets go along the line: `flex-start` (default), `center`, `flex-end`, `space-between`, `space-around` or `space-evenly` |
| `align` | Where they go across the line: `stretch` (default) makes them all as tall as the tallest one, `center` lines up their middles. Also `flex-start`, `flex-end` and `baseline`. |
| `hidden` | `true` leaves the whole `Flex` out of the page. Compute it with `widgetDataTemplate` to show a section only when there is something in it. |
