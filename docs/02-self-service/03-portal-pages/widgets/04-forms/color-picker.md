---
title: ColorPicker
description: Pick a color in a form, from a palette or by its hex value.
sidebar_position: 10
type: how-to
---

A `ColorPicker` is a colored square that opens a palette, for things such as the color of a team or of a label. Like every input widget, it goes inside a [Form](./form.md).

![A form with a Team color field and its palette open](./img/color-picker.png)

## Create it

This form creates a ConfigMap with the color of a team:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: ColorPicker
metadata:
  name: team-color
  namespace: widget-demo
spec:
  widgetData:
    name: color
    label: Team color
    defaultValue: "#1677ff"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: color-picker-form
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
          resourceRefId: color
          successMessage: Color saved
          payload:
            apiVersion: v1
            kind: ConfigMap
          payloadToOverride:
            - name: metadata.name
              value: ${ "color-" + .json.color[1:] }
            - name: data.color
              value: ${ .json.color }
  resourcesRefs:
    items:
      - id: field
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: colorpickers
        name: team-color
        namespace: widget-demo
        verb: GET
      - id: color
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
        name: color-picker-form
        namespace: widget-demo
        verb: GET
'
```

Click the square and pick a color, or type `16a34a` into the field under the palette. Click **Create** and confirm. The new ConfigMap holds the value:

```sh
kubectl get configmap color-16a34a -n widget-demo -o yaml
```

The value is a text in hex notation: a `#`, then two digits each for red, green and blue, such as `#16a34a`. The action reads it as `.json.color`, because the field's `name` is `color`. The name of a ConfigMap can't contain a `#`, so `.json.color[1:]` leaves out the first character.

## Fields

| Field | What it does |
|---|---|
| `name` | The name the form collects the value under. Required. |
| `label` | The text beside the field |
| `required` | `true` refuses to send the form without a color |
| `defaultValue` | The color the field starts with, such as `"#1677ff"`. Put it in quotes, because YAML reads a `#` as the start of a comment. |
| `allowClear` | `true` adds a button to the palette that removes the color. The form then sends an empty text. |
| `placeholder` | The text beside the square while no color is set |
| `showText` | `false` hides the hex value beside the square |
| `size` | The size of the square: `small`, `middle` or `large` |
| `disabled` | `true` shows the color but doesn't let the user change it |
