---
title: Button
description: Run an action on a click, such as creating an object, opening a page or copying a text.
sidebar_position: 1
type: how-to
---

A `Button` runs an **action** when the user clicks it: it creates or deletes an object, opens a page, a drawer or a dialog, or copies a text. To put several buttons next to each other, use a [ButtonGroup](./button-group.md). To collect values from the user first, use a [Form](../04-forms/form.md).

![A purple button with a megaphone icon and the label Announce maintenance](./img/button.png)

## Create it

This button creates a ConfigMap with an announcement:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: maintenance-button
  namespace: widget-demo
spec:
  widgetData:
    label: Announce maintenance
    icon: fa-bullhorn
    clickActionId: announce
    actions:
      rest:
        - id: announce
          type: rest
          resourceRefId: announcement
          headers: []
          payload:
            apiVersion: v1
            kind: ConfigMap
            metadata:
              name: maintenance
            data:
              text: The databases restart tonight at 22:00.
          successMessage: The announcement is online.
  resourcesRefs:
    items:
      - id: announcement
        apiVersion: v1
        resource: configmaps
        namespace: widget-demo
        verb: POST
EOF
```

- `actions` holds the actions of the button, grouped by type. This one has the type `rest`, which sends a request to the Kubernetes API.
- `clickActionId` is the `id` of the action to run on a click.
- `resourceRefId` is the `id` of an entry in `resourcesRefs`. The entry says which kind of object the request is about, and `verb` says what to do: `POST` creates an object, `PATCH` and `PUT` change it, `DELETE` deletes it.
- `payload` is the object to send. `headers` adds HTTP headers to the request. It's required, but the list can be empty.

Put the button on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [buttons]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: maintenance-button
        namespace: widget-demo
        verb: GET
'
```

Click **Announce maintenance**. The portal asks for a confirmation before every request that changes something, and shows what it's going to send. Click **Confirm create**, and the ConfigMap is there:

```sh
kubectl get configmap maintenance -n widget-demo -o yaml
```

The request runs with the permissions of the user. If the user may not create ConfigMaps in the namespace, the click shows the notice **Action not permitted** and sends nothing.

## Give it another action

A button can also change or delete an object, open a page, a drawer or a dialog, copy a text, or call another service. [All actions](../../actions/index.md) has an example of each.

## Fields

| Field | What it does |
|---|---|
| `clickActionId` | The `id` of the action to run on a click. Required. |
| `actions` | The actions, grouped by type. Required. |
| `label`, `icon` | The text, and a [Font Awesome](https://fontawesome.com/search?o=r&m=free) icon in front of it |
| `type` | `primary` by default, a filled button. `default` has a border, `link` and `text` have neither. |
| `danger` | `true` draws the button in red, for actions that delete something |
| `size` | `small`, `middle` or `large` |
| `disabled`, `disabledReason` | `true` turns the button off, and the reason shows when the user points at it |
