---
title: ButtonGroup
description: Put several buttons in a row, with even gaps between them.
sidebar_position: 2
type: how-to
---

A `ButtonGroup` puts [buttons](./button.md) next to each other, with the same gap between all of them. To hide actions that users rarely need, put the buttons in a [Dropdown](./dropdown.md) instead.

![Three buttons in a row: Open the dashboard, Read the runbook and Call the team](./img/button-group.png)

## Create it

A `ButtonGroup` holds `Button` widgets, so this manifest creates three of them first. Each one opens a web address in a new browser tab:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: open-dashboard
  namespace: widget-demo
spec:
  widgetData:
    label: Open the dashboard
    icon: fa-chart-line
    clickActionId: open
    actions:
      navigate:
        - id: open
          type: navigate
          path: https://grafana.example.com
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: read-runbook
  namespace: widget-demo
spec:
  widgetData:
    label: Read the runbook
    icon: fa-book
    type: default
    clickActionId: open
    actions:
      navigate:
        - id: open
          type: navigate
          path: https://wiki.example.com/runbook
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: call-team
  namespace: widget-demo
spec:
  widgetData:
    label: Call the team
    icon: fa-phone
    type: default
    clickActionId: open
    actions:
      navigate:
        - id: open
          type: navigate
          path: https://oncall.example.com
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: ButtonGroup
metadata:
  name: on-call-links
  namespace: widget-demo
spec:
  widgetData:
    allowedResources: [buttons]
    items:
      - resourceRefId: dashboard
      - resourceRefId: runbook
      - resourceRefId: team
  resourcesRefs:
    items:
      - id: dashboard
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: open-dashboard
        namespace: widget-demo
        verb: GET
      - id: runbook
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: read-runbook
        namespace: widget-demo
        verb: GET
      - id: team
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: call-team
        namespace: widget-demo
        verb: GET
EOF
```

`resourcesRefs` lists the buttons, and `items` says which of them to show and in which order.

Put the group on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [buttongroups]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttongroups
        name: on-call-links
        namespace: widget-demo
        verb: GET
'
```

The page shows the three buttons in a row. Only the first one is filled, because the other two have `type: default`. That way, the action that most users need stands out.

## Fields

| Field | What it does |
|---|---|
| `items` | The buttons to show, in order. Each `resourceRefId` is the `id` of an entry in `resourcesRefs`. Required. |
| `allowedResources` | The kinds of widget the group may hold. Always `[buttons]`. Required. |
| `alignment` | `left` by default, or `center` or `right` |
| `orientation` | `horizontal` by default. `vertical` puts the buttons under each other. |
| `size` | The gap between the buttons: `small` by default, `middle` or `large` |
| `wrap` | `true` continues on the next line when the row is too long for the page |
