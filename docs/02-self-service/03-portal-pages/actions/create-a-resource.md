---
title: Create a resource
description: A button that creates a resource in the cluster, the messages after it, and how to wait until a composition is installed.
sidebar_position: 1
type: how-to
---

A `rest` action sends a request to the Kubernetes API. With the verb `POST`, it creates a resource. This button creates a ConfigMap with an announcement:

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

The action has two parts:

- **Where the request goes:** `resourceRefId` is the `id` of an entry in `resourcesRefs`. The entry says which kind of resource it is, in which namespace, and what to do with it: the `verb`.
- **What it sends:** `payload` is the new resource. `headers` adds HTTP headers to the request. It's required, but the list can be empty.

Click **Announce maintenance** on the [demo page](./index.md#set-up-the-demo-page). Before every request that creates, changes or deletes something, the portal shows what it's going to send and asks the user to confirm:

![A dialog with the name of the new resource, its content as YAML, and the buttons Cancel and Confirm create](./img/create.png)

Click **Confirm create**. The portal shows the `successMessage`, and the ConfigMap is there:

```sh
kubectl get configmap maintenance -n action-demo -o yaml
```

Click the button a second time to see the `errorMessage`, because a ConfigMap with this name exists already. Without an `errorMessage`, the portal shows a general text, with the error of the Kubernetes API under **Details**.

The request runs with the permissions of the user. If the user may not create ConfigMaps in the namespace, the click shows **Action not permitted** and sends nothing.

## Use the values of a form

In a [Form](../widgets/04-forms/form.md), `payloadToOverride` puts the values that the user typed into the payload. [Add a form](../add-a-form.md) has an example.

## Open a page afterwards

`onSuccessNavigateTo` opens a page of the portal as soon as the request succeeds:

```yaml
successMessage: The announcement is online.
onSuccessNavigateTo: /compositions
```

A composition needs more time: the request returns at once, but Krateo still has to install it. `onEventNavigateTo` shows a message, waits for a Kubernetes event about the new resource, and then opens the page:

```yaml
onEventNavigateTo:
  eventReason: CompositionCreated
  url: /compositions
  timeout: 120
  loadingMessage: Krateo is installing the game…
```

- `eventReason` is the event to wait for. Krateo records `CompositionCreated` when the Helm release of the composition is installed. The application itself may still be starting then.
- `timeout` is in seconds, 50 by default. If no event arrives in time, the portal says so.
- The events reach the portal through Krateo's observability components, so these must be installed.

[Write your own order form](../advanced/write-your-own-order-form.md) has a complete form that uses it.
