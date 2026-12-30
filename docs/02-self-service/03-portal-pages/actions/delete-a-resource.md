---
title: Delete a resource
description: A button that deletes a resource, after a question in your own words and a name to type.
sidebar_position: 3
type: how-to
---

A `rest` action with the verb `DELETE` deletes a resource. It can't be undone, so ask the user in your own words first. In this example, a ConfigMap stands for a database:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: orders
  namespace: action-demo
data:
  engine: PostgreSQL
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  widgetData:
    label: Delete the database
    icon: fa-trash
    danger: true
    clickActionId: delete
    actions:
      rest:
        - id: delete
          type: rest
          headers: []
          resourceRefId: database
          confirmation:
            title: Delete the database orders?
            message: All its data is lost.
            okLabel: Delete
            typeToConfirm:
              value: orders
          successMessage: The database is gone.
  resourcesRefs:
    items:
      - id: database
        apiVersion: v1
        resource: configmaps
        name: orders
        namespace: action-demo
        verb: DELETE
EOF
```

- `confirmation` replaces the text that the portal shows by default. Say in `message` what will happen, and repeat the verb in `okLabel`. It works for every `rest` and `service` action.
- `typeToConfirm` keeps the button of the dialog disabled until the user has typed the `value`. Leave it out for things that are easy to create again.

Click **Delete the database** on the [demo page](./index.md#set-up-the-demo-page). The technical details are still there, folded under **What will be sent**:

![A dialog that asks to delete the database orders, with a field to type its name and a disabled Delete button](./img/delete.png)

Type `orders` and click **Delete**. If the button is on the page of the deleted resource, add `onSuccessNavigateTo` with the path of another page, because this one has nothing left to show.
