---
title: Tabs
description: Split a page into tabs that show one widget at a time, and link to a tab.
sidebar_position: 5
type: how-to
---

`Tabs` shows one of several widgets at a time, with a row of labels to switch between them. Use it when a page has parts that a user reads separately. To let a user see several parts at once, use a [Collapse](./collapse.md).

![Two tabs, Overview and Services. Overview is open and shows an owner, a channel and a repository.](./img/tabs.png)

## Create it

Each tab shows one widget: the first one a [Descriptions](../02-data/descriptions.md), the second one a [Table](../02-data/table.md).

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Descriptions
metadata:
  name: payments-overview
  namespace: widget-demo
spec:
  widgetData:
    column: 1
    items:
      - {label: Owner, value: Dana Ricci}
      - {label: Channel, value: "#team-payments"}
      - {label: Repository, value: acme/payments}
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Table
metadata:
  name: payments-services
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
kind: Tabs
metadata:
  name: payments-team
  namespace: widget-demo
spec:
  widgetData:
    allowedResources: [descriptions, tables]
    items:
      - label: Overview
        key: overview
        resourceRefId: overview
      - label: Services
        key: services
        resourceRefId: services
  resourcesRefs:
    items:
      - id: overview
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: descriptions
        name: payments-overview
        namespace: widget-demo
        verb: GET
      - id: services
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: tables
        name: payments-services
        namespace: widget-demo
        verb: GET
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [tabs]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: tabs
        name: payments-team
        namespace: widget-demo
        verb: GET
'
```

The first tab is open. The portal gets the content of the other one when the user clicks **Services**, so a slow tab doesn't delay the page.

A tab holds a single widget. To show several, put them into a [Flex](./flex.md) with `vertical: true` and give the tab that `Flex`.

## Link to a tab

When the user opens a tab, its `key` goes into the address in the browser: with **Services** open, it ends in `/widget-demo?tab=services`. A copied link therefore opens the page on the same tab. You can use such an address in your own links too, for example as the `path` of a [Button](../05-actions/button.md) that opens a page.

Without a `key`, the address has the label of the tab, and links to it break when you change the label.

## Fields

| Field | What it does |
|---|---|
| `items` | The tabs, from left to right. Required. |
| `items[].label` | The text on the tab |
| `items[].key` | The name of the tab in the address in the browser |
| `items[].resourceRefId` | The widget the tab shows: an `id` from `resourcesRefs`. Required. |
| `items[].title` | A heading above the widget, inside the tab |
| `allowedResources` | The kinds of widget inside, as plural names such as `tables`. Required. |
| `type` | `line` (default) underlines the open tab. `card` draws a box around each label. |
| `tabPlacement` | Where the labels are: `top` (default), `bottom`, `start` (left) or `end` (right) |
| `centered` | `true` puts the labels in the middle instead of on the left |
