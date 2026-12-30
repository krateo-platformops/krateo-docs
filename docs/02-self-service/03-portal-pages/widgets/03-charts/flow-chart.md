---
title: FlowChart
description: Draw steps or resources as boxes, with arrows that show what comes from what.
sidebar_position: 4
type: how-to
---

A `FlowChart` draws a graph: boxes with arrows between them. Use it when some boxes have several arrows in or out, such as the steps of a release or the resources of an application. For steps in a single line, use [Steps](../02-data/steps.md).

![A graph of a release: an arrow from build to tests and to scan, and from both of them to production](./img/flow-chart.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: FlowChart
metadata:
  name: release-steps
  namespace: widget-demo
spec:
  widgetData:
    variant: architecture
    data:
      - uid: build
        kind: Build
        name: build
        state: done
        detail: Image shop:2.4
      - uid: tests
        kind: Check
        name: tests
        state: done
        detail: 212 tests passed
        parentRefs:
          - uid: build
      - uid: scan
        kind: Check
        name: scan
        state: waiting
        detail: Looking for vulnerabilities
        parentRefs:
          - uid: build
      - uid: production
        kind: Deploy
        name: production
        state: withheld
        parentRefs:
          - uid: tests
          - uid: scan
EOF
```

`data` is a list of records, one for each box:

- `uid` identifies the box. It can be any text that no other box uses.
- `parentRefs` lists the boxes that have an arrow to this one, by their `uid`. Here `production` comes after `tests` and `scan`.
- `kind`, `name` and `detail` are the three lines of text in the box.
- `state` sets how the box looks: `done` is a plain box, `waiting` has a colored border, and `withheld` is dashed and gray, for a step that hasn't started. Without a `state`, the box is dashed too.

Put the chart on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [flowcharts]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: flowcharts
        name: release-steps
        namespace: widget-demo
        verb: GET
'
```

The page shows the four boxes from left to right. The chart works out their positions from the arrows.

## Fill it from the cluster

A `FlowChart` can also show Kubernetes objects and their owners. Kubernetes creates some objects on behalf of others: for each Service, it creates an EndpointSlice, the list of pods behind the Service. Create two Services:

```sh
kubectl create service clusterip shop -n widget-demo --tcp=80:8080
kubectl create service clusterip payments -n widget-demo --tcp=80:8080
```

The RESTAction lists both kinds of object. The final filter, the one next to `api`, then joins the two lists and turns every object into a record:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: flowchart-services
  namespace: widget-demo
spec:
  api:
    - name: services
      path: /api/v1/namespaces/widget-demo/services
      filter: |
        [.services.items[] | . + {kind: "Service"}]
    - name: slices
      path: /apis/discovery.k8s.io/v1/namespaces/widget-demo/endpointslices
      filter: |
        [.slices.items[] | . + {kind: "EndpointSlice"}]
  filter: |
    {
      objects: [ (.services + .slices)[] | {
        uid: .metadata.uid,
        kind: .kind,
        name: .metadata.name,
        date: .metadata.creationTimestamp,
        icon: {name: "fa-network-wired", color: "blue"},
        statusIcon: (
          if .kind == "EndpointSlice" and (.endpoints | length) == 0
          then {name: "fa-exclamation", color: "red", message: "No pods"}
          else {name: "fa-check", color: "green", message: "OK"}
          end),
        parentRefs: [ .metadata.ownerReferences[]? | {uid: .uid} ]
      } ]
    }
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: FlowChart
metadata:
  name: service-endpoints
  namespace: widget-demo
spec:
  apiRef:
    name: flowchart-services
    namespace: widget-demo
  widgetData:
    data: []
  widgetDataTemplate:
    - forPath: data
      expression: ${ .objects }
EOF
```

`.objects` is the list that the RESTAction built. Every Kubernetes object has a `metadata.uid`, and an object that belongs to another one names its owner in `metadata.ownerReferences`. The filter copies only the `uid` of the owner, because the portal refuses fields that the chart doesn't know.

This chart has no `variant`, so its boxes are larger. They have an `icon`, a `statusIcon` and the age of the object, which comes from `date`. Show the chart on the demo page instead of the first one:

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: flowcharts
        name: service-endpoints
        namespace: widget-demo
        verb: GET
'
```

![Two Services, each with an arrow to its EndpointSlice. The EndpointSlices have a red mark.](./img/flow-chart-objects.png)

The red mark says that no pods run behind the Services. Point at it to read **No pods**.

## Fields

`data`, `variant`, `direction` and `density` belong to the chart. The other fields belong to a record in `data`.

| Field | What it does |
|---|---|
| `data` | The records to draw, one for each box. Required. |
| `variant` | `architecture` draws small boxes with a `state`. Without it, the boxes are larger and have icons. |
| `direction` | `TB` draws from top to bottom. Only with `variant: architecture`. |
| `density` | `compact` draws smaller boxes that leave out the `kind`. The chart also does this by itself when the page is too narrow. Only with `variant: architecture`. |
| `uid` | Identifies the box. Required. |
| `kind`, `name` | The texts in the box. Required. |
| `parentRefs` | The boxes with an arrow to this one, each as `{uid: build}`. They must be in `data` too. With `inferred: true` beside the `uid`, the arrow is dashed. |
| `state`, `detail` | The look of the box, and a line of text under the name. Only with `variant: architecture`. |
| `icon`, `statusIcon` | The two icons, each with a [Font Awesome](https://fontawesome.com/search?o=r&m=free) `name`, a `color`, and a `message` to show when the user points at it. Only without `variant`. |
| `date`, `namespace`, `version` | More facts about the object. `date` is shown as an age, such as "3 weeks". Only without `variant`. |
