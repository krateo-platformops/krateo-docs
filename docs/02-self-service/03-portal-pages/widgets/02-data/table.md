---
title: Table
description: Show objects as rows and columns, filled from the cluster, with colored tags, a page behind each row and a menu of actions.
sidebar_position: 1
type: how-to
---

A `Table` shows many objects of the same type, one per row, with their values in columns. Use it when users compare values or sort by them. For objects with a name and one or two details, or for cards, use a [Listy](./listy.md).

![A table of three services with their team, a colored status and their age. The menu of the second row is open and shows Delete.](./img/table.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Table
metadata:
  name: service-table
  namespace: widget-demo
spec:
  widgetData:
    allowedResources: []
    columns:
      - {valueKey: name, title: Service}
      - {valueKey: replicas, title: Replicas}
    dataSource:
      - - {valueKey: name, kind: jsonSchemaType, type: string, stringValue: checkout-api}
        - {valueKey: replicas, kind: jsonSchemaType, type: integer, numberValue: 3}
      - - {valueKey: name, kind: jsonSchemaType, type: string, stringValue: invoice-api}
        - {valueKey: replicas, kind: jsonSchemaType, type: integer, numberValue: 1}
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [tables]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: tables
        name: service-table
        namespace: widget-demo
        verb: GET
'
```

The page shows two services with their replicas. `dataSource` is a list of rows, and each row is a list of cells. A cell has:

- `valueKey`: the column it belongs to.
- `kind`: how to draw it. `jsonSchemaType` is a plain value of the given `type`, and `tag` is a text in a colored pill.
- the value, in the field for its type: `stringValue` for a `string` and for tags, `numberValue` for an `integer`, `booleanValue` for a `boolean`, and `decimalValue` for a `decimal`, written as a text such as `"2.75"`.

## Fill it from the cluster

In this example, each service is a ConfigMap with the label `demo=table`, which holds its team and its status:

```sh {29-31,36-50}
kubectl create configmap checkout-api -n widget-demo \
  --from-literal=team=Checkout --from-literal=status=Ready
kubectl create configmap invoice-api -n widget-demo \
  --from-literal=team=Finance --from-literal=status=Failed
kubectl create configmap search-api -n widget-demo \
  --from-literal=team=Catalog --from-literal=status=Ready
kubectl label configmap checkout-api invoice-api search-api -n widget-demo demo=table

kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: table-services
  namespace: widget-demo
spec:
  api:
    - name: services
      path: /api/v1/namespaces/widget-demo/configmaps?labelSelector=demo%3Dtable
      filter: >
        [.services.items[] | {name: .metadata.name, team: .data.team,
          status: .data.status, created: .metadata.creationTimestamp}]
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Table
metadata:
  name: service-table
  namespace: widget-demo
spec:
  apiRef:
    name: table-services
    namespace: widget-demo
  widgetData:
    allowedResources: []
    columns:
      - {valueKey: name, title: Service}
      - {valueKey: team, title: Team}
      - {valueKey: status, title: Status}
      - {valueKey: created, title: Created}
    dataSource: []
  widgetDataTemplate:
    - forPath: dataSource
      expression: >
        ${ [ .services[] | [
          {valueKey: "name", kind: "jsonSchemaType", type: "string", stringValue: .name},
          {valueKey: "team", kind: "jsonSchemaType", type: "string", stringValue: .team},
          {valueKey: "status", kind: "tag", stringValue: .status,
           color: (if .status == "Ready" then "green" else "red" end)},
          {valueKey: "created", kind: "jsonSchemaType", type: "string",
           stringValue: .created, format: "ago"}
        ] ] }
EOF
```

`.services` is the list that the RESTAction returned. The expression builds one row for each service in it, and inside the row, `.name` is the name of that service, `.team` its team, and so on.

The status is a `tag`. Its `color` depends on the value: green for `Ready`, red for anything else. `created` is a time, and `format: ago` shows it as "3 weeks ago".

## Open a page on a row click

First, create the page to open. Its path has a parameter, `{name}`, and it has no `nav-label`, so it isn't in the sidebar. The RESTAction reads the ConfigMap with that name, and a [Descriptions](./descriptions.md) shows it:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: table-service-page
  namespace: widget-demo
  annotations:
    krateo.io/nav-path: /widget-demo/services/{name}
spec:
  widgetData:
    allowedResources: [descriptions]
    items:
      - resourceRefId: details
  resourcesRefs:
    items:
      - id: details
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: descriptions
        name: service-details
        namespace: widget-demo
        verb: GET
---
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: table-service
  namespace: widget-demo
spec:
  api:
    - name: service
      path: ${ "/api/v1/namespaces/widget-demo/configmaps/" + (.name // "checkout-api") }
      filter: "{team: .service.data.team}"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Descriptions
metadata:
  name: service-details
  namespace: widget-demo
spec:
  keyExtras: [name]
  apiRef:
    name: table-service
    namespace: widget-demo
  widgetData:
    items: []
  widgetDataTemplate:
    - forPath: items
      expression: >
        ${ [ {label: "Service", value: .name}, {label: "Team", value: .service.team} ] }
EOF
```

`.name` is the parameter from the path. `// "checkout-api"` gives it a default, [as every parameter in a RESTAction needs](../../../04-restactions/pass-values-to-a-restaction.md#use-a-value). A widget receives only the parameters that it lists in `keyExtras`, and without them it shows an error. The table opens the page with `rowNavigateTo`. The manifest in the next section sets it.

## Add a menu to each row

`rowActions` lists the items of a menu at the end of each row. Each item runs one of the `actions` of the widget, here one that deletes the ConfigMap:

```sh {19-33}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Table
metadata:
  name: service-table
  namespace: widget-demo
spec:
  apiRef:
    name: table-services
    namespace: widget-demo
  widgetData:
    allowedResources: []
    columns:
      - {valueKey: name, title: Service}
      - {valueKey: team, title: Team}
      - {valueKey: status, title: Status}
      - {valueKey: created, title: Created}
    dataSource: []
    rowNavigateTo: /widget-demo/services/{name}
    rowActions:
      - {actionId: delete, label: Delete, icon: fa-trash, danger: true}
    actions:
      rest:
        - id: delete
          type: rest
          headers: []
          target:
            verb: DELETE
            apiVersion: v1
            resource: configmaps
            namespace: widget-demo
            name: ${name}
          successMessage: Service deleted
  widgetDataTemplate:
    - forPath: dataSource
      expression: >
        ${ [ .services[] | [
          {valueKey: "name", kind: "jsonSchemaType", type: "string", stringValue: .name},
          {valueKey: "team", kind: "jsonSchemaType", type: "string", stringValue: .team},
          {valueKey: "status", kind: "tag", stringValue: .status,
           color: (if .status == "Ready" then "green" else "red" end)},
          {valueKey: "created", kind: "jsonSchemaType", type: "string",
           stringValue: .created, format: "ago"}
        ] ] }
EOF
```

A click on a row now opens the new page: `{name}` in `rowNavigateTo` takes the value of the row's `name` cell.

**Delete** in the menu asks for a confirmation, deletes the ConfigMap, and the row disappears. `target` is the object to delete, and `${name}` is again the row's `name` cell. The action runs with the permissions of the user, so it fails for a user who may not delete ConfigMaps. [Add a menu to each row](../../add-a-menu-to-each-row.md) shows how to ask in your own words before something is deleted, and [All actions](../../actions/index.md) the other types of action.

## Sort, page and export

A click on a column header sorts the rows by that column, and a second click reverses the order. Numbers sort as numbers and times as times. For a long table, `pagination: {pageSize: 10}` shows ten rows at a time. The download icon at the top right saves all the rows as a CSV, JSON or PDF file.

## Fields

| Field | What it does |
|---|---|
| `columns` | The columns, in order. Required. Each needs a `valueKey` and a `title`. |
| `columns[].sortable` | `false` turns off sorting for the column |
| `dataSource` | The rows. Each is a list of cells, and each cell needs a `valueKey` and a `kind`. |
| `dataSource[][].href` | Makes the cell a link, to a page of the portal or to another site |
| `allowedResources` | The kinds of widget in the cells, as plural names such as `buttons`. Required. It's empty when no cell shows a widget, as in these examples. |
| `emptyText` | The text when there are no rows, instead of **No rows** |
| `pagination` | `pageSize` sets how many rows a page of the table shows |
| `rowNavigateTo` | The page that a click on a row opens. `{key}` takes the value of the row's cell with that `valueKey`. |
| `rowActions` | The actions of a row. Each needs an `actionId` and a `label`, and can have an `icon` and `danger: true`. |
| `actions` | The definitions of these actions, grouped by type |
| `rowActionsDisplay` | `buttons` shows the actions as buttons instead of a menu |
| `exportable` | `false` removes the download icon |
