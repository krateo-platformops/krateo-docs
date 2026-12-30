---
title: Delete a resource
description: A button that deletes a resource, after a question in your own words and a name to type.
sidebar_position: 3
type: how-to
---

A `rest` action with the verb `DELETE` deletes a resource. It can't be undone, so ask the user in your own words first.

The example uses the button on the [demo page](./index.md#set-up-the-demo-page). A ConfigMap stands for a database:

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

Click **Delete the database**:

![A dialog that asks to delete the database orders, with a field to type its name and a disabled Delete button](./img/delete.png)

Type `orders` and click **Delete**. The ConfigMap is gone:

```sh
kubectl get configmap orders -n action-demo
```

```
Error from server (NotFound): configmaps "orders" not found
```

- `confirmation` replaces the text that the portal shows by default. Say in `message` what will happen, and repeat the verb in `okLabel`. The technical details are still there, folded under **What will be sent**.
- `typeToConfirm` keeps the button of the dialog disabled until the user has typed the `value`. Leave it out for things that are easy to create again.

`confirmation` works for every `rest` and `service` action. [Fields of an action](./action-fields.md#confirmation) lists what else the dialog can show, such as a warning.

If the button is on the page of the deleted resource, that page has nothing left to show. [Open another one](./open-a-page-after-a-change.md) after the click.
