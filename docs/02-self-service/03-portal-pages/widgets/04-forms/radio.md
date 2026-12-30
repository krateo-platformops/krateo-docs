---
title: Radio
description: Pick one of a few choices that are all in view, each with a description if it needs one.
sidebar_position: 5
type: how-to
---

A `Radio` shows a few choices next to each other, and the user picks one. Like every input widget, it goes inside a [Form](./form.md). For a long list or for several values, use a [Select](./select.md): its page [compares the two](./select.md#select-radio-or-segmented).

![A form with three choices for the data of a deleted database, each with a description, and a warning on the last one](./img/radio.png)

## Create it

This form creates a ConfigMap that says what happens to a database's data when somebody deletes the database:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Radio
metadata:
  name: deletion-policy
  namespace: widget-demo
spec:
  widgetData:
    name: policy
    label: When the database is deleted
    defaultValue: keep
    options:
      - value: keep
        label: Keep the data
      - value: snapshot
        label: Take a snapshot
      - value: delete
        label: Delete the data
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: radio-form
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
          resourceRefId: policy
          successMessage: Policy created
          payload:
            apiVersion: v1
            kind: ConfigMap
          payloadToOverride:
            - name: metadata.name
              value: ${ "on-delete-" + .json.policy }
            - name: data.policy
              value: ${ .json.policy }
  resourcesRefs:
    items:
      - id: field
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: radios
        name: deletion-policy
        namespace: widget-demo
        verb: GET
      - id: policy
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
        name: radio-form
        namespace: widget-demo
        verb: GET
'
```

The choices are in a row, and **Keep the data** is selected. Click **Create** and confirm. The new ConfigMap holds the `value` of the choice:

```sh
kubectl get configmap on-delete-keep -n widget-demo -o jsonpath='{.data.policy}'
```

This prints `keep`.

## Explain each choice

Give the choices a `description`, and a `warning` where a choice is risky. Each choice then becomes a card:

```sh {15,18,21-22}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Radio
metadata:
  name: deletion-policy
  namespace: widget-demo
spec:
  widgetData:
    name: policy
    label: When the database is deleted
    defaultValue: keep
    options:
      - value: keep
        label: Keep the data
        description: The volume stays in the cluster until you delete it.
      - value: snapshot
        label: Take a snapshot
        description: The volume is deleted after a last backup.
      - value: delete
        label: Delete the data
        description: The volume is deleted with the database.
        warning: The data can't be recovered.
EOF
```

One `description` or `warning` is enough to turn all the choices into cards. `optionType`, `buttonStyle` and `size` have no effect on cards.

## Fields

| Field | What it does |
|---|---|
| `name` | The name the form collects the value under. Required. |
| `label` | The text beside the choices |
| `options` | The choices, each with a `value` and an optional `label`. Required. |
| `options[].description`, `options[].warning` | What the choice means, and what it puts at risk. Either one draws the choices as cards. |
| `options[].disabled` | `true` shows the choice but doesn't let the user pick it |
| `defaultValue` | The `value` that is selected at the start |
| `required` | `true` refuses to send the form while nothing is selected |
| `optionType` | `button` draws the choices as buttons joined in a row |
| `buttonStyle` | With `optionType: button`, `solid` fills the selected button with color |
| `disabled` | `true` locks all the choices |
