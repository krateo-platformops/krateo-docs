---
title: Select
description: Pick one value, or several, from a drop-down list. The list can come from the cluster.
sidebar_position: 4
type: how-to
---

A `Select` is a drop-down list to pick a value from. Like every input widget, it goes inside a [Form](./form.md). For a few choices that the user should see side by side, use a [Radio](./radio.md).

![A form with an Environment list, open on Development, Staging and Production](./img/select.png)

## Create it

This form creates a ConfigMap that announces a deployment freeze. The `Select` says which environment it's for:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Select
metadata:
  name: freeze-target
  namespace: widget-demo
spec:
  widgetData:
    name: target
    label: Environment
    placeholder: Select an environment
    required: true
    options:
      - value: dev
        label: Development
      - value: staging
        label: Staging
      - value: prod
        label: Production
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: select-form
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
          resourceRefId: freeze
          successMessage: Freeze created
          payload:
            apiVersion: v1
            kind: ConfigMap
          payloadToOverride:
            - name: metadata.name
              value: ${ "freeze-" + .json.target }
            - name: data.target
              value: ${ .json.target }
  resourcesRefs:
    items:
      - id: field
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: selects
        name: freeze-target
        namespace: widget-demo
        verb: GET
      - id: freeze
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
        name: select-form
        namespace: widget-demo
        verb: GET
'
```

Select **Production**, click **Create** and confirm. The user reads the `label`, and the form collects the `value`:

```sh
kubectl get configmap freeze-prod -n widget-demo -o jsonpath='{.data.target}'
```

This prints `prod`.

## Offer choices from the cluster

This RESTAction lists the namespaces, and the `Select` offers them:

```sh {19-21,24-25,27-30}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: select-namespaces
  namespace: widget-demo
spec:
  api:
    - name: namespaces
      path: /api/v1/namespaces
      filter: "[.namespaces.items[].metadata.name]"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Select
metadata:
  name: freeze-target
  namespace: widget-demo
spec:
  apiRef:
    name: select-namespaces
    namespace: widget-demo
  widgetData:
    name: target
    label: Namespace
    placeholder: Select a namespace
    required: true
    options: []
  widgetDataTemplate:
    - forPath: options
      expression: "${ [.namespaces[] | {value: .}] }"
EOF
```

`.namespaces` is the list of names that the RESTAction returned. Each name becomes an option, and an option without a `label` shows its `value`.

To let the user pick several, add `mode: multiple`. The form then collects a list, so `.json.target` becomes `.json.target | join(",")` where a text is needed.

## Select, Radio or Segmented

| Widget | Use it when |
|---|---|
| `Select` | The list is long, comes from the cluster, or the user can pick several values |
| [Radio](./radio.md) | There are only a few choices, and the user should see them all. Each can have a description. |
| [Segmented](../06-filters/segmented.md) | The choice changes what the page shows. It isn't a form field: it works by itself on a page. |

## Fields

| Field | What it does |
|---|---|
| `name` | The name the form collects the value under. Required. |
| `label`, `placeholder` | The text beside the list, and the gray text inside it while nothing is selected |
| `options` | The choices, each with a `value` and an optional `label`. Required. |
| `options[].disabled` | `true` shows the choice but doesn't let the user pick it |
| `options[].group` | A heading to list the choice under |
| `required` | `true` refuses to send the form while nothing is selected |
| `defaultValue` | The `value` that is selected at the start |
| `mode` | `multiple` lets the user pick several choices, `tags` also lets them type new ones |
| `allowClear` | `true` adds a button that empties the field |
| `queryParam` | Turns the list into a filter for the page, outside a form: see [Filters](../06-filters/filters.md) |
