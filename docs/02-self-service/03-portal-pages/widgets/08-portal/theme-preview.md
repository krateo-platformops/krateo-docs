---
title: ThemePreview
description: A small sample of the portal that shows the colors a form holds, before they're saved.
sidebar_position: 4
type: how-to
---

A `ThemePreview` draws a small sample of the portal inside a [Form](../04-forms/form.md), in the colors that the form's fields hold at that moment. Use it in a form that edits a [Theme](./theme.md), so that a user sees the result before saving it.

![A form with two color fields, Buttons in orange and Sidebar in dark blue. Below them, a small portal in the same two colors](./img/theme-preview.png)

## Create it

This form has two color fields and a preview. It saves the colors as a `Theme` named `draft` in the namespace `widget-demo`, which the portal doesn't use, so your portal keeps its look:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: ColorPicker
metadata:
  name: theme-primary
  namespace: widget-demo
spec:
  widgetData:
    name: token.colorPrimary
    label: Buttons
    defaultValue: "#0f8a5f"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: ColorPicker
metadata:
  name: theme-sidebar
  namespace: widget-demo
spec:
  widgetData:
    name: custom.sidebar.bgGradientStart
    label: Sidebar
    defaultValue: "#12304a"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: ThemePreview
metadata:
  name: theme-sample
  namespace: widget-demo
spec:
  widgetData:
    brand: Acme
    menuItems: [Dashboard, Databases]
    heading: Databases
    body: Two databases are running.
    tag: Ready
    buttonLabel: New database
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: theme-form
  namespace: widget-demo
spec:
  widgetData:
    items:
      - resourceRefId: primary
      - resourceRefId: sidebar
      - resourceRefId: sample
    submitActionId: save
    actions:
      rest:
        - id: save
          type: rest
          headers: []
          resourceRefId: draft
          successMessage: Theme saved
          payloadToOverride:
            - name: spec.widgetData.token.colorPrimary
              value: ${ .json["token.colorPrimary"] }
            - name: spec.widgetData.custom.sidebar.bgGradientStart
              value: ${ .json["custom.sidebar.bgGradientStart"] }
  resourcesRefs:
    items:
      - id: primary
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: colorpickers
        name: theme-primary
        namespace: widget-demo
        verb: GET
      - id: sidebar
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: colorpickers
        name: theme-sidebar
        namespace: widget-demo
        verb: GET
      - id: sample
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: themepreviews
        name: theme-sample
        namespace: widget-demo
        verb: GET
      - id: draft
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: themes
        name: draft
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
        name: theme-form
        namespace: widget-demo
        verb: GET
'
```

Pick another color for **Buttons**: the button and the tag in the sample change at once, before you save anything.

The preview finds its colors by the names of the form's fields. A field is named after the path of the color in a `Theme`, such as `token.colorPrimary`.

Select **Submit**, then **Confirm create**, and look at the theme it saved:

```sh
kubectl get theme draft -n widget-demo -o jsonpath='{.spec.widgetData}'
```

```json
{"custom":{"sidebar":{"bgGradientStart":"#12304a"}},"token":{"colorPrimary":"#d9480f"}}
```

## Fields

| Field | What it does |
|---|---|
| `brand` | The name at the top of the sample's sidebar |
| `menuItems` | The entries of the sidebar |
| `selectedIndex` | Which entry is shown as selected; the first one is `0` |
| `heading`, `body` | The title and the text of the sample page |
| `tag` | The text of the small colored label |
| `buttonLabel` | The text of the button |
| `contrastCheck` | `true` adds a line under the sample that says how readable the form's text color is on its background colors |
