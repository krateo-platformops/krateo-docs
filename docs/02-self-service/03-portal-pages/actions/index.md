---
title: All actions
description: Everything a click can do in the portal, each with an example to run. Start with the demo page that the examples draw on.
slug: /self-service/portal-pages/actions
sidebar_label: Overview
sidebar_position: 0
type: reference
---

An **action** is what happens when the user clicks a button or a row, or submits a form. It's a part of the widget's YAML: the widget lists its actions in `actions`, grouped by type, and names the one to run.

Every action has a page here with an example you can run. The examples are independent: read only the ones you need, in any order. When a page shows a manifest again with a change, the new lines are marked.

## Set up the demo page

The examples use one button on one page of the portal. Create both once, on a cluster with Krateo, such as the one from the [quickstart](../../../01-get-started/quickstart.md):

```sh
kubectl create namespace action-demo

kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: action-demo
  namespace: action-demo
  annotations:
    krateo.io/nav-path: /action-demo
    krateo.io/nav-label: Action demo
    krateo.io/nav-icon: fa-bolt
spec:
  widgetData:
    allowedResources: [buttons]
    items:
      - resourceRefId: button
  resourcesRefs:
    items:
      - id: button
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: demo-button
        namespace: action-demo
        verb: GET
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  widgetData:
    label: Copy a greeting
    clickActionId: greet
    actions:
      copy:
        - id: greet
          type: copy
          text: Hello from the portal
EOF
```

Sign in to the portal as `admin`, reload it and open **Action demo** in the sidebar. Leave it open: each example gives the button another action, and the portal redraws it by itself.

## Find an action

| Action | Type | What it does |
|---|---|---|
| [Create a resource](./create-a-resource.md) | `rest` | Creates a resource in the cluster |
| [Change a resource](./change-a-resource.md) | `rest` | Changes some fields of a resource, and can offer an undo |
| [Delete a resource](./delete-a-resource.md) | `rest` | Deletes a resource, after a question in your own words |
| [Make several changes](./make-several-changes.md) | `rest` | Sends several requests after one click |
| [Open a page after a change](./open-a-page-after-a-change.md) | `rest` | Opens a page when a request succeeded, or when a composition is installed |
| [Open a page](./open-a-page.md) | `navigate` | Opens a page of the portal, or another site |
| [Open a drawer](./open-a-drawer.md) | `openDrawer` | Shows a widget in a panel at the side of the page |
| [Open a dialog](./open-a-dialog.md) | `openModal` | Shows a widget in a window in the middle of the page |
| [Close a drawer or a dialog](./close-a-drawer-or-a-dialog.md) | `dismiss` | Closes the drawer or the dialog that the button is in |
| [Copy a text](./copy-a-text.md) | `copy` | Puts a text on the clipboard |
| [Call another service](./call-another-service.md) | `service` | Changes something in a service outside the Kubernetes API |

[Fields of an action](./action-fields.md) lists every field of each type.

## Where an action can run

The examples use a [Button](../widgets/05-actions/button.md), but the same actions work in other widgets. Only the field that names the action is different:

| Widget | The action runs when the user | Field with its `id` |
|---|---|---|
| [Button](../widgets/05-actions/button.md) | clicks it | `clickActionId` |
| [Card](../widgets/01-layout/card.md) | clicks it | `clickActionId`, with the actions in `widgetActions` instead of `actions` |
| [Form](../widgets/04-forms/form.md) | submits it | `submitActionId` |
| [Table](../widgets/02-data/table.md) | clicks a row, or an entry of the row's menu | `rowClickActionId`, `rowActions[].actionId` |
| [Listy](../widgets/02-data/listy.md) | clicks an entry of an item's menu | `itemTemplate.rowActions[].actionId` |

In a table, an action can use the values of the row: `${name}` is the value of the row's `name` cell. [Add a menu to each row](../add-a-menu-to-each-row.md) has an example. In a form, it can use what the user typed: see [Add a form](../add-a-form.md).

## Clean up

```sh
kubectl delete namespace action-demo
```
