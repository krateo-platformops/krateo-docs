---
title: Change a resource
description: A button that changes one field of a resource, with an Undo button in the message that follows.
sidebar_position: 2
type: how-to
---

A `rest` action with the verb `PATCH` changes a resource.

The examples use the button on the [demo page](./index.md#set-up-the-demo-page).

## Change a field

This ConfigMap holds a setting, and the button turns it on:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: shop-settings
  namespace: action-demo
data:
  maintenance: "off"
  color: blue
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  widgetData:
    label: Turn on maintenance
    icon: fa-wrench
    clickActionId: turn-on
    actions:
      rest:
        - id: turn-on
          type: rest
          headers: []
          resourceRefId: settings
          payload:
            data:
              maintenance: "on"
          successMessage: The shop is in maintenance.
          undo:
            restore:
              - {name: data.maintenance, value: "off"}
  resourcesRefs:
    items:
      - id: settings
        apiVersion: v1
        resource: configmaps
        name: shop-settings
        namespace: action-demo
        verb: PATCH
EOF
```

Click **Turn on maintenance** and confirm. For ten seconds, the message has the **Undo** button:

![A message that the shop is in maintenance, with an Undo button](./img/change.png)

- The entry in `resourcesRefs` needs the `name` of the resource, because it exists already.
- `payload` has only the fields to change. The others stay as they are, here `color`. With the verb `PUT`, the payload replaces the whole resource instead.
- `undo` adds an **Undo** button to the message after the change. `restore` lists the fields to put back, with their old values. A click on **Undo** sends a request like the first one, so the portal asks for a confirmation again.

## Take the old value from the cluster

The example knows the old value, because the setting is either on or off. Usually it has to come from the resource. Read it with a RESTAction, and fill `restore` with a template:

```sh {19-21,23-25,28,34-35,37-40}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: shop-settings
  namespace: action-demo
spec:
  api:
    - name: settings
      path: /api/v1/namespaces/action-demo/configmaps/shop-settings
      filter: .settings.data
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  apiRef:
    name: shop-settings
    namespace: action-demo
  widgetData:
    label: Paint the shop green
    icon: fa-paintbrush
    clickActionId: paint
    actions:
      rest:
        - id: paint
          type: rest
          headers: []
          resourceRefId: settings
          payload:
            data:
              color: green
          successMessage: The shop is green.
          undo:
            restore: []
  widgetDataTemplate:
    - forPath: actions.rest[0].undo.restore
      expression: '${ [ {name: "data.color", value: .settings.color} ] }'
  resourcesRefs:
    items:
      - id: settings
        apiVersion: v1
        resource: configmaps
        name: shop-settings
        namespace: action-demo
        verb: PATCH
EOF
```

Click **Paint the shop green** and confirm. Click **Undo**, confirm again, and look at the color:

```sh
kubectl get configmap shop-settings -n action-demo -o jsonpath='{.data.color}'
```

```
blue
```

1. The RESTAction reads the ConfigMap when the page opens, so the button knows that the color is `blue`.
2. The expression in `widgetDataTemplate` puts this value into `restore`.
3. **Undo** sends it, so the shop is blue again.

## Check that the change took effect

Kubernetes sometimes accepts a request but ignores a part of it, for example a field that the resource type doesn't have. A ConfigMap has no field `locked`, so this button can't work:

```sh {19,21}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  widgetData:
    label: Lock the settings
    icon: fa-lock
    clickActionId: lock
    actions:
      rest:
        - id: lock
          type: rest
          headers: []
          resourceRefId: settings
          payload:
            locked: true
          successMessage: The settings are locked.
          verify: ${ .response.locked == true }
  resourcesRefs:
    items:
      - id: settings
        apiVersion: v1
        resource: configmaps
        name: shop-settings
        namespace: action-demo
        verb: PATCH
EOF
```

Click **Lock the settings** and confirm:

![A warning that the server accepted the request, but the change did not take effect](./img/verify.png)

`verify` is an expression that checks the answer of the Kubernetes API, which is `.response`. If the result isn't `true`, the user gets this warning. Without `verify`, the portal would show the `successMessage`.
