---
title: Tree
description: Show things that belong to other things, such as the services of each team, as branches to open and close.
sidebar_position: 10
type: how-to
---

A `Tree` shows things that belong to other things: teams and their services, or folders and their files. The user opens and closes the branches. For a plain list, use a [Listy](./listy.md) or a [Table](./table.md).

![A tree with the teams payments and shop, both open, and their services below them](./img/tree.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Tree
metadata:
  name: service-catalog
  namespace: widget-demo
spec:
  widgetData:
    defaultExpandAll: true
    items:
      - key: payments
        title: payments
        icon: fa-users
      - key: invoices
        parentKey: payments
        title: invoices
        description: Go
      - key: refunds
        parentKey: payments
        title: refunds
        description: Java
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [trees]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: trees
        name: service-catalog
        namespace: widget-demo
        verb: GET
'
```

The items are a flat list. Each has a `key`, and `parentKey` names the item it belongs to. An item without a `parentKey` is at the top.

## Fill it from the cluster

Here, every service is a ConfigMap with its team and its language. The label `tree=service` marks them:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: tree-invoices
  namespace: widget-demo
  labels: {tree: service}
data: {service: invoices, team: payments, language: Go}
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: tree-refunds
  namespace: widget-demo
  labels: {tree: service}
data: {service: refunds, team: payments, language: Java}
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: tree-cart
  namespace: widget-demo
  labels: {tree: service}
data: {service: cart, team: shop, language: TypeScript}
EOF
```

The RESTAction lists them, and the widget makes one item for each team and one for each service:

```sh {19-21,24-29}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: tree-services
  namespace: widget-demo
spec:
  api:
    - name: services
      path: /api/v1/namespaces/widget-demo/configmaps?labelSelector=tree%3Dservice
      filter: "[.services.items[].data]"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Tree
metadata:
  name: service-catalog
  namespace: widget-demo
spec:
  apiRef:
    name: tree-services
    namespace: widget-demo
  widgetData:
    defaultExpandAll: true
    items: []
  widgetDataTemplate:
    - forPath: items
      expression: >
        ${ [ .services | map(.team) | unique[] | {key: ., title: ., icon: "fa-users"} ]
         + [ .services[] | {key: .service, parentKey: .team, title: .service, description: .language} ] }
EOF
```

`.services` is the list that the RESTAction returned. The first line of the expression takes the name of each team once, and the second makes an item for each service, with the team as its `parentKey`. If you left the page open, the new team **shop** is closed: `defaultExpandAll` opens only the items that are there when the page loads.

## Fields

| Field | What it does |
|---|---|
| `items` | The items, as a flat list. Required. |
| `items[].key` | A name that no other item has. Required. |
| `items[].title` | The text of the item. Required. |
| `items[].parentKey` | The `key` of the item it belongs to. If the list has no such item, this one is at the top. |
| `items[].description` | A short gray text after the title, such as a version |
| `items[].icon`, `items[].color` | A [Font Awesome](https://fontawesome.com/search?o=r&m=free) icon before the title, and the name of its color |
| `items[].navigateTo` | The address to open on a click: a page of the portal, such as `/notices`, or a full `https://` address |
| `defaultExpandAll` | `true` opens all items when the page loads. By default, they're closed. |
| `defaultExpandedKeys` | The keys of the items to open when the page loads |
| `selectedKey` | The `key` of an item to highlight. The items above it open too. |
| `showLine` | `true` draws lines between the items |
| `height` | The height in pixels. A longer tree scrolls inside it. |
