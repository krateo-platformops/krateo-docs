---
title: Build a portal page
description: Add a page of your own to the portal with a live table and a form, using only Kubernetes resources and no front-end code.
sidebar_position: 7
type: tutorial
---

The portal's pages are Kubernetes resources, so you can add your own with `kubectl apply`. In this tutorial you build a small notice board: a page in the sidebar, a table that fills itself from the cluster, and a form that adds a notice.

You need the cluster from the [quickstart](../01-get-started/quickstart.md) with the portal open and signed in as `admin`. It takes about 15 minutes.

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

Two things made this work:

- The `krateo.io/nav-…` annotations turn a `Flex` into a page. The portal looks for them in every namespace the signed-in person can read, and builds the sidebar from what it finds.
- `resourcesRefs` lists the resources a widget uses, each with an `id`. `items` says which of them to show, and in which order.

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

`apiRef` connects the table to the RESTAction. `widgetDataTemplate` then replaces a part of `widgetData`, here the rows in `dataSource`, with the result of an expression in [jq](https://jqlang.org/), a small language for reshaping JSON.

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

A form needs a description of its fields, as a JSON schema, and an **action** that says what to do with the values. This one creates a ConfigMap. A button opens the form in a drawer at the side:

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

The ConfigMap was created with your permissions, not with the portal's. Somebody who may not create ConfigMaps in this namespace can't do it through the form either.

## 4. Clean up

```sh
kubectl delete namespace notice-board
```

The page leaves the sidebar with its namespace.

## Next steps

- [Portal model: widgets, RESTActions, live updates](./portal-model-widgets-restactions-live-updates.md) explains how the pieces work together, and who sees which page.
- [Build forms, tables and actions](./build-forms-tables-and-actions.md) has recipes for what comes next: row menus, links, drop-down lists filled from the cluster.
- [Write RESTActions](./write-restactions.md) covers several calls in a row, and APIs outside the cluster.
- To ship a page like any other software, put these resources into a Helm chart.
