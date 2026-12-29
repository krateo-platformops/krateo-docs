---
title: Forms and actions
description: Forms with choices from the cluster, buttons and row menus that create, change or delete a resource, and the messages around them.
sidebar_position: 2
type: how-to
---

These recipes continue the notice board from [Build a portal page](./build-a-portal-page.md). Do its steps 1 to 4 first, or adapt the examples to your own page.

## What a click can do

A button, a row of a table or a form runs an **action**. A widget defines its actions in `actions`, grouped by type, and each one has an `id`. The widget then names the action to run: a button in `clickActionId`, a form in `submitActionId`, a row of a table in `rowActions`.

An action can create, change or delete a resource, open a page, a drawer or a dialog, or copy a text. [All actions](./actions/index.md) has an example of each. The recipes on this page use `rest`, the type for resources.

A `rest` action names an entry of the widget's `resourcesRefs` in `resourceRefId`. The entry says which resource it is, and its `verb` says what happens to it: `POST` creates, `PATCH` changes and `DELETE` deletes.

The request runs with the permissions of the user. If the user may not do it, the portal shows **Action not permitted** and sends nothing.

## Describe the fields of a form

`schema` is a JSON schema, and each property becomes a field. The form checks the values against the schema before it sends anything:

| In the schema | In the form |
|---|---|
| `type: string` | A text field |
| `type: integer`, `minimum`, `maximum` | A number field with limits |
| `type: boolean` | A switch |
| `enum: [normal, high]` | A choice |
| `pattern`, `minLength`, `maxLength` | A check on the text |
| `default` | The value the field starts with |
| `required` | The fields that the user must fill in |

This gives a notice a priority. When the user chooses `high`, `displayingDependencies` adds the field **Show until**:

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
            - {name: data.until, value: "${ .json.until // \"\" }"}
'
```

`payload` holds the parts of the new resource that are always the same. `payloadToOverride` adds the values of the form, which an expression reads under `.json`. An empty or hidden field sends no value, so `// ""` puts an empty text in its place.

Reload the portal and click **New notice**. **Show until** isn't in `required`, so the form keeps it in a part called **Advanced**, which the user opens with a click.

## Offer choices from the cluster

A field can also take its choices from a RESTAction that returns a list. This one returns the names of the namespaces:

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

`autocomplete` connects the list to a new field, **About namespace**, which is under **Advanced** too:

```sh
kubectl patch form new-notice -n notice-board --type json -p '[
  {"op": "add", "path": "/spec/widgetData/schema/properties/about",
   "value": {"type": "string", "title": "About namespace"}},
  {"op": "add", "path": "/spec/widgetData/autocomplete",
   "value": [{"name": "about", "resourceRefId": "namespaces", "closed": true}]},
  {"op": "add", "path": "/spec/widgetData/actions/rest/0/payloadToOverride/-",
   "value": {"name": "data.about", "value": "${ .json.about // \"\" }"}},
  {"op": "add", "path": "/spec/resourcesRefs/items/-", "value": {
    "id": "namespaces", "apiVersion": "templates.krateo.io/v1", "resource": "restactions",
    "name": "namespace-names", "namespace": "notice-board", "verb": "GET"}}
]'
```

With `closed: true`, the user can only choose from the list. Without it, the list only suggests, and the user can type something else.

When the choices of one field depend on another, such as the zones of a region, use `dependencies`: see [Order forms for a blueprint](./advanced/order-forms-for-a-blueprint.md#load-options-and-show-fields-on-condition).

## Add buttons that change and delete a notice

The page of a notice is a good place for buttons that act on that notice. The two buttons here mark it as important, and delete it:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: notice-important
  namespace: notice-board
spec:
  keyExtras: [name]
  widgetData:
    label: Mark as important
    icon: fa-flag
    type: default
    clickActionId: mark
    actions:
      rest:
        - id: mark
          type: rest
          headers: []
          resourceRefId: notice
          payload:
            data:
              priority: high
          successMessage: The notice is marked as important.
  resourcesRefsTemplate:
    - template:
        id: notice
        apiVersion: v1
        resource: configmaps
        name: ${ .name }
        namespace: notice-board
        verb: PATCH
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: notice-delete
  namespace: notice-board
spec:
  keyExtras: [name]
  widgetData:
    label: Delete
    icon: fa-trash
    danger: true
    clickActionId: delete
    actions:
      rest:
        - id: delete
          type: rest
          headers: []
          resourceRefId: notice
          successMessage: The notice is gone.
          onSuccessNavigateTo: /notices
  resourcesRefsTemplate:
    - template:
        id: notice
        apiVersion: v1
        resource: configmaps
        name: ${ .name }
        namespace: notice-board
        verb: DELETE
EOF
```

- Which ConfigMap a button acts on depends on the page. `resourcesRefsTemplate` builds the entry of `resourcesRefs` from an expression, here with `.name`, the parameter of the path.
- `PATCH` changes only the fields in `payload`, and keeps the rest of the ConfigMap.
- `onSuccessNavigateTo` opens the notice board after the notice is deleted, because its own page has nothing left to show.

Put both into the header of the page, and let the header show a red **Important** label:

```sh
kubectl patch pageheader notice-header -n notice-board --type merge -p '
spec:
  widgetData:
    items:
      - resourceRefId: important
      - resourceRefId: delete
  widgetDataTemplate:
    - forPath: title
      expression: ${ .notice.text }
    - forPath: subtitle
      expression: ${ "From " + .notice.from }
    - forPath: tags
      expression: >
        ${ if .notice.priority == "high" then [{label: "Important", color: "red"}] else [] end }
  resourcesRefs:
    items:
      - id: important
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: notice-important
        namespace: notice-board
        verb: GET
      - id: delete
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: notice-delete
        namespace: notice-board
        verb: GET
'
```

Open a notice and click **Mark as important**. The label appears without a reload.

## Add a menu to each row

`rowActions` puts a menu at the end of each row of a table. This adds **Delete** to every notice:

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
            message: It disappears from the board for all users.
            okLabel: Delete
          successMessage: The notice is gone.
'
```

`target` takes the place of `resourceRefId`: it builds the resource from the row. `${name}` is the value of the row's `name` cell, so one action serves every row.

## Choose the words around an action

The portal asks the user to confirm every action that creates, changes or deletes something. Without a text of yours, it shows the technical details. `confirmation`, as in the row menu above, puts your own words first. For something that can't be undone, let the user type the name first: see [Delete a resource](./actions/delete-a-resource.md).

After the request, the portal shows `successMessage` or `errorMessage` in a small notice. Without an `errorMessage`, it shows the error from the Kubernetes API.

## Next steps

- [All actions](./actions/index.md), also with an undo, several changes in one click, and requests to other services
- [Form](./widgets/04-forms/form.md), [Button](./widgets/05-actions/button.md) and [Table](./widgets/02-data/table.md), with all their fields
