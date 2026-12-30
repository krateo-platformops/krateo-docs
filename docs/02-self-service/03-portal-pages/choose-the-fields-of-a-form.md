---
title: Choose the fields of a form
description: Give a form numbers, switches, choices and checks, show a field only when it's needed, and choose the order of the fields.
sidebar_position: 4
type: how-to
---

The `schema` of a form decides which fields it has, and which values they accept.

The examples change the form of the notice board from [Add a form](./add-a-form.md). Each one replaces the whole form, and the marked lines are new.

## Describe a field

This version adds a choice, **Priority**, and refuses a notice that is shorter than five characters:

```sh {11,13,15}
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
      required: [text, from, priority]
      properties:
        text: {type: string, title: Notice, minLength: 5}
        from: {type: string, title: From}
        priority: {type: string, title: Priority, enum: [normal, high], default: normal}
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

Click **New notice** and type `Hi` as the notice:

![The form with the choice Priority set to normal, and an error under the field Notice](./img/form-check.png)

The form draws each property by its type, and checks the values before it sends them:

| In the schema | In the form |
|---|---|
| `type: string` | A text field. With `format: password`, its value is hidden. |
| `type: integer` or `number` | A number field. `minimum` and `maximum` set its limits. |
| `type: boolean` | A switch |
| `type: array` | A list, to which the user adds entries |
| `enum: [normal, high]` | A choice of these values |
| `minLength`, `maxLength`, `pattern` | A check on the text |
| `default` | The value that the field starts with |
| `title`, `description` | The label, and a help text |
| `required` | The fields that the user must fill in. The others are folded away below them. |

## Show a field only when it's needed

An important notice needs a contact, and a normal one doesn't. `displayingDependencies` shows the field **Contact** only while the priority is `high`:

```sh {11,16-22}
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
      required: [text, from, priority, contact]
      properties:
        text: {type: string, title: Notice, minLength: 5}
        from: {type: string, title: From}
        priority: {type: string, title: Priority, enum: [normal, high], default: normal}
        contact: {type: string, title: Contact}
    displayingDependencies:
      - name: contact
        dependsOn:
          name: priority
          conditionType: value
          value: {type: string, stringValue: high}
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

Open the form again and choose **high**:

![The form with the priority high, and the field Contact](./img/form-condition.png)

`contact` is in `required`, but the form asks for it only while it's in view. A hidden field sends no value.

To show a field as soon as another one has any value, use `conditionType: notEmpty` and leave out `value`.

## Choose the order of the fields

The form shows the fields in alphabetical order of their property names, because Kubernetes doesn't keep the order in `properties`. It does keep a text as it is. So write the schema as JSON text in `stringSchema`, and the fields have the order that you give them:

```sh {9-22}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: new-notice
  namespace: notice-board
spec:
  widgetData:
    stringSchema: |
      {
        "type": "object",
        "required": ["text", "from", "priority", "contact"],
        "properties": {
          "text": {"type": "string", "title": "Notice", "minLength": 5},
          "from": {"type": "string", "title": "From"},
          "priority": {
            "type": "string", "title": "Priority",
            "enum": ["normal", "high"], "default": "normal"
          },
          "contact": {"type": "string", "title": "Contact"}
        }
      }
    displayingDependencies:
      - name: contact
        dependsOn:
          name: priority
          conditionType: value
          value: {type: string, stringValue: high}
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

**Notice** is the first field now.

## Next steps

- [Offer choices from the cluster](./offer-choices-from-the-cluster.md)
