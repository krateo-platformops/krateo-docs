---
title: Alert
description: Show a message on the page that the user must not miss, such as planned maintenance.
sidebar_position: 1
type: how-to
---

An `Alert` is a colored box with a message, above or between the other widgets. If the message is all there is to show, use a [Result](./result.md).

![A yellow alert with the title Maintenance this week and a line for each of two maintenance windows](./img/alert.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Alert
metadata:
  name: maintenance-notice
  namespace: widget-demo
spec:
  widgetData:
    type: warning
    showIcon: true
    title: Maintenance on Friday
    description: The orders database is read-only from 18:00 to 19:00.
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [alerts]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: alerts
        name: maintenance-notice
        namespace: widget-demo
        verb: GET
'
```

The page shows a yellow box with an exclamation mark. `type` sets the color and the icon.

## Fill it from the cluster

Here, each maintenance window is a ConfigMap with the label `alert=maintenance`:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: maintenance-orders
  namespace: widget-demo
  labels: {alert: maintenance}
data:
  text: "Friday, 18:00 to 19:00: the orders database is read-only"
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: maintenance-registry
  namespace: widget-demo
  labels: {alert: maintenance}
data:
  text: "Saturday, 08:00 to 08:30: no new images in the registry"
EOF
```

The alert shows a line for each. When there are none, it turns green:

```sh {19-21,23,25-33}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: alert-maintenance
  namespace: widget-demo
spec:
  api:
    - name: windows
      path: /api/v1/namespaces/widget-demo/configmaps?labelSelector=alert%3Dmaintenance
      filter: "[.windows.items[].data.text]"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Alert
metadata:
  name: maintenance-notice
  namespace: widget-demo
spec:
  apiRef:
    name: alert-maintenance
    namespace: widget-demo
  widgetData:
    type: success
    showIcon: true
    title: No maintenance this week
  widgetDataTemplate:
    - forPath: type
      expression: ${ if .windows == [] then "success" else "warning" end }
    - forPath: title
      expression: >
        ${ if .windows == [] then "No maintenance this week" else "Maintenance this week" end }
    - forPath: rows
      expression: ${ .windows }
EOF
```

`.windows` is the list of texts that the RESTAction returned. `rows` takes it as it is. Delete the ConfigMaps, and the alert changes by itself:

```sh
kubectl delete configmap -l alert=maintenance -n widget-demo
```

## Alert, Result or notice

| To tell the user… | Use |
|---|---|
| something about the page that they need while working on it | an `Alert` |
| the one thing a page or card has to say, such as "No databases yet" | a [Result](./result.md) |
| that their click worked or failed | no widget. An action that changes something shows a small notice at the bottom left of the page, which disappears after a few seconds. The action's `successMessage` and `errorMessage` set its text: see [Create a resource](../../actions/create-a-resource.md). |

## Fields

| Field | What it does |
|---|---|
| `title` | The message, in a few words. Required. |
| `description` | The rest of the message, below the title |
| `type` | `info` (gray), `success` (green), `warning` (yellow) or `error` (red). `info` by default. |
| `showIcon` | `true` shows an icon that fits the `type` |
| `rows` | A list of short lines below the description |
| `rowsFold` | Hides the rows behind a button: `{label: Show the 14 services}` |
| `details` | A long text, such as an error from a server, behind a **Details** button |
| `tag` | A short label beside the title, such as `CrashLoopBackOff` |
| `actions` | Buttons in the box. Each entry has a `resourceRefId`, the `id` of a [Button](../05-actions/button.md) in `resourcesRefs`. |
| `closable` | `true` adds a button to close the alert. It's back when the user reloads the page. |
| `compact` | `true` puts the title and the description on one line, in a smaller box |
| `banner` | `true` leaves out the frame, for a message across the top of a page |
