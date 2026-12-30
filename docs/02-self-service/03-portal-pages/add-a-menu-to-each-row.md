---
title: Add a menu to each row
description: Let users act on a row without leaving the table, and ask them in your own words before something is deleted.
sidebar_position: 7
type: how-to
---

A table can have a menu at the end of each row. Users can then act on a row without opening its page.

The example continues the notice board, with the table from [Give each row its own page](./give-each-row-its-own-page.md#open-it-from-the-table).

## Delete a row

This menu has one entry, **Delete**:

```sh {18-35}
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
    rowActions:
      - {actionId: delete, label: Delete, icon: fa-trash, danger: true}
    actions:
      rest:
        - id: delete
          type: rest
          headers: []
          target:
            apiVersion: v1
            resource: configmaps
            name: ${name}
            namespace: notice-board
            verb: DELETE
          confirmation:
            title: Delete this notice?
            message: It disappears from the board for all users.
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
EOF
```

Open the menu of a row and choose **Delete**:

![The table with a dialog that asks: Delete this notice?](./img/row-delete.png)

- **`rowActions`** lists the entries of the menu. Each one names the action that it runs.
- **`target`** says which resource the action works on. It takes the place of `resourceRefId`, because every row has another resource. `${name}` is the value of the row's `name` cell.
- **`confirmation`** is the question in the dialog. Without it, the dialog shows the technical details of the request. If the user should type a name before deleting, see [Delete a resource](./actions/delete-a-resource.md).

Click **Delete**, and the row disappears.

## Clean up

This removes the notice board, with everything that you created in this chapter:

```sh
kubectl delete namespace notice-board
```

## Next steps

- [All actions](./actions/index.md): open a page or a dialog, undo a change, make several changes with one click
- [All widgets](./widgets/index.md): an example for every widget
- [Give users access to a portal page](../../05-security/give-users-access-to-a-portal-page.md) (not reviewed yet)
