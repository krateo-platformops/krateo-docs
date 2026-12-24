---
title: Build forms, tables and actions
description: Recipes for portal widgets that do something. Fields with choices, fields that depend on each other, row menus, confirmations and links.
sidebar_position: 11
type: how-to
---

These recipes continue the notice board from [Build a portal page](./build-a-portal-page.md). Do steps 1 to 3 there first, or read the examples and adapt them to your own page.

## Choose what a click does

A button, a form or a table row starts an **action**. You define actions in `widgetData.actions`, each with an `id`, and refer to them by that `id`:

| Action | What it does |
|---|---|
| `rest` | Creates, changes or deletes a resource, with the person's own permissions |
| `navigate` | Opens another page |
| `openDrawer` | Opens a widget in a panel at the side |
| `openModal` | Opens a widget in a dialog |

`resourceRefId` in an action names an entry of the widget's `resourcesRefs`. For a `rest` action, that entry also decides what happens: its `verb` is `POST` to create, `PATCH` to change or `DELETE` to delete.

## Describe the fields of a form

`schema` is a JSON schema, and each property becomes a field. The form checks the values against it before it sends anything:

| In the schema | In the form |
|---|---|
| `type: string` | A text field |
| `type: integer`, `minimum`, `maximum` | A number field with limits |
| `type: boolean` | A switch |
| `enum: [low, normal, high]` | A choice |
| `pattern`, `minLength`, `maxLength` | A check on the text |
| `default` | The value the field starts with |
| `required` | The fields that must be filled in |

This gives a notice a priority, and an expiry date that is asked for only when the priority is `high`:

```sh
kubectl patch form new-notice -n notice-board --type merge -p '
spec:
  widgetData:
    schema:
      type: object
      required: [text, from, priority]
      properties:
        text: {type: string, title: Notice, minLength: 5}
        from: {type: string, title: From}
        priority: {type: string, title: Priority, enum: [normal, high], default: normal}
        until: {type: string, title: Show until}
    displayingDependencies:
      - name: until
        dependsOn:
          name: priority
          conditionType: value
          value: {type: string, stringValue: high}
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
            - {name: metadata.name, value: "${ \"notice-\" + (now | floor | tostring) }"}
            - {name: data.text, value: "${ .json.text }"}
            - {name: data.from, value: "${ .json.from }"}
            - {name: data.priority, value: "${ .json.priority }"}
'
```

`payload` is the resource to send, and `payloadToOverride` fills the submitted values into it. `.json` holds all of them.

## Fill a choice from the cluster

A choice doesn't have to be fixed in the schema. This field offers the namespaces of the cluster. First a RESTAction whose result is a plain list:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: namespace-names
  namespace: notice-board
spec:
  api:
    - name: namespaces
      path: /api/v1/namespaces
  filter: "[.namespaces.items[].metadata.name]"
EOF
```

Then connect it to the field with `autocomplete`. With `closed: true` people can only choose from the list. Without it, the list is a suggestion and they can type something else:

```sh
kubectl patch form new-notice -n notice-board --type json -p '[
  {"op": "add", "path": "/spec/widgetData/schema/properties/namespace",
   "value": {"type": "string", "title": "About namespace"}},
  {"op": "add", "path": "/spec/widgetData/autocomplete",
   "value": [{"name": "namespace", "resourceRefId": "namespaces", "closed": true}]},
  {"op": "add", "path": "/spec/resourcesRefs/items/-", "value": {
    "id": "namespaces", "apiVersion": "templates.krateo.io/v1", "resource": "restactions",
    "name": "namespace-names", "namespace": "notice-board", "verb": "GET"}}
]'
```

The portal shows fields called `name` and `namespace` first, in a section of their own named **Name and location**. All other fields follow under **General**.

If the choices of one field depend on another, such as the zones of a region, use `dependencies` instead. The value of the first field reaches the RESTAction under the name in `extra.key`:

```yaml
widgetData:
  dependencies:
    - name: zone
      dependsOn: {name: region}
      resourceRefId: zones
      extra: {key: region}
```

## Add a menu to each row of a table

`rowActions` adds a menu at the end of each row. The action runs with the values of its row, so `target` can say which object it is about. This adds **Delete** to every notice:

```sh
kubectl patch table notices-table -n notice-board --type merge -p '
spec:
  widgetData:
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
            name: "${name}"
            namespace: notice-board
          confirmation:
            title: Delete this notice?
            message: It disappears from the board for everybody.
            okLabel: Delete
          successMessage: The notice is gone.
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

The row needs a `name` for this, so the template now supplies one. It isn't in `columns`, so the table doesn't show it.

## Write a good confirmation

The portal asks before every change, whether you write a text or not. Without one, it uses a general question. With `confirmation`, as above, people read what will happen in your words. Name the thing and the consequence, and put the verb on the button.

For something that can't be undone, let people type the name first:

```yaml
confirmation:
  title: Delete this database?
  message: All its data is lost.
  okLabel: Delete
  typeToConfirm:
    value: "${name}"
```

## Open a page from a row

To open a detail page when somebody clicks a row, give the table a path. Values in braces come from the row:

```sh
kubectl patch table notices-table -n notice-board --type merge \
  -p '{"spec": {"widgetData": {"rowNavigateTo": "/notices/{name}"}}}'
```

The detail page is another `Flex`. Its address has a parameter, and it has no label, so that it isn't in the sidebar:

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
EOF
```

`keyExtras` lists the parameters a widget depends on. Set it on every widget of a page whose address has parameters. The portal still works without it, but can't keep the results, so the page gets slower.

## Next steps

- [Write RESTActions](./write-restactions.md)
- Every widget and field: [frontend](/components/self-service/frontend)
