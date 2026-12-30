---
title: Listy
description: Show objects as a list of rows or as a grid of cards, filled from the cluster, from one template for all items.
sidebar_position: 2
type: how-to
---

A `Listy` shows objects as a list or as a grid of cards. Use it for objects that a user recognizes by a name and a few details, such as databases, teams or templates. When users compare many values or sort by them, use a [Table](./table.md). The kind is called `Listy` because Kubernetes reserves the name `List`.

![Three cards side by side, each with a database icon, the name, the engine, a colored state and a description](./img/listy.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Listy
metadata:
  name: databases
  namespace: widget-demo
spec:
  widgetData:
    dataSource:
      - {name: customers, engine: PostgreSQL 16, state: Ready}
      - {name: products, engine: MySQL 8, state: Ready}
      - {name: carts, engine: Redis 7, state: Failed}
    itemTemplate:
      primaryText: "{name}"
      subPrimaryText: "{engine}"
      secondaryText: "{state}"
      secondaryTextAsTag: true
      color:
        value: "{state}"
        map: {Ready: green, Failed: red}
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [listies]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: listies
        name: databases
        namespace: widget-demo
        verb: GET
'
```

The page shows a row for each database: the name, the engine under it, and the state in a colored tag at the end.

![Three rows with the name of a database, its engine and a tag with its state](./img/listy-rows.png)

`dataSource` holds the items, with any fields you like. `itemTemplate` says where each field goes, and a name in braces, such as `{engine}`, stands for the value of that field in the item. `color` takes the value of `state` and looks up the color in `map`. A value that isn't in `map` is gray.

## Show cards in a grid

`grid` puts the items next to each other, and `rowVariant: card` draws each one as a card. A card has room for an icon and a description:

```sh {10-13,15-17,20}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Listy
metadata:
  name: databases
  namespace: widget-demo
spec:
  widgetData:
    dataSource:
      - {name: customers, engine: PostgreSQL 16, state: Ready, use: Accounts and addresses}
      - {name: products, engine: MySQL 8, state: Ready, use: Products and prices}
      - {name: carts, engine: Redis 7, state: Failed, use: Shopping carts}
    grid: {column: 3, xs: 1, gutter: 16}
    itemTemplate:
      rowVariant: card
      icon: fa-database
      iconVariant: tile
      primaryText: "{name}"
      subPrimaryText: "{engine}"
      description: "{use}"
      secondaryText: "{state}"
      color:
        value: "{state}"
        map: {Ready: green, Failed: red}
EOF
```

The page shows three cards in a row. On a phone, `xs: 1` puts them below each other.

## Fill it from the cluster

In this example, each database is a ConfigMap with the label `demo=listy`:

```sh {30-32,34,47-49}
kubectl create configmap customers-db -n widget-demo \
  --from-literal=engine="PostgreSQL 16" --from-literal=state=Ready \
  --from-literal=use="Accounts and addresses"
kubectl create configmap products-db -n widget-demo \
  --from-literal=engine="MySQL 8" --from-literal=state=Ready \
  --from-literal=use="Products and prices"
kubectl create configmap carts-db -n widget-demo \
  --from-literal=engine="Redis 7" --from-literal=state=Failed \
  --from-literal=use="Shopping carts"
kubectl label configmap customers-db products-db carts-db -n widget-demo demo=listy

kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: listy-databases
  namespace: widget-demo
spec:
  api:
    - name: databases
      path: /api/v1/namespaces/widget-demo/configmaps?labelSelector=demo%3Dlisty
      filter: "[.databases.items[] | {name: .metadata.name} + .data]"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Listy
metadata:
  name: databases
  namespace: widget-demo
spec:
  apiRef:
    name: listy-databases
    namespace: widget-demo
  widgetData:
    dataSource: []
    grid: {column: 3, xs: 1, gutter: 16}
    itemTemplate:
      rowVariant: card
      icon: fa-database
      iconVariant: tile
      primaryText: "{name}"
      subPrimaryText: "{engine}"
      description: "{use}"
      secondaryText: "{state}"
      color:
        value: "{state}"
        map: {Ready: green, Failed: red}
  widgetDataTemplate:
    - forPath: dataSource
      expression: ${ .databases }
EOF
```

`.databases` is the list that the RESTAction returned. Each element holds the name of a ConfigMap and all the fields of its `data`, here `engine`, `state` and `use`, so the list can go into `dataSource` as it is.

Repair a database, and its card turns green without a reload:

```sh
kubectl patch configmap carts-db -n widget-demo --type merge -p '{"data": {"state": "Ready"}}'
```

## Open a page or run an action

`navigateTo` in `itemTemplate` opens a page when the user clicks an item, for example `navigateTo: /databases/{name}`. `rowActions` runs an action for one item: in a list as a menu in the row, on a card as buttons at the bottom. Both work like the ones of a table, which has a complete example: [the page](./table.md#open-a-page-on-a-row-click) and [the action](./table.md#add-a-menu-to-each-row).

## Fields

| Field | What it does |
|---|---|
| `dataSource` | The items. Each is an object with any fields. |
| `itemTemplate.primaryText`, `subPrimaryText` | The name of the item, and the smaller text under it. On a card, the second one is in a small frame. |
| `itemTemplate.secondaryText` | The text at the end of the row. With `secondaryTextAsTag: true`, and always on a card, it's a tag. |
| `itemTemplate.description` | A longer text, only on cards. It's cut after two lines. |
| `itemTemplate.icon` | A [Font Awesome](https://fontawesome.com/search?o=r&m=free) icon, such as `fa-database`, or a field that holds one, such as `{icon}` |
| `itemTemplate.color` | The color of the icon and of `secondaryText`. `value` is the text to look at, `map` gives a color to each text, and `default` is the color for all others. |
| `itemTemplate.formats` | For a field that holds a time. `{subPrimaryText: ago}` shows "3 weeks ago". |
| `itemTemplate.navigateTo` | The page to open when the user clicks the item |
| `itemTemplate.rowActions` | The actions of an item. Each needs an `actionId` and a `label`. |
| `grid` | `column` is the number of items in a row, `xs` the same for a phone, and `gutter` the space between them in pixels |
| `pagination` | `{pageSize: 12}` shows 12 items at a time |
| `header`, `footer` | A line of text above and below the list |
