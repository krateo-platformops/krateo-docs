---
title: Form
description: Collect values from the user and create or change a resource with them.
sidebar_position: 1
type: how-to
---

A `Form` collects values from the user, checks them, and creates or changes a resource with them. It gets its fields in one of two ways: from a JSON schema, or from [input widgets](./input.md). Start with a schema: it takes one manifest and covers most forms.

![A form titled Request a database, with a Name section, and a General section with Engine and Storage in GB](./img/form.png)

## Create it

This form asks for a database. Each property of `schema` becomes a field, and the **Submit** button creates a ConfigMap with the values:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: database-form
  namespace: widget-demo
spec:
  widgetData:
    title: Request a database
    schema:
      type: object
      required: [name, engine, storage]
      properties:
        name:
          type: string
          title: Name
          pattern: "^[a-z][a-z0-9-]*$"
        engine:
          type: string
          title: Engine
          enum: [postgresql, mysql, mongodb]
          default: postgresql
        storage:
          type: integer
          title: Storage in GB
          minimum: 1
          default: 10
    submitActionId: create
    actions:
      rest:
        - id: create
          type: rest
          headers: []
          resourceRefId: request
          successMessage: Database requested
          payload:
            metadata:
              labels: {request: database}
          payloadToOverride:
            - name: metadata.name
              value: ${ "db-" + .json.name }
            - name: data.engine
              value: ${ .json.engine }
            - name: data.storage
              value: ${ .json.storage | tostring }
  resourcesRefs:
    items:
      - id: request
        apiVersion: v1
        resource: configmaps
        namespace: widget-demo
        verb: POST
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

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
        name: database-form
        namespace: widget-demo
        verb: GET
'
```

The type of a property decides its field: a text field for `string`, a number field for `integer`, a switch for `boolean`, and a choice for `enum`. [Forms and actions](../../forms-and-actions.md#describe-the-fields-of-a-form) has the full list. The form also arranges the fields:

- The properties `name` and `namespace` come first, in a section of their own.
- Fields that aren't in `required` are folded away below the others.
- The other fields are in alphabetical order of their property names, because Kubernetes doesn't keep the order of `properties`. To choose the order, write the same schema as JSON text in `stringSchema`.

Type `Orders` as the name: the field asks to check the format, because the value doesn't match `pattern`. Type `orders` instead and click **Submit**. The portal shows the object it's about to create. Click **Confirm create**, then look at the object:

```sh
kubectl get configmap db-orders -n widget-demo -o yaml
```

## How the form builds the object

`submitActionId` names the action that runs when the user submits the form. The action builds the object from three parts:

| Part | What it adds |
|---|---|
| The entry of `resourcesRefs` that `resourceRefId` names | The kind and the namespace of the object. Its `verb` says what to do: `POST` creates an object, `PATCH` changes one, as in the [Switch](./switch.md) example. |
| `payload` | The parts that are always the same, here a label |
| `payloadToOverride` | The parts that depend on the user. `name` is a place in the object, and `value` is what to put there, usually a jq expression. |

`.json` in an expression holds the values of the form, each under its property name. `.json.storage` is the number from **Storage in GB**, and `tostring` turns it into text, because a ConfigMap holds only text.

## Offer choices from the cluster

`autocomplete` fills the choices of a field from a RESTAction. This version of the form adds a field with the namespaces of the cluster. It also adds **Replica set members**, which appears only for MongoDB:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: form-namespaces
  namespace: widget-demo
spec:
  api:
    - name: namespaces
      path: /api/v1/namespaces
  filter: "[.namespaces.items[].metadata.name]"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: database-form
  namespace: widget-demo
spec:
  widgetData:
    title: Request a database
    schema:
      type: object
      required: [name, engine, replicas, storage, usedBy]
      properties:
        name:
          type: string
          title: Name
          pattern: "^[a-z][a-z0-9-]*$"
        engine:
          type: string
          title: Engine
          enum: [postgresql, mysql, mongodb]
          default: postgresql
        replicas:
          type: integer
          title: Replica set members
          minimum: 3
        storage:
          type: integer
          title: Storage in GB
          minimum: 1
          default: 10
        usedBy:
          type: string
          title: Used by namespace
    autocomplete:
      - name: usedBy
        resourceRefId: namespaces
        closed: true
    displayingDependencies:
      - name: replicas
        dependsOn:
          name: engine
          conditionType: value
          value: {type: string, stringValue: mongodb}
    submitActionId: create
    actions:
      rest:
        - id: create
          type: rest
          headers: []
          resourceRefId: request
          successMessage: Database requested
          payload:
            metadata:
              labels: {request: database}
          payloadToOverride:
            - name: metadata.name
              value: ${ "db-" + .json.name }
            - name: data
              value: ${ .json | del(.name) | map_values(tostring) }
  resourcesRefs:
    items:
      - id: request
        apiVersion: v1
        resource: configmaps
        namespace: widget-demo
        verb: POST
      - id: namespaces
        apiVersion: templates.krateo.io/v1
        resource: restactions
        name: form-namespaces
        namespace: widget-demo
        verb: GET
EOF
```

The RESTAction returns a plain list, and `resourceRefId` connects it to the field `usedBy`. With `closed: true` the user can only pick from the list. Without it, the list only suggests, and the user can type another value.

This version also fills `data` with one expression: it takes all the values of the form, removes `name` and turns the rest into text. A property that you add to the schema later then reaches the ConfigMap by itself.

## Show a field only when it's needed

The entry of `displayingDependencies` above shows `replicas` only while `engine` is `mongodb`. Click **mongodb**, and the field appears beside it:

![The form with mongodb selected, and the field Replica set members beside it](./img/form-condition.png)

`replicas` is in `required`, but the form asks for it only while it's in view. A hidden field sends no value. To show a field as soon as another one has any value, use `conditionType: notEmpty` and leave out `value`.

When the choices of a field depend on another field, such as the zones of a region, use `dependencies`: see [Order forms for a blueprint](../../advanced/order-forms-for-a-blueprint.md#load-options-and-show-fields-on-condition).

## Use input widgets as fields

A form can take its fields from widgets instead. Leave out `schema`, list the widgets in `items`, and add each one to `resourcesRefs`. The action stays the same, and `.json` holds each value under the `name` of its widget. [Input](./input.md) has a complete example.

A form uses one way or the other: with a `schema`, it ignores `items`. Choose by what the form needs:

| | Schema | Input widgets |
|---|---|---|
| Manifests | One for the whole form | One for each field, which several forms can share |
| Fields | Text, numbers, switches, choices, passwords, lists and nested objects | No lists or nested objects, but also [Slider](./slider.md), [DatePicker](./date-picker.md), [ColorPicker](./color-picker.md) and [FileInput](./file-input.md) |
| Order | Sections, optional fields folded | Exactly the order of `items` |
| `autocomplete`, `dependencies`, `displayingDependencies` | Yes | No. A [Select](./select.md) can still take its options from a RESTAction. |

## Fields

| Field | What it does |
|---|---|
| `schema` | The JSON schema that the fields come from |
| `stringSchema` | The same schema as JSON text, which keeps the order of the fields. It wins over `schema`. |
| `items` | The input widgets to use as fields, when there's no schema |
| `submitActionId`, `actions` | The action to run on submit, and the definition of the actions |
| `title` | The heading above the form |
| `initialValues` | The values the fields start with. They win over the defaults in the schema. |
| `autocomplete`, `dependencies` | Choices from a RESTAction, the second with the value of another field |
| `displayingDependencies` | When to show a field |
| `fieldHelp`, `validationMessages` | A help text under a field, and the text to show when a check fails |
| `requiredMark` | `optional` marks the optional fields instead of the required ones, and shows them without folding |
| `buttonConfig` | The labels and icons of the buttons: `primary` is **Submit**, `secondary` is **Reset** |
| `reviewBeforeSubmit` | `true` shows all the values once more before the user sends them |
