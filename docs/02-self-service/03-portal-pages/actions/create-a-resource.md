---
title: Create a resource
description: A button that creates a resource in the cluster, once or again with every click.
sidebar_position: 1
type: how-to
---

A `rest` action sends a request to the Kubernetes API. With the verb `POST`, it creates a resource.

The examples use the button on the [demo page](./index.md#set-up-the-demo-page).

## Create a ConfigMap

This button creates a ConfigMap with an announcement:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  widgetData:
    label: Announce maintenance
    icon: fa-bullhorn
    clickActionId: announce
    actions:
      rest:
        - id: announce
          type: rest
          headers: []
          resourceRefId: announcement
          payload:
            apiVersion: v1
            kind: ConfigMap
            metadata:
              name: maintenance
            data:
              text: The databases restart tonight at 22:00.
          successMessage: The announcement is online.
          errorMessage: The announcement could not be created.
  resourcesRefs:
    items:
      - id: announcement
        apiVersion: v1
        resource: configmaps
        namespace: action-demo
        verb: POST
EOF
```

Click **Announce maintenance**. Before every request that creates, changes or deletes something, the portal shows what it's going to send and asks the user to confirm:

![A dialog with the name of the new resource, its content as YAML, and the buttons Cancel and Confirm create](./img/create.png)

Click **Confirm create**. The portal shows the `successMessage`, and the ConfigMap is there:

```sh
kubectl get configmap maintenance -n action-demo
```

```
NAME          DATA   AGE
maintenance   1      5s
```

The action has two parts:

- **Where the request goes:** `resourceRefId` is the `id` of an entry in `resourcesRefs`. The entry says which kind of resource it is, in which namespace, and what to do with it: the `verb`.
- **What it sends:** `payload` is the new resource. `headers` adds HTTP headers to the request. It's required, but the list can be empty.

Click the button a second time to see the `errorMessage`, because a ConfigMap with this name exists already. The error of the Kubernetes API is under **Details**. Without an `errorMessage`, the portal shows a general text.

The request runs with the permissions of the user. If the user may not create ConfigMaps in the namespace, the click shows **Action not permitted** and sends nothing.

## Create another one with every click

The first button works only once, because the name of its ConfigMap is always the same. This one puts the time of the click into the name:

```sh {23-25}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  widgetData:
    label: Announce maintenance
    icon: fa-bullhorn
    clickActionId: announce
    actions:
      rest:
        - id: announce
          type: rest
          headers: []
          resourceRefId: announcement
          payload:
            apiVersion: v1
            kind: ConfigMap
            data:
              text: The databases restart tonight at 22:00.
          payloadToOverride:
            - name: metadata.name
              value: announcement-{unix}
          successMessage: The announcement is online.
          errorMessage: The announcement could not be created.
  resourcesRefs:
    items:
      - id: announcement
        apiVersion: v1
        resource: configmaps
        namespace: action-demo
        verb: POST
EOF
```

Click the button and confirm, twice. There are two new ConfigMaps:

```sh
kubectl get configmaps -n action-demo
```

```
NAME                      DATA   AGE
announcement-1798640338   1      8s
announcement-1798640342   1      4s
kube-root-ca.crt          1      25s
maintenance               1      22s
```

`payloadToOverride` sets fields of the payload at the moment of the click. `name` is the path to the field, and `value` is its new value. In the value, the portal replaces two texts:

- `{unix}` becomes the time in seconds, such as `1798640338`.
- `{now}` becomes the date and time, such as `2026-12-30T14:07:40.830Z`.

In a form, `payloadToOverride` also puts what the user typed into the payload. [Add a form](../add-a-form.md) shows how.

To open another page when the resource is there, see [Open a page after a change](./open-a-page-after-a-change.md). [Fields of an action](./action-fields.md#rest) lists everything else that a `rest` action can do.
