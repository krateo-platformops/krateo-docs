---
title: Row
description: Divide the width of the page into columns, equal or of any width you choose.
sidebar_position: 2
type: how-to
---

A `Row` puts widgets into columns that fill the width of the page, and makes cards in the same line equally tall. Use it for cards, tables and charts that stand next to each other. For small widgets that keep their own size, such as buttons, use a [Flex](./flex.md).

![Three equally wide cards: Production, Staging and Development](./img/row.png)

## Create it

Three [Card](./card.md) widgets, and the `Row` that holds them:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Card
metadata:
  name: env-production
  namespace: widget-demo
spec:
  widgetData:
    title: Production
    headerLeft: 4 clusters in 2 regions. Changes need an approval.
    items: []
  resourcesRefs:
    items: []
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Card
metadata:
  name: env-staging
  namespace: widget-demo
spec:
  widgetData:
    title: Staging
    headerLeft: 1 cluster, reset every Sunday
    items: []
  resourcesRefs:
    items: []
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Card
metadata:
  name: env-development
  namespace: widget-demo
spec:
  widgetData:
    title: Development
    headerLeft: 1 cluster, open to every team
    items: []
  resourcesRefs:
    items: []
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Row
metadata:
  name: environments
  namespace: widget-demo
spec:
  widgetData:
    allowedResources: [cards]
    items:
      - resourceRefId: production
      - resourceRefId: staging
      - resourceRefId: development
  resourcesRefs:
    items:
      - id: production
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: cards
        name: env-production
        namespace: widget-demo
        verb: GET
      - id: staging
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: cards
        name: env-staging
        namespace: widget-demo
        verb: GET
      - id: development
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: cards
        name: env-development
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
        name: environments
        namespace: widget-demo
        verb: GET
'
```

Each card has a third of the width, because the row divides itself equally when you don't set any widths. A user who may not read one of the cards sees the other two, each with half of the width.

## Choose the widths

A `Row` is 24 cells wide, and `size` says how many of them a column takes. Here **Production** takes 16, two thirds of the page. The other two cards share a column of 8. A column holds one widget, so to put both cards into it you need a [Col](./col.md), which stacks widgets on top of each other:

```sh {35,38-40,49,51-52}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Col
metadata:
  name: other-environments
  namespace: widget-demo
spec:
  widgetData:
    allowedResources: [cards]
    items:
      - resourceRefId: staging
      - resourceRefId: development
  resourcesRefs:
    items:
      - id: staging
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: cards
        name: env-staging
        namespace: widget-demo
        verb: GET
      - id: development
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: cards
        name: env-development
        namespace: widget-demo
        verb: GET
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Row
metadata:
  name: environments
  namespace: widget-demo
spec:
  widgetData:
    allowedResources: [cards, cols]
    items:
      - resourceRefId: production
        size: 16
      - resourceRefId: others
        size: 8
  resourcesRefs:
    items:
      - id: production
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: cards
        name: env-production
        namespace: widget-demo
        verb: GET
      - id: others
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: cols
        name: other-environments
        namespace: widget-demo
        verb: GET
EOF
```

![A wide card on the left, and two narrow cards stacked on the right](./img/row-sizes.png)

When the sizes add up to more than 24, the columns that don't fit go to a new line. The widths can also change with the window, for example to put the columns below each other on a phone: see [Col](./col.md#change-the-widths-with-the-window).

## Fields

| Field | What it does |
|---|---|
| `items` | The columns, from left to right. Each `resourceRefId` is an `id` from `resourcesRefs`. Required. |
| `items[].size` | How many of the 24 cells the column takes. By default, 24 divided by the number of columns. |
| `items[].xs`, `sm`, `md`, `lg`, `xl`, `xxl` | The `size` from a certain window width on: see [Col](./col.md#change-the-widths-with-the-window) |
| `items[].alignment` | Where the widget goes in its column when it's narrower than the column: `left`, `center` or `right` |
| `allowedResources` | The kinds of widget inside, as plural names such as `cards`. Required. |
| `alignment` | `stretch` (default) makes the cards in a line equally tall. With `top`, `middle` or `bottom` they keep their own height and line up there. |
| `hidden` | `true` leaves the whole row out of the page |
