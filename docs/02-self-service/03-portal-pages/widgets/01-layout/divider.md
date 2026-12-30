---
title: Divider
description: A line between two parts of a page, with or without a label.
sidebar_position: 8
type: how-to
---

A `Divider` is a horizontal line between two widgets that are below each other. With a label, it names the part that follows. To put a frame around a part of the page, use a [Card](./card.md).

![Two texts with a line between them. The label Old portal is at the left of the line.](./img/divider.png)

## Create it

Two texts, and the line that goes between them:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Paragraph
metadata:
  name: new-portal
  namespace: widget-demo
spec:
  widgetData:
    text: Every team can now create databases and namespaces from the Marketplace.
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Divider
metadata:
  name: old-portal-line
  namespace: widget-demo
spec:
  widgetData:
    label: Old portal
    titlePlacement: left
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Paragraph
metadata:
  name: old-portal
  namespace: widget-demo
spec:
  widgetData:
    text: The old portal stays available until the end of March. After that, its address leads here.
EOF
```

Put the three of them on the [demo page](../index.md#set-up-the-demo-page), in this order:

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [paragraphs, dividers]
    items:
      - resourceRefId: new
      - resourceRefId: line
      - resourceRefId: old
  resourcesRefs:
    items:
      - id: new
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: paragraphs
        name: new-portal
        namespace: widget-demo
        verb: GET
      - id: line
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: dividers
        name: old-portal-line
        namespace: widget-demo
        verb: GET
      - id: old
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: paragraphs
        name: old-portal
        namespace: widget-demo
        verb: GET
'
```

The line runs across the page, with **Old portal** near its left end. For a plain line, leave out both fields and write `widgetData: {}`.

## Fields

| Field | What it does |
|---|---|
| `label` | A text on the line |
| `titlePlacement` | Where the label is: `center` (default), `left` or `right` |
| `dashed` | `true` draws a dashed line |
| `plain` | `true` draws the label in normal text instead of bold |
