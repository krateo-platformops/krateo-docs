---
title: Give each row its own page
description: Create one page that shows the details of any row, and open it with a click on the table.
sidebar_position: 2
type: how-to
---

A table has room for a few values. For the rest, open a page with a click on the row. You need only one page for all rows: its address says which one to show.

The examples continue the notice board from [Build a portal page](./build-a-portal-page.md).

## Create a page with a parameter

A path can have a parameter, in braces. The page with the path `/notices/{name}` opens at `/notices/welcome`, `/notices/lunch` and so on:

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
      path: ${ "/api/v1/namespaces/notice-board/configmaps/" + (.name // "welcome") }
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

Reload the portal, so that it finds the new page. Then change the address to `/notices/lunch`:

![A page with the heading Lunch talk on Friday at noon, and below it From Dana](./img/notice-page.png)

1. The address ends with `lunch`, so the parameter `name` has the value `lunch`.
2. `keyExtras` lists the parameters that a widget uses. The heading gets only these.
3. The portal runs the RESTAction `notice` for the heading, and sends the parameter as an [extra](../04-restactions/pass-values-to-a-restaction.md). `.name` is `lunch`, so the RESTAction gets that ConfigMap. Without a parameter, it gets `welcome`.
4. The heading shows its text and its author.

The page has no `krateo.io/nav-label`, so it isn't in the sidebar.

## Open it from the table

`rowNavigateTo` makes the rows of the table clickable:

```sh {17,22}
kubectl apply -f - <<'EOF'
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
    rowNavigateTo: /notices/{name}
  widgetDataTemplate:
    - forPath: dataSource
      expression: >
        ${ [ .notices[] | [
          {valueKey: "name", kind: "jsonSchemaType", type: "string", stringValue: .name},
          {valueKey: "text", kind: "jsonSchemaType", type: "string", stringValue: .text},
          {valueKey: "from", kind: "jsonSchemaType", type: "string", stringValue: .from}
        ] ] }
EOF
```

Open **Notices** and click a row. `{name}` takes the value of the row's `name` cell, so each row has the new cell `name`. It isn't in `columns`, so the table doesn't show it.

## Next steps

- [Add a form](./add-a-form.md)
