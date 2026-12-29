---
title: InputNumber
description: A number field in a form, with a lowest and a highest value.
sidebar_position: 3
type: how-to
---

An `InputNumber` is a field for a whole number, with arrows to raise and lower it. Like every input widget, it goes inside a [Form](./form.md). When the user picks a rough amount in a fixed range, such as a percentage, a [Slider](./slider.md) is quicker.

![A form with a Disk size field that holds the number 20, and a Create button](./img/input-number.png)

## Create it

This form creates a ConfigMap with the size of a disk. The field starts at 20 and moves in steps of 10:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: InputNumber
metadata:
  name: disk-size
  namespace: widget-demo
spec:
  widgetData:
    name: size
    label: Disk size (GiB)
    required: true
    defaultValue: 20
    min: 10
    max: 100
    step: 10
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: input-number-form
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
          resourceRefId: disk
          successMessage: Disk created
          payload:
            apiVersion: v1
            kind: ConfigMap
          payloadToOverride:
            - name: metadata.name
              value: ${ "disk-" + (.json.size | tostring) }
            - name: data.size
              value: ${ .json.size | tostring }
  resourcesRefs:
    items:
      - id: field
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: inputnumbers
        name: disk-size
        namespace: widget-demo
        verb: GET
      - id: disk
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
        name: input-number-form
        namespace: widget-demo
        verb: GET
'
```

Type `300`, and the field changes it to `100`, the highest value it accepts, as soon as you leave it. Type `50`, click **Create** and confirm. The new ConfigMap holds the value:

```sh
kubectl get configmap disk-50 -n widget-demo -o yaml
```

The action reads the number as `.json.size`, because the field's `name` is `size`. The values of a ConfigMap must be strings, so `tostring` turns the number into text. Without it, the API server refuses the ConfigMap. For a field that takes a number, such as `replicas` in a Deployment, use `${ .json.size }` as it is.

## Fields

| Field | What it does |
|---|---|
| `name` | The name the form collects the value under. Required. |
| `label` | The text beside the field |
| `placeholder` | The gray text inside the field while it's empty |
| `required` | `true` refuses to send the form while the field is empty |
| `defaultValue` | The number the field starts with |
| `min`, `max` | The lowest and the highest number. A number outside them changes to the nearest one when the user leaves the field. |
| `step` | How much the arrows add or remove, 1 by default |
| `size` | The height of the field: `small`, `middle` or `large` |
| `disabled` | `true` shows the number but doesn't let the user change it |

`min`, `max`, `step` and `defaultValue` must be whole numbers. The user can still type a decimal number, such as `12.5`, and the form sends it as it is.
