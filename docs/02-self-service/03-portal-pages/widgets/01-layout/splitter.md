---
title: Splitter
description: Two or more panels with a bar between them that the user drags to resize.
sidebar_position: 7
type: how-to
---

A `Splitter` puts widgets next to each other with a bar between them. The user drags the bar to give one of them more room, for example to a table with long names. When the widths don't need to change, use a [Row](./row.md).

![A table of services on the left and release notes on the right, with a bar between them](./img/splitter.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Table
metadata:
  name: released-services
  namespace: widget-demo
spec:
  widgetData:
    allowedResources: []
    columns:
      - {valueKey: service, title: Service}
      - {valueKey: version, title: Version}
    dataSource:
      - - {valueKey: service, kind: jsonSchemaType, type: string, stringValue: checkout}
        - {valueKey: version, kind: jsonSchemaType, type: string, stringValue: 2.4.1}
      - - {valueKey: service, kind: jsonSchemaType, type: string, stringValue: refunds}
        - {valueKey: version, kind: jsonSchemaType, type: string, stringValue: 0.7.3}
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Markdown
metadata:
  name: release-notes
  namespace: widget-demo
spec:
  widgetData:
    markdown: |
      ### This week's releases

      - **checkout 2.4.1** accepts gift cards.
      - **refunds 0.7.3** sends an email when the money is on its way.
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Splitter
metadata:
  name: releases
  namespace: widget-demo
spec:
  widgetData:
    allowedResources: [tables, markdowns]
    items:
      - resourceRefId: services
        defaultSize: 40%
        min: 25%
      - resourceRefId: notes
        min: 30%
  resourcesRefs:
    items:
      - id: services
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: tables
        name: released-services
        namespace: widget-demo
        verb: GET
      - id: notes
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: markdowns
        name: release-notes
        namespace: widget-demo
        verb: GET
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [splitters]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: splitters
        name: releases
        namespace: widget-demo
        verb: GET
'
```

The table starts with 40% of the width, and the notes get the rest. Drag the bar: it stops where one of the panels would become smaller than its `min`. After a reload the panels have their first sizes again.

## Stack the panels and let one fold

`orientation: vertical` puts the panels on top of each other. They share the `height`, which you have to set. With `collapsible`, a panel gets a button on the bar that folds it away:

```sh {10-11,14,16}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Splitter
metadata:
  name: releases
  namespace: widget-demo
spec:
  widgetData:
    allowedResources: [tables, markdowns]
    orientation: vertical
    height: 360
    items:
      - resourceRefId: services
        defaultSize: 50%
      - resourceRefId: notes
        collapsible: start
  resourcesRefs:
    items:
      - id: services
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: tables
        name: released-services
        namespace: widget-demo
        verb: GET
      - id: notes
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: markdowns
        name: release-notes
        namespace: widget-demo
        verb: GET
EOF
```

![The table above the notes, with a small arrow button on the bar between them](./img/splitter-vertical.png)

Move the pointer to the bar and click the arrow: the notes fold away, and the table gets the whole height. The same button brings them back.

## Fields

| Field | What it does |
|---|---|
| `items` | The panels, from left to right or from top to bottom. Each `resourceRefId` is an `id` from `resourcesRefs`. Required. |
| `items[].defaultSize` | The size at the start, such as `40%` or `240px`. Panels without one share the rest equally. |
| `items[].min`, `items[].max` | The smallest and the largest size the user can drag the panel to, such as `25%` or `200px` |
| `items[].resizable` | `false` locks the bars next to the panel |
| `items[].collapsible` | Lets the user fold the panel away, with a button on its left or top edge (`start`), on its right or bottom edge (`end`) or on both (`both`) |
| `allowedResources` | The kinds of widget inside, as plural names such as `tables`. Required. |
| `orientation` | `horizontal` (default) puts the panels next to each other, `vertical` on top of each other |
| `height` | The height in pixels. Without it, the splitter is as tall as its tallest panel. Set it when `orientation` is `vertical`. |
| `lazy` | `true` resizes the panels when the user lets go of the bar, which helps when a large table or chart is slow to redraw |
