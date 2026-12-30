---
title: Collapse
description: Fold parts of a page into panels that open with a click, with fixed panels or one per group of objects.
sidebar_position: 6
type: how-to
---

A `Collapse` is a list of panels that a user opens and closes. Use it for details that most users skip, or for long lists in groups. To show exactly one part at a time, use [Tabs](./tabs.md).

![Two panels, Request a database and Restore a backup. The first one is open and shows two sentences.](./img/collapse.png)

## Create it

Each panel holds one widget, here a [Paragraph](../02-data/paragraph.md):

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Paragraph
metadata:
  name: help-request
  namespace: widget-demo
spec:
  widgetData:
    text: Open the Marketplace, choose PostgreSQL and fill in the form. The database is ready in about five minutes.
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Paragraph
metadata:
  name: help-restore
  namespace: widget-demo
spec:
  widgetData:
    text: Backups are kept for 14 days. Ask in the channel of the database team, and say which day you need.
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Collapse
metadata:
  name: database-help
  namespace: widget-demo
spec:
  widgetData:
    defaultActiveKey: [request]
    items:
      - key: request
        label: Request a database
        resourceRefId: request
      - key: restore
        label: Restore a backup
        resourceRefId: restore
  resourcesRefs:
    items:
      - id: request
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: paragraphs
        name: help-request
        namespace: widget-demo
        verb: GET
      - id: restore
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: paragraphs
        name: help-restore
        namespace: widget-demo
        verb: GET
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [collapses]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: collapses
        name: database-help
        namespace: widget-demo
        verb: GET
'
```

The first panel is open, because `defaultActiveKey` has its `key`. The others start closed, and the portal gets their content when the user opens them.

## Fill it from the cluster

Panels can also come from data: one for each group, with the objects of the group as its rows. Create three ConfigMaps that stand for databases, with their environment in a label:

```sh
kubectl create configmap orders-db -n widget-demo --from-literal=owner=Payments
kubectl create configmap catalog-db -n widget-demo --from-literal=owner=Storefront
kubectl create configmap orders-db-test -n widget-demo --from-literal=owner=Payments
kubectl label configmap orders-db catalog-db -n widget-demo environment=production
kubectl label configmap orders-db-test -n widget-demo environment=staging
```

The RESTAction lists them and groups them by that label. The `Collapse` makes a panel out of each group:

```sh {23-25,27-39}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: collapse-databases
  namespace: widget-demo
spec:
  api:
    - name: environments
      path: /api/v1/namespaces/widget-demo/configmaps?labelSelector=environment
      filter: >
        [ .environments.items
          | group_by(.metadata.labels.environment)[]
          | {name: .[0].metadata.labels.environment,
             databases: map({name: .metadata.name, owner: .data.owner})} ]
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Collapse
metadata:
  name: database-help
  namespace: widget-demo
spec:
  apiRef:
    name: collapse-databases
    namespace: widget-demo
  widgetData:
    itemTemplate:
      primaryText: "{name}"
      secondaryText: "{owner}"
    items: []
  widgetDataTemplate:
    - forPath: items
      expression: >
        ${ [ .environments[] | {
          key: .name,
          label: .name,
          count: (.databases | length),
          dataSource: .databases
        } ] }
EOF
```

![Two panels, production with the count 2 and staging with the count 1. Production is open and lists catalog-db and orders-db.](./img/collapse-groups.png)

`.environments` is the list of groups that the RESTAction returned. For each one, the expression builds a panel with the name of the environment as its title, and `length` counts its databases. The rows of the panel are its `dataSource`. `itemTemplate` describes how to draw a row, where `{name}` and `{owner}` are fields of a database.

All panels start closed; the picture shows **production** after a click. Give a ConfigMap another environment, and the panels change without a reload:

```sh
kubectl label configmap orders-db-test -n widget-demo environment=production --overwrite
```

**production** now counts 3, and **staging** is gone because it has no databases left.

## Fields

| Field | What it does |
|---|---|
| `items` | The panels, from top to bottom. Required. |
| `items[].label` | The title of the panel |
| `items[].key` | The name of the panel, for `defaultActiveKey` |
| `items[].resourceRefId` | The widget inside the panel: an `id` from `resourcesRefs` |
| `items[].dataSource` | Rows to show inside the panel instead of a widget. `itemTemplate` describes how they look. |
| `items[].count`, `items[].extra` | A number next to the title, and a gray text at the end of the line |
| `items[].status` | `error` or `warning` colors the number and opens the panel at the start |
| `defaultActiveKey` | The list of panels that are open at the start |
| `accordion` | `true` closes the open panel when the user opens another one |
| `headerVariant` | `link` draws the titles as links without a frame, for a single "Show details" |
| `itemTemplate` | How a row looks. It has the same fields as in a [Listy](../02-data/listy.md). |
