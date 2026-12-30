---
title: Build a portal page
description: Add a page of your own to the portal with a live table, a form and a page for each row, using only Kubernetes resources and no front-end code.
sidebar_position: 1
type: tutorial
---

The portal's pages are Kubernetes resources, so you can add your own with `kubectl apply`. In this tutorial you build a small notice board: a page in the sidebar, a table that fills itself from the cluster, a form that adds a notice, and a page for each notice.

You need the cluster from the [quickstart](../../01-get-started/quickstart.md) with the portal open and signed in as `admin`. It takes about 20 minutes.

## 1. Add an empty page

Everything on a page is a **widget**: a heading, a table, a button. A page itself is a widget too, a `Flex`, which puts other widgets below or next to each other. Create a namespace and a page with a heading:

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
    allowedResources: [pageheaders]
    vertical: true
    gap: large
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
    subtitle: What everybody on the platform should know
  resourcesRefs:
    items: []
EOF
```

Reload the portal. **Notices** is in the sidebar, and it opens your page.

The `Flex` is the page, and the `PageHeader` is a widget inside it. The `Flex` refers to it in two places:

- `resourcesRefs` says where to find the `PageHeader`, and gives it an `id`: here, `header`.
- `widgetData.items` says which widgets to show, by their `id`, and in which order.

The `krateo.io/nav-…` annotations are what makes this `Flex` a page. The portal looks for them in every namespace where the signed-in user may list `Flex` resources, and builds the sidebar from what it finds.

## 2. Fill a table from the cluster

A notice will be a ConfigMap with the label `notice: "true"`. Create the first one:

```sh
kubectl create configmap welcome -n notice-board \
  --from-literal=text="The new portal page is live" --from-literal=from="Platform team"
kubectl label configmap welcome -n notice-board notice=true
```

To get data onto a page you need a **RESTAction**. It describes one or more API calls, here to the Kubernetes API, and turns the answer into what the page needs:

```sh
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
      - valueKey: text
        title: Notice
      - valueKey: from
        title: From
    dataSource: []
  widgetDataTemplate:
    - forPath: dataSource
      expression: >
        ${ [ .notices[] | [
          {valueKey: "text", kind: "jsonSchemaType", type: "string", stringValue: .text},
          {valueKey: "from", kind: "jsonSchemaType", type: "string", stringValue: .from}
        ] ] }
EOF
```

`apiRef` connects the table to the RESTAction. `widgetDataTemplate` then replaces a part of `widgetData`, here the rows in `dataSource`, with the result of an expression in [jq](https://jqlang.org/), a small language for reshaping JSON. In the expression, `.notices` is the result of the RESTAction's call named `notices`, and the rest turns each notice in it into a row of the table.

Put the table on the page:

```sh
kubectl patch flex page-notices -n notice-board --type json -p '[
  {"op": "add", "path": "/spec/widgetData/allowedResources/-", "value": "tables"},
  {"op": "add", "path": "/spec/widgetData/items/-", "value": {"resourceRefId": "table"}},
  {"op": "add", "path": "/spec/resourcesRefs/items/-", "value": {
    "id": "table", "apiVersion": "widgets.templates.krateo.io/v1beta1",
    "resource": "tables", "name": "notices-table", "namespace": "notice-board", "verb": "GET"}}
]'
```

The page now shows your notice. Leave it open and add another from the terminal:

```sh
kubectl create configmap lunch -n notice-board \
  --from-literal=text="Lunch talk on Friday at noon" --from-literal=from="Dana"
kubectl label configmap lunch -n notice-board notice=true
```

It appears in the table by itself. The portal watches the resources a page is made of, and refreshes the widgets that show them.

## 3. Add a form

A form needs a description of its fields, as a JSON schema, and an **action** that says what happens when the user submits it. This one creates a ConfigMap from the values. A button opens the form in a drawer at the side:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: new-notice
  namespace: notice-board
spec:
  widgetData:
    schema:
      type: object
      required: [text, from]
      properties:
        text: {type: string, title: Notice}
        from: {type: string, title: From}
    submitActionId: create
    actions:
      rest:
        - id: create
          type: rest
          headers: []
          resourceRefId: notice
          successMessage: The notice is on the board.
          payload:
            apiVersion: v1
            kind: ConfigMap
            metadata:
              labels: {notice: "true"}
          payloadToOverride:
            - {name: metadata.name, value: '${ "notice-" + (now | floor | tostring) }'}
            - {name: data.text, value: "${ .json.text }"}
            - {name: data.from, value: "${ .json.from }"}
  resourcesRefs:
    items:
      - id: notice
        apiVersion: v1
        resource: configmaps
        name: new-notice
        namespace: notice-board
        verb: POST
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: new-notice
  namespace: notice-board
spec:
  widgetData:
    label: New notice
    icon: fa-plus
    type: primary
    clickActionId: open
    actions:
      openDrawer:
        - id: open
          type: openDrawer
          resourceRefId: form
          title: New notice
  resourcesRefs:
    items:
      - id: form
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: forms
        name: new-notice
        namespace: notice-board
        verb: GET
EOF

kubectl patch flex page-notices -n notice-board --type json -p '[
  {"op": "add", "path": "/spec/widgetData/allowedResources/-", "value": "buttons"},
  {"op": "add", "path": "/spec/widgetData/items/-", "value": {"resourceRefId": "new"}},
  {"op": "add", "path": "/spec/resourcesRefs/items/-", "value": {
    "id": "new", "apiVersion": "widgets.templates.krateo.io/v1beta1",
    "resource": "buttons", "name": "new-notice", "namespace": "notice-board", "verb": "GET"}}
]'
```

On the page, click **New notice**, fill in both fields and submit. The portal asks you to confirm, because the form writes to the cluster. Then the notice is in the table, and it's an ordinary ConfigMap:

```sh
kubectl get configmaps -n notice-board -l notice=true
```

The ConfigMap was created with your permissions, not with the portal's. A user who may not create ConfigMaps in this namespace can't do it through the form either.

## 4. Give each notice its own page

A path can have a parameter, written in braces. The page at `/notices/{name}` opens at `/notices/welcome`, at `/notices/lunch` and so on, and shows the notice with that name:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: page-notice
  namespace: notice-board
  annotations:
    krateo.io/nav-path: /notices/{name}
spec:
  keyExtras: [name]
  widgetData:
    allowedResources: [pageheaders]
    items:
      - resourceRefId: header
  resourcesRefs:
    items:
      - id: header
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: pageheaders
        name: notice-header
        namespace: notice-board
        verb: GET
---
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: notice
  namespace: notice-board
spec:
  api:
    - name: notice
      path: ${ "/api/v1/namespaces/notice-board/configmaps/" + .name }
      filter: .notice.data
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: PageHeader
metadata:
  name: notice-header
  namespace: notice-board
spec:
  keyExtras: [name]
  apiRef:
    name: notice
    namespace: notice-board
  widgetData:
    title: Notice
  widgetDataTemplate:
    - forPath: title
      expression: ${ .notice.text }
    - forPath: subtitle
      expression: ${ "From " + .notice.from }
  resourcesRefs:
    items: []
EOF
```

- The page has no `krateo.io/nav-label`, so it isn't in the sidebar.
- The RESTAction reads the parameter as `.name`, and puts it at the end of its `path`. It therefore gets one ConfigMap instead of a list.
- `keyExtras` lists the parameters that a widget uses. A widget receives only the parameters it lists: without `keyExtras`, `.name` is empty, and the portal can't show the header.

Now make each row of the table open its page:

```sh
kubectl patch table notices-table -n notice-board --type merge -p '
spec:
  widgetData:
    rowNavigateTo: /notices/{name}
  widgetDataTemplate:
    - forPath: dataSource
      expression: >
        ${ [ .notices[] | [
          {valueKey: "name", kind: "jsonSchemaType", type: "string", stringValue: .name},
          {valueKey: "text", kind: "jsonSchemaType", type: "string", stringValue: .text},
          {valueKey: "from", kind: "jsonSchemaType", type: "string", stringValue: .from}
        ] ] }
'
```

`rowNavigateTo` takes `{name}` from the row's `name` cell, so the expression now adds that cell. No column shows it, because `columns` doesn't list it.

Reload the portal, so that it finds the new page, and click a row.

## 5. Clean up

The next pages continue with the notice board. If you want to stop here, delete its namespace, and the page leaves the sidebar:

```sh
kubectl delete namespace notice-board
```

## Next steps

- [Forms and actions](./forms-and-actions.md): fields with choices, buttons that change or delete a notice, and a menu on each row
- [All widgets](./widgets/index.md): an example for every widget
- [Write a RESTAction](../04-restactions/write-a-restaction.md): several calls in a row, and APIs outside the cluster
