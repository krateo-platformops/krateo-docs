---
title: Input
description: A text field in a form, with a check on what the user types.
sidebar_position: 2
type: how-to
---

An `Input` is a one-line text field. Like every input widget, it goes inside a [Form](./form.md), which collects its value and sends it.

![A form with a Team name field and a Create button](./img/input.png)

## Create it

This form creates a ConfigMap for a team. Its only field is an `Input`:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Input
metadata:
  name: team-name
  namespace: widget-demo
spec:
  widgetData:
    name: team
    label: Team name
    placeholder: payments
    required: true
    pattern: "^[a-z][a-z0-9-]*$"
    patternMessage: Use lower-case letters, digits and dashes, starting with a letter.
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: input-form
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
          resourceRefId: team
          successMessage: Team created
          payload:
            apiVersion: v1
            kind: ConfigMap
          payloadToOverride:
            - name: metadata.name
              value: ${ "team-" + .json.team }
            - name: data.name
              value: ${ .json.team }
  resourcesRefs:
    items:
      - id: field
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: inputs
        name: team-name
        namespace: widget-demo
        verb: GET
      - id: team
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
        name: input-form
        namespace: widget-demo
        verb: GET
'
```

Type `Payments`: the field explains the rule, because the value doesn't match `pattern`. Type `payments` instead, click **Create** and confirm. The new ConfigMap holds the value:

```sh
kubectl get configmap team-payments -n widget-demo -o yaml
```

The form collects the field under its `name`, here `team`. The action reads it as `.json.team`.

## Fields

| Field | What it does |
|---|---|
| `name` | The name the form collects the value under. Required. |
| `label`, `placeholder` | The text beside the field, and the gray text inside it while it's empty |
| `required` | `true` refuses to send the form while the field is empty |
| `pattern`, `patternMessage` | A regular expression the value must match, and the text to show when it doesn't |
| `maxLength` | The longest text the field accepts |
| `defaultValue` | The value the field starts with |
| `type` | `text` by default. `password` hides what the user types, `email` checks that it's an email address. |
| `generate`, `confirm` | For `type: password`: a button that fills in a random password, and a second field to repeat it |
| `queryParam` | Turns the field into a search box for the page, outside a form: see [Filters](../06-filters/filters.md) |
