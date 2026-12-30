---
title: Col
description: Stack several widgets in one column of a Row, and change the column widths with the size of the window.
sidebar_position: 3
type: how-to
---

A `Col` stacks widgets on top of each other in one column. You need it because a column of a [Row](./row.md) holds a single widget: with a `Col` in it, the column holds as many as you like. In the same way it puts several widgets into one [tab](./tabs.md) or one panel of a [Collapse](./collapse.md).

![A table of services on the left. On the right, a card On call above a card Maintenance.](./img/col.png)

## Create it

A table takes the wide column on the left. The `Col` holds two cards for the narrow one on the right:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Table
metadata:
  name: team-services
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
      - - {valueKey: service, kind: jsonSchemaType, type: string, stringValue: invoices}
        - {valueKey: version, kind: jsonSchemaType, type: string, stringValue: 1.9.0}
      - - {valueKey: service, kind: jsonSchemaType, type: string, stringValue: refunds}
        - {valueKey: version, kind: jsonSchemaType, type: string, stringValue: 0.7.3}
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Card
metadata:
  name: on-call
  namespace: widget-demo
spec:
  widgetData:
    title: On call
    headerLeft: Dana, until Monday 09:00
    items: []
  resourcesRefs:
    items: []
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Card
metadata:
  name: maintenance
  namespace: widget-demo
spec:
  widgetData:
    title: Maintenance
    headerLeft: Database upgrade on Saturday at 22:00
    items: []
  resourcesRefs:
    items: []
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Col
metadata:
  name: team-notes
  namespace: widget-demo
spec:
  widgetData:
    allowedResources: [cards]
    items:
      - resourceRefId: on-call
      - resourceRefId: maintenance
  resourcesRefs:
    items:
      - id: on-call
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: cards
        name: on-call
        namespace: widget-demo
        verb: GET
      - id: maintenance
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: cards
        name: maintenance
        namespace: widget-demo
        verb: GET
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Row
metadata:
  name: team-overview
  namespace: widget-demo
spec:
  widgetData:
    allowedResources: [tables, cols]
    items:
      - resourceRefId: services
        size: 16
      - resourceRefId: notes
        size: 8
  resourcesRefs:
    items:
      - id: services
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: tables
        name: team-services
        namespace: widget-demo
        verb: GET
      - id: notes
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: cols
        name: team-notes
        namespace: widget-demo
        verb: GET
EOF
```

Put the row on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [rows]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: rows
        name: team-overview
        namespace: widget-demo
        verb: GET
'
```

A `Row` is 24 cells wide. The table takes 16 of them and the `Col` takes 8. These widths are the `size` of the row's items: the `Col` itself sets none, so it fills its column.

## Change the widths with the window

In a narrow window, two columns next to each other are hard to read. Replace `size` with one width for small windows and one for large windows:

```sh {12-13,15-16}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Row
metadata:
  name: team-overview
  namespace: widget-demo
spec:
  widgetData:
    allowedResources: [tables, cols]
    items:
      - resourceRefId: services
        xs: 24
        lg: 16
      - resourceRefId: notes
        xs: 24
        lg: 8
  resourcesRefs:
    items:
      - id: services
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: tables
        name: team-services
        namespace: widget-demo
        verb: GET
      - id: notes
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: cols
        name: team-notes
        namespace: widget-demo
        verb: GET
EOF
```

Make the browser window narrower. Below 992 pixels each column takes all 24 cells, so the cards move below the table:

![The same page in a narrow window: the table takes the full width, and the two cards are below it](./img/col-narrow.png)

Each width counts from its window width up to the next one you set:

| Field | From this window width |
|---|---|
| `xs` | 0 |
| `sm` | 576 pixels |
| `md` | 768 pixels |
| `lg` | 992 pixels |
| `xl` | 1200 pixels |
| `xxl` | 1600 pixels |

## Fields

| Field | What it does |
|---|---|
| `items` | The widgets in the column, from top to bottom. Each `resourceRefId` is an `id` from `resourcesRefs`. Required. |
| `allowedResources` | The kinds of widget inside, as plural names such as `cards`. Required. |
| `span` | The width of the `Col`, in 24ths of the place it's in. Leave it out in a `Row`, which already sets the width: there, `span: 12` makes the `Col` half as wide as its column. Use it for a `Col` that is directly inside a [Flex](./flex.md) with `wrap: true`. |
| `xs`, `sm`, `md`, `lg`, `xl`, `xxl` | The `span` from a certain window width on |
| `offset` | Leaves this many 24ths free on the left |
