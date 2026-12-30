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

The type of a property decides its field: a text field for `string`, a number field for `integer`, a switch for `boolean`, and a choice for `enum`. [Choose the fields of a form](../../choose-the-fields-of-a-form.md#describe-a-field) has the full list. The form also arranges the fields:

- The properties `name` and `namespace` come first, in a section of their own.
- Fields that aren't in `required` are folded away below the others.
- The other fields are in alphabetical order of their property names, because Kubernetes doesn't keep the order of `properties`. To choose the order, use [`stringSchema`](../../choose-the-fields-of-a-form.md#choose-the-order-of-the-fields).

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

## Choices from the cluster and conditions

A field can get its choices from a RESTAction, also depending on the value of another field: see [Offer choices from the cluster](../../offer-choices-from-the-cluster.md). A field can also appear only when it's needed: see [Choose the fields of a form](../../choose-the-fields-of-a-form.md#show-a-field-only-when-its-needed).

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
| `suggestions` | A fixed list of suggestions for a field. The user can type another value. |
| `objectFields` | For a list of objects, the field whose value is the title of each entry |
| `propertiesToHide` | Properties at the top level of the schema that the form doesn't show |
| `textareas`, `checkboxes` | Text fields with several lines, and check boxes instead of switches |
| `fieldHelp`, `validationMessages` | A help text under a field, and the text to show when a check fails |
| `requiredMark` | `optional` marks the optional fields instead of the required ones, and shows them without folding |
| `buttonConfig` | The labels and icons of the buttons: `primary` is **Submit**, `secondary` is **Reset** |
| `reviewBeforeSubmit` | `true` shows all the values once more before the user sends them |
