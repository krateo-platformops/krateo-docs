---
title: Slider
description: Pick a number in a fixed range by moving a handle.
sidebar_position: 8
type: how-to
---

A `Slider` picks a whole number in a fixed range by moving a handle, such as a percentage. Like every input widget, it goes inside a [Form](./form.md). It shows the number only while the user moves or points at the handle, so use an [InputNumber](./input-number.md) when the exact number matters.

![A form with a slider for the traffic to the new version, set to 25, and a Create button](./img/slider.png)

## Create it

This form creates a ConfigMap that says how much traffic a new version gets. The slider goes from 0 to 100 in steps of 5:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Slider
metadata:
  name: traffic-share
  namespace: widget-demo
spec:
  widgetData:
    name: traffic
    label: Traffic to the new version (%)
    defaultValue: 10
    min: 0
    max: 100
    step: 5
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: slider-form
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
          resourceRefId: rollout
          successMessage: Rollout created
          payload:
            apiVersion: v1
            kind: ConfigMap
          payloadToOverride:
            - name: metadata.name
              value: ${ "rollout-" + (.json.traffic | tostring) }
            - name: data.traffic
              value: ${ .json.traffic | tostring }
  resourcesRefs:
    items:
      - id: field
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: sliders
        name: traffic-share
        namespace: widget-demo
        verb: GET
      - id: rollout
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
        name: slider-form
        namespace: widget-demo
        verb: GET
'
```

Drag the handle to 25, or click it and press the arrow keys, which move it one step at a time. Then click **Create** and confirm. The new ConfigMap holds the value:

```sh
kubectl get configmap rollout-25 -n widget-demo -o yaml
```

The action reads the number as `.json.traffic`, because the field's `name` is `traffic`. The values of a ConfigMap must be strings, so `tostring` turns the number into text. Without it, the API server refuses the ConfigMap. For a field that takes a number, such as `replicas` in a Deployment, use `${ .json.traffic }` as it is.

## Fields

| Field | What it does |
|---|---|
| `name` | The name the form collects the value under. Required. |
| `label` | The text beside the slider. Say the unit here, because the slider shows only the number. |
| `defaultValue` | The number the slider starts at. Without it, the slider starts at `min`, but the form has no value for it until the user moves it. |
| `min`, `max` | The ends of the slider, 0 and 100 by default |
| `step` | The distance between two values the user can pick, 1 by default |
| `disabled` | `true` shows the slider but doesn't let the user move it |

`min`, `max`, `step` and `defaultValue` must be whole numbers.
