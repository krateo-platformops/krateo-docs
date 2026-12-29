---
title: Checkbox
description: Tick any number of choices from a short list.
sidebar_position: 6
type: how-to
---

A `Checkbox` is a group of boxes, and the user ticks any number of them. Like every input widget, it goes inside a [Form](./form.md). For a long list, use a [Select](./select.md) with `mode: multiple`. For a single yes or no, use a [Switch](./switch.md).

![A form with the choices Email, Slack and Text message, the first two ticked, and a Create button](./img/checkbox.png)

## Create it

This form creates a ConfigMap that says how a team wants to hear about problems:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Checkbox
metadata:
  name: alert-channels
  namespace: widget-demo
spec:
  widgetData:
    name: channels
    label: Notify by
    required: true
    defaultValue: [email]
    options:
      - value: email
        label: Email
      - value: slack
        label: Slack
      - value: sms
        label: Text message
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: checkbox-form
  namespace: widget-demo
spec:
  widgetData:
    items:
      - resourceRefId: field
    submitActionId: create
    buttonConfig:
      primary:
        label: Create
    actions:
      rest:
        - id: create
          type: rest
          headers: []
          resourceRefId: preferences
          successMessage: Preferences created
          payload:
            apiVersion: v1
            kind: ConfigMap
            metadata:
              name: alert-preferences
          payloadToOverride:
            - name: data.channels
              value: ${ .json.channels | join(",") }
  resourcesRefs:
    items:
      - id: field
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: checkboxes
        name: alert-channels
        namespace: widget-demo
        verb: GET
      - id: preferences
        apiVersion: v1
        resource: configmaps
        namespace: widget-demo
        verb: POST
EOF
```

Put the form on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [forms]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: forms
        name: checkbox-form
        namespace: widget-demo
        verb: GET
'
```

**Email** is ticked, because it's in `defaultValue`. Tick **Slack** too, click **Create** and confirm:

```sh
kubectl get configmap alert-preferences -n widget-demo -o jsonpath='{.data.channels}'
```

This prints `email,slack`. The form collects a list with the `value` of every ticked box, here `.json.channels`. A ConfigMap holds only text, so `join` turns the list into one.

`required: true` asks for at least one tick. Without it, the list can be missing, and the expression has to allow for that: `${ .json.channels // [] | join(",") }`.

## Fields

| Field | What it does |
|---|---|
| `name` | The name the form collects the list under. Required. |
| `label` | The text beside the boxes |
| `options` | The choices, each with a `value` and an optional `label`. Required. They can come from the cluster, [as in a Select](./select.md#offer-choices-from-the-cluster). |
| `options[].disabled` | `true` shows the choice but doesn't let the user tick it |
| `defaultValue` | The list of values that are ticked at the start |
| `required` | `true` refuses to send the form while nothing is ticked |
| `disabled` | `true` locks all the boxes |
