---
title: Switch
description: Turn one setting on or off, starting from its current value in the cluster.
sidebar_position: 7
type: how-to
---

A `Switch` turns one setting on or off. Like every input widget, it goes inside a [Form](./form.md). To pick several things from a short list, use a [Checkbox](./checkbox.md).

![A form with a Maintenance mode switch, turned on, and a Save button](./img/switch.png)

## Create it

The settings of a web shop are in a ConfigMap. This form changes one of them, `maintenance`:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: shop-settings
  namespace: widget-demo
data:
  maintenance: "false"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Switch
metadata:
  name: maintenance-mode
  namespace: widget-demo
spec:
  widgetData:
    name: maintenance
    label: Maintenance mode
    defaultChecked: false
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: switch-form
  namespace: widget-demo
spec:
  widgetData:
    items:
      - resourceRefId: field
    submitActionId: save
    buttonConfig:
      primary:
        label: Save
    actions:
      rest:
        - id: save
          type: rest
          headers: []
          resourceRefId: settings
          successMessage: Settings saved
          payloadToOverride:
            - name: data.maintenance
              value: ${ .json.maintenance | tostring }
  resourcesRefs:
    items:
      - id: field
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: switches
        name: maintenance-mode
        namespace: widget-demo
        verb: GET
      - id: settings
        apiVersion: v1
        resource: configmaps
        name: shop-settings
        namespace: widget-demo
        verb: PATCH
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
        name: switch-form
        namespace: widget-demo
        verb: GET
'
```

Turn the switch on, click **Save** and confirm. The verb `PATCH` changes the ConfigMap `shop-settings` instead of creating a new one:

```sh
kubectl get configmap shop-settings -n widget-demo -o jsonpath='{.data.maintenance}'
```

This prints `true`. The form collects `true` or `false`, and `tostring` turns it into text, because a ConfigMap holds only text.

Set `defaultChecked` even when it's `false`. Without it, a switch that the user doesn't touch sends no value.

## Start from the current value

Reload the page: the switch is off again, because `defaultChecked` is fixed in the manifest. This RESTAction reads the ConfigMap, and the `Switch` starts from the value it finds there:

```sh {19-21,26-28}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: switch-shop-settings
  namespace: widget-demo
spec:
  api:
    - name: settings
      path: /api/v1/namespaces/widget-demo/configmaps/shop-settings
      filter: .settings.data
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Switch
metadata:
  name: maintenance-mode
  namespace: widget-demo
spec:
  apiRef:
    name: switch-shop-settings
    namespace: widget-demo
  widgetData:
    name: maintenance
    label: Maintenance mode
    defaultChecked: false
  widgetDataTemplate:
    - forPath: defaultChecked
      expression: ${ .settings.maintenance == "true" }
EOF
```

`.settings` is the data of the ConfigMap that the RESTAction returned. The comparison gives `true` or `false`, which is what `defaultChecked` needs. Reload the page to see the switch in its new position.

## Fields

| Field | What it does |
|---|---|
| `name` | The name the form collects the value under. Required. |
| `label` | The text beside the switch |
| `defaultChecked` | `true` turns the switch on at the start |
| `checkedChildren`, `unCheckedChildren` | A short text inside the switch while it's on, and while it's off |
| `size` | `small` draws a smaller switch |
| `disabled` | `true` locks the switch |
