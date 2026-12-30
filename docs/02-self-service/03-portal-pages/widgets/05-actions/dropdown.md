---
title: Dropdown
description: Hide buttons behind a menu that opens on a click.
sidebar_position: 3
type: how-to
---

A `Dropdown` is a small button with three dots that opens a menu of other [buttons](./button.md). Use it for actions that users rarely need, or that they shouldn't click by accident. Buttons that users need often belong next to each other in a [ButtonGroup](./button-group.md).

![An open menu under a button with three dots, with the entries Pause and Delete](./img/dropdown.png)

## Create it

The menu in this example acts on a ConfigMap with the settings of a nightly report:

```sh
kubectl create configmap nightly-report -n widget-demo --from-literal=enabled=true
```

A `Dropdown` holds `Button` widgets, so the manifest has two buttons and the menu. **Pause** changes the ConfigMap, and **Delete** deletes it:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: pause-report
  namespace: widget-demo
spec:
  widgetData:
    label: Pause
    icon: fa-pause
    type: text
    clickActionId: pause
    actions:
      rest:
        - id: pause
          type: rest
          resourceRefId: report
          headers: []
          payload:
            data:
              enabled: "false"
          successMessage: The report is paused.
  resourcesRefs:
    items:
      - id: report
        apiVersion: v1
        resource: configmaps
        name: nightly-report
        namespace: widget-demo
        verb: PATCH
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: delete-report
  namespace: widget-demo
spec:
  widgetData:
    label: Delete
    icon: fa-trash
    type: text
    danger: true
    clickActionId: delete
    actions:
      rest:
        - id: delete
          type: rest
          resourceRefId: report
          headers: []
          successMessage: The report is deleted.
  resourcesRefs:
    items:
      - id: report
        apiVersion: v1
        resource: configmaps
        name: nightly-report
        namespace: widget-demo
        verb: DELETE
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Dropdown
metadata:
  name: report-actions
  namespace: widget-demo
spec:
  widgetData:
    allowedResources: [buttons]
    ariaLabel: More actions
    placement: bottomLeft
    items:
      - resourceRefId: pause
      - resourceRefId: delete
  resourcesRefs:
    items:
      - id: pause
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: pause-report
        namespace: widget-demo
        verb: GET
      - id: delete
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: delete-report
        namespace: widget-demo
        verb: GET
EOF
```

`resourcesRefs` lists the buttons, and `items` says which of them the menu shows and in which order. `ariaLabel` is the name of the menu, which the portal shows when the user points at the three dots.

Put the menu on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [dropdowns]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: dropdowns
        name: report-actions
        namespace: widget-demo
        verb: GET
'
```

Click the three dots, then **Pause**, and confirm. A `PATCH` changes only the fields in `payload` and keeps the rest of the object:

```sh
kubectl get configmap nightly-report -n widget-demo -o yaml
```

## Change the menu with the state of the object

The report is paused now, so the menu should offer **Resume** instead of **Pause**. For that, a RESTAction reads the ConfigMap, and the menu chooses its entries from the answer:

```sh {49-51,56-63,72-77}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: resume-report
  namespace: widget-demo
spec:
  widgetData:
    label: Resume
    icon: fa-play
    type: text
    clickActionId: resume
    actions:
      rest:
        - id: resume
          type: rest
          resourceRefId: report
          headers: []
          payload:
            data:
              enabled: "true"
          successMessage: The report is on again.
  resourcesRefs:
    items:
      - id: report
        apiVersion: v1
        resource: configmaps
        name: nightly-report
        namespace: widget-demo
        verb: PATCH
---
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: dropdown-report
  namespace: widget-demo
spec:
  api:
    - name: report
      path: /api/v1/namespaces/widget-demo/configmaps/nightly-report
      filter: .report.data
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Dropdown
metadata:
  name: report-actions
  namespace: widget-demo
spec:
  apiRef:
    name: dropdown-report
    namespace: widget-demo
  widgetData:
    allowedResources: [buttons]
    ariaLabel: More actions
    placement: bottomLeft
    items: []
  widgetDataTemplate:
    - forPath: items
      expression: >
        ${ [
          {resourceRefId: (if .report.enabled == "true" then "pause" else "resume" end)},
          {resourceRefId: "delete"}
        ] }
  resourcesRefs:
    items:
      - id: pause
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: pause-report
        namespace: widget-demo
        verb: GET
      - id: resume
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: resume-report
        namespace: widget-demo
        verb: GET
      - id: delete
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: delete-report
        namespace: widget-demo
        verb: GET
EOF
```

`.report` is the `data` of the ConfigMap, which the RESTAction returned. Open the menu again: it offers **Resume**. Click it and confirm, and the next time the menu opens, it offers **Pause**.

## Fields

| Field | What it does |
|---|---|
| `items` | The buttons in the menu, in order. Each `resourceRefId` is the `id` of an entry in `resourcesRefs`. Required. |
| `allowedResources` | The kinds of widget the menu may hold. Always `[buttons]`. Required. |
| `ariaLabel` | The name of the menu, for screen readers and as a hint when the user points at it. Required. |
| `label` | A text beside the three dots |
| `placement` | Where the menu opens: `bottomRight` by default, `bottomLeft`, `topLeft` or `topRight` |
