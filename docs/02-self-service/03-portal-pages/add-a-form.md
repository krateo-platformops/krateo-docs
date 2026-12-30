---
title: Add a form
description: Let users add a resource from a portal page, with a form that opens from a button.
sidebar_position: 3
type: how-to
---

A form lets users add or change a resource in the portal. So far, a new notice needs `kubectl`.

The examples continue the notice board from [Build a portal page](./build-a-portal-page.md).

## Create the form

A form needs two things: its fields, and what to do with the values. This one has two text fields, and creates a ConfigMap from them:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: new-notice
  namespace: notice-board
spec:
  widgetData:
    schema:
      type: object
      required: [text, from]
      properties:
        text: {type: string, title: Notice}
        from: {type: string, title: From}
    submitActionId: create
    actions:
      rest:
        - id: create
          type: rest
          headers: []
          resourceRefId: notice
          payload:
            metadata:
              labels: {notice: "true"}
          payloadToOverride:
            - name: metadata.name
              value: ${ "notice-" + (now | floor | tostring) }
            - name: data
              value: ${ .json }
          successMessage: The notice is on the board.
  resourcesRefs:
    items:
      - id: notice
        apiVersion: v1
        resource: configmaps
        namespace: notice-board
        verb: POST
EOF
```

- **`schema`** describes the fields. Each property becomes a field, with its `title` as the label. They are in alphabetical order of their property names, so **From** comes first. [You can choose the order](./choose-the-fields-of-a-form.md#choose-the-order-of-the-fields).
- **`submitActionId`** names the **action** that runs when the user submits the form. An action is what a click does, and a widget lists its actions in `actions`.

A `rest` action names an entry of the widget's `resourcesRefs` in `resourceRefId`. The entry says which resource it is, and its `verb` says what happens to it: `POST` creates, `PATCH` changes and `DELETE` deletes.

## Open it with a button

The form isn't on a page yet. This adds a button to the heading of the notice board, which opens the form in a **drawer**, a panel at the side of the page:

```sh {37-38,40-46}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: new-notice
  namespace: notice-board
spec:
  widgetData:
    label: New notice
    icon: fa-plus
    type: primary
    clickActionId: open
    actions:
      openDrawer:
        - id: open
          type: openDrawer
          resourceRefId: form
          title: New notice
  resourcesRefs:
    items:
      - id: form
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: forms
        name: new-notice
        namespace: notice-board
        verb: GET
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: PageHeader
metadata:
  name: notices-header
  namespace: notice-board
spec:
  widgetData:
    title: Notices
    subtitle: News for everyone on the platform
    items:
      - resourceRefId: new
  resourcesRefs:
    items:
      - id: new
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: new-notice
        namespace: notice-board
        verb: GET
EOF
```

Click **New notice** on the page, and fill in both fields:

![The page Notices with a drawer at the side, titled New notice, with the fields From and Notice](./img/form-drawer.png)

Click **Submit**. The portal shows the ConfigMap that it's going to create. Click **Confirm create**, and the notice is in the table.

## See what the form created

```sh
kubectl get configmaps -n notice-board -l notice=true
```

```
NAME                DATA   AGE
lunch               2      22s
notice-1798633589   2      2s
welcome             2      24s
```

The new ConfigMap has parts from three places:

1. The entry of `resourcesRefs` gives it its kind and namespace.
2. `payload` holds what is the same for every notice: the label.
3. `payloadToOverride` adds what is different for each. `.json` holds the values of the form, so `data` gets the fields `text` and `from`. The name ends with the current time in seconds, so that each notice has a name of its own.

The form works with the permissions of the user. If the user may not create ConfigMaps in this namespace, the portal shows **Action not permitted** and sends nothing.

## Next steps

- [Choose the fields of a form](./choose-the-fields-of-a-form.md)
- [Form](./widgets/04-forms/form.md): every field of the widget
