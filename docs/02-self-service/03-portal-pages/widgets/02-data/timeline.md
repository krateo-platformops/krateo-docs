---
title: Timeline
description: Show what happened in order, such as the events of a database, with the time of each.
sidebar_position: 8
type: how-to
---

A `Timeline` shows a list of events in order, each with a time and a text. Use it for history, such as what happened to a database today. For the stages of a process that isn't finished yet, use [Steps](./steps.md).

![A timeline with three events of a database, each with its time: a backup, a slow query with an orange dot, and an upgrade](./img/timeline.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Timeline
metadata:
  name: database-history
  namespace: widget-demo
spec:
  widgetData:
    titleSpan: 3
    items:
      - title: "01:04"
        content: The nightly backup took 4 minutes
      - title: "09:30"
        content: A query on the orders table took 12 seconds
        color: orange
      - title: "11:15"
        content: Upgraded to PostgreSQL 17
        color: green
        icon: fa-check
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [timelines]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: timelines
        name: database-history
        namespace: widget-demo
        verb: GET
'
```

The events are in the order of the manifest, with the times in a column on the left.

## Fill it from the cluster

Kubernetes records what happens to an object as Events, which are objects themselves. Usually, controllers write them. Here, create two by hand, about a database called `orders-db`:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Event
metadata:
  name: orders-db-backup
  namespace: widget-demo
involvedObject: {kind: ConfigMap, name: orders-db, namespace: widget-demo}
type: Normal
reason: BackupCompleted
message: The nightly backup took 4 minutes
lastTimestamp: "2026-03-02T01:04:00Z"
---
apiVersion: v1
kind: Event
metadata:
  name: orders-db-slow-query
  namespace: widget-demo
involvedObject: {kind: ConfigMap, name: orders-db, namespace: widget-demo}
type: Warning
reason: SlowQuery
message: A query on the orders table took 12 seconds
lastTimestamp: "2026-03-02T09:30:00Z"
EOF
```

This RESTAction lists the Events in the namespace and keeps those of `orders-db`, oldest first. The widget shows them:

```sh {21-23,26-34}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: timeline-events
  namespace: widget-demo
spec:
  api:
    - name: events
      path: /api/v1/namespaces/widget-demo/events
      filter: >
        [ .events.items[] | select(.involvedObject.name == "orders-db")
        | {type, reason, message, time: .lastTimestamp} ] | sort_by(.time)
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Timeline
metadata:
  name: database-history
  namespace: widget-demo
spec:
  apiRef:
    name: timeline-events
    namespace: widget-demo
  widgetData:
    titleSpan: 3
    items: []
  widgetDataTemplate:
    - forPath: items
      expression: >
        ${ [ .events[] | {
          title: .time[11:16],
          content: (.reason + ": " + .message),
          color: (if .type == "Warning" then "orange" else "blue" end)
        } ] }
EOF
```

`.events` is the list that the RESTAction returned, and the expression turns each Event into one item. `.time[11:16]` takes the hours and minutes out of a time such as `2026-03-02T09:30:00Z`. Kubernetes writes times in UTC, so the page shows UTC too.

Record another Event, and it appears at the end without a reload:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Event
metadata:
  name: orders-db-upgrade
  namespace: widget-demo
involvedObject: {kind: ConfigMap, name: orders-db, namespace: widget-demo}
type: Normal
reason: Upgraded
message: PostgreSQL 16 is now PostgreSQL 17
lastTimestamp: "2026-03-02T11:15:00Z"
EOF
```

By default, Kubernetes deletes an Event after an hour. The timeline then no longer shows it.

## Fields

| Field | What it does |
|---|---|
| `items` | The events, in the order to show them. Required. |
| `items[].title` | The text beside the line, usually a time |
| `items[].content` | The text of the event |
| `items[].color` | The color of the dot, by name: `green`, `orange`, `red`, `blue`, `gray` and others. Without it, the dot has the main color of the theme. |
| `items[].icon` | A [Font Awesome](https://fontawesome.com/search?o=r&m=free) icon instead of the dot, such as `fa-check` |
| `items[].loading` | `true` shows a spinning icon, for something still going on |
| `items[].resourceRefId` | The `id` of a widget in `resourcesRefs` to show under the text, such as a button |
| `titleSpan` | The width of the column with the titles, in 24ths of the timeline. By default, it takes half. |
| `mode` | Where the text goes: `start` puts it to the right of the line (the default), `end` to the left, and `alternate` changes sides from one event to the next |
| `reverse` | `true` shows the last item first |
| `orientation` | `horizontal` runs the line from left to right |
