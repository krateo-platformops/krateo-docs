---
title: Build a portal page
description: Add a page of your own to the portal, with a table that fills itself from the cluster, using only Kubernetes resources.
sidebar_position: 1
type: tutorial
---

The portal's pages are Kubernetes resources, so you can add your own with `kubectl apply`. On this page you create a small notice board. The next pages add a page for each notice, a form, a button and a menu.

You need the cluster from the [Quickstart](../../01-get-started/quickstart.md), with the portal open and signed in as `admin`.

## Add an empty page

Everything on a page is a **widget**: a heading, a table, a button. The page is a widget too, a `Flex`, which holds the others. This creates a namespace with a page and its heading:

```sh
kubectl create namespace notice-board

kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: page-notices
  namespace: notice-board
  annotations:
    krateo.io/nav-path: /notices
    krateo.io/nav-label: Notices
    krateo.io/nav-icon: fa-bullhorn
spec:
  widgetData:
    vertical: true
    gap: large
    allowedResources: [pageheaders]
    items:
      - resourceRefId: header
  resourcesRefs:
    items:
      - id: header
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: pageheaders
        name: notices-header
        namespace: notice-board
        verb: GET
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: PageHeader
metadata:
  name: notices-header
  namespace: notice-board
spec:
  widgetData:
    title: Notices
    subtitle: News for everyone on the platform
  resourcesRefs:
    items: []
EOF
```

Reload the portal, and open **Notices** in the sidebar:

![The portal with the entry Notices in the sidebar, and a page with the heading Notices](./img/page-empty.png)

- **The annotations** make the `Flex` a page. They set its address, `/notices`, and its name and icon in the sidebar.
- **`resourcesRefs`** says where the heading is stored, and gives it an `id`, here `header`.
- **`items`** says which widgets the page shows, by their `id`, and in which order.
- **`allowedResources`** lists the kinds of widget that the page can hold.

## Fill a table from the cluster

A notice is a ConfigMap with the label `notice: "true"`. Create the first one:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: welcome
  namespace: notice-board
  labels:
    notice: "true"
data:
  text: The new portal page is live
  from: Platform team
EOF
```

A table doesn't read the cluster by itself. It gets its rows from a **RESTAction**, which describes one or more API calls. This creates both, and puts the table on the page:

```sh {49,52,61-66}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: notices
  namespace: notice-board
spec:
  api:
    - name: notices
      path: /api/v1/namespaces/notice-board/configmaps?labelSelector=notice%3Dtrue
      filter: "[.notices.items[] | {name: .metadata.name, text: .data.text, from: .data.from}]"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Table
metadata:
  name: notices-table
  namespace: notice-board
spec:
  apiRef:
    name: notices
    namespace: notice-board
  widgetData:
    allowedResources: []
    emptyText: No notices yet.
    columns:
      - {valueKey: text, title: Notice}
      - {valueKey: from, title: From}
  widgetDataTemplate:
    - forPath: dataSource
      expression: >
        ${ [ .notices[] | [
          {valueKey: "text", kind: "jsonSchemaType", type: "string", stringValue: .text},
          {valueKey: "from", kind: "jsonSchemaType", type: "string", stringValue: .from}
        ] ] }
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: page-notices
  namespace: notice-board
  annotations:
    krateo.io/nav-path: /notices
    krateo.io/nav-label: Notices
    krateo.io/nav-icon: fa-bullhorn
spec:
  widgetData:
    vertical: true
    gap: large
    allowedResources: [pageheaders, tables]
    items:
      - resourceRefId: header
      - resourceRefId: table
  resourcesRefs:
    items:
      - id: header
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: pageheaders
        name: notices-header
        namespace: notice-board
        verb: GET
      - id: table
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: tables
        name: notices-table
        namespace: notice-board
        verb: GET
EOF
```

The page shows the notice, without a reload. In the `Flex`, the marked lines are the new ones: this chapter marks them whenever a manifest comes back with a change.

![The page Notices with a table of one row: The new portal page is live, from Platform team](./img/page-table.png)

1. `apiRef` connects the table to the RESTAction `notices`.
2. The RESTAction gets the ConfigMaps with the label, and returns the name, the text and the author of each. [Write a RESTAction](../04-restactions/write-a-restaction.md) explains how.
3. The `expression` turns this list into the rows of the table. It's written in [jq](https://jqlang.org/), a small language for JSON. `.notices` is the list, and each notice becomes a row with two cells. `valueKey` says which column a cell belongs to.
4. `forPath` says where the result goes: into `dataSource`, the field of a `Table` that holds its rows.

## Watch the page update

Leave the page open, and add another notice from the terminal:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: lunch
  namespace: notice-board
  labels:
    notice: "true"
data:
  text: Lunch talk on Friday at noon
  from: Dana
EOF
```

It appears in the table by itself:

![The page Notices with two rows: Lunch talk on Friday at noon, from Dana, and The new portal page is live, from Platform team](./img/page-update.png)

The portal watches the resources behind a page, and refreshes the widgets that show them.

## Clean up

The next pages continue with the notice board, so keep it for them. To remove it, delete its namespace. The page also leaves the sidebar:

```sh
kubectl delete namespace notice-board
```

## Next steps

- [Give each row its own page](./give-each-row-its-own-page.md)
