---
title: Order forms for a blueprint
description: How the portal builds a blueprint's order form from the chart's values schema, how a schema field loads its options from a RESTAction, and how to write a form of your own.
sidebar_position: 1
type: how-to
---

Every blueprint gets an order form in the portal without any work: the **Create** button on its card opens it. This page explains where that form comes from and how a chart shapes it, and then builds a form by hand, for when you want a form of your own on one of your pages.

## Where the order form comes from

The order form of a blueprint lives at `/blueprints/<namespace>/<name>/new`, for example `/blueprints/demo-system/golden-path/new`. The portal builds its fields from the chart's `values.schema.json`:

1. When you publish a blueprint, core-provider stores the chart's schema in a ConfigMap next to the CompositionDefinition, named `<plural>-<version>-jsonschema-configmap`. For the GoldenPath blueprint:

   ```sh
   kubectl -n demo-system get configmap goldenpaths-v1-2-0-jsonschema-configmap -o jsonpath='{.data.values\.schema\.json}'
   ```

2. When a user opens the form, a RESTAction of the portal reads that schema and builds the form from it. If the ConfigMap is missing, it falls back to the CRD of the blueprint, which has the same fields but none of the extra keywords below.
3. The form adds two fields of its own at the top: the name of the composition and its namespace. The namespace list shows the namespaces where the user may create the composition.

So you shape the form by writing the chart's schema well:

| In `values.schema.json` | In the form |
|---|---|
| `title`, `description` | The field's label, and the help text under it |
| `type` | The control: a text box, a number, a switch, a list of rows |
| `enum` | A closed list to pick from |
| `default` | The value the field starts with |
| `required` | A required field, checked before the form is sent |
| `pattern`, `minLength`, `maxLength`, `minimum`, `maximum`, `minItems`, `maxItems` | Checks shown next to the field as the user types |
| `format: password` or `writeOnly: true` | A secret field, whose value is hidden |
| `if`, `then` | Conditions between fields. The form shows the fields, and Helm enforces the condition when the composition is installed. |

[Write a chart for Krateo](../../01-blueprints/write-a-chart-for-krateo.md) covers the schema from the chart's side.

## Load a field's options from a RESTAction

A field can offer choices that only the cluster knows, such as existing teams, regions or namespaces. Add `x-krateo-options` to the field in `values.schema.json`, naming a RESTAction that answers with the choices:

```json
{
  "type": "object",
  "properties": {
    "company": {
      "type": "object",
      "title": "Company",
      "properties": {
        "name": {
          "type": "string",
          "title": "Company name",
          "x-krateo-options": { "ref": "game-companies" }
        }
      }
    }
  }
}
```

The RESTAction answers with a list of `label` and `value` pairs, or with bare values. This one suggests the company names that earlier games used:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: game-companies
  namespace: demo-system
spec:
  api:
    - name: games
      path: /apis/composition.krateo.io/v1-2-0/namespaces/demo-system/goldenpaths
  filter: '[ .games.items[].spec.company.name | select(. != null) ] | unique | map({ label: ., value: . })'
EOF
```

The keys of `x-krateo-options`:

| Key | What it does |
|---|---|
| `ref` | The RESTAction. A bare name is looked up in the blueprint's namespace. `<namespace>/<name>` names one anywhere else, such as Krateo's own `krateo-system/form-options-namespaces`, which lists the namespaces the user may list. |
| `closed` | `true` accepts only a listed value. Without it, the list only suggests and the user can type anything. |
| `dependsOn` | `{"field": "region", "param": "region"}` loads the options only once the field `region` has a value, and sends that value to the RESTAction as the extra `region`. When `region` changes, the field is cleared. |

A field marked `"x-krateo-required-on-create": true`, at the top level of the schema, is required when a user orders the blueprint, but not when they edit an existing composition. Use it for a new field that older compositions don't have.

The users who order the blueprint need `get` on the RESTActions that the schema names, and the RESTActions read their data with the permissions of those users.

## Write your own form

A `Form` widget of your own can create any resource, with the fields you choose. This one orders a game in three fields, from any page:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: quick-order
  namespace: demo-system
spec:
  resourcesRefs:
    items:
      - id: create-game
        apiVersion: composition.krateo.io/v1-2-0
        resource: goldenpaths
        namespace: demo-system
        verb: POST
  widgetData:
    title: Order a game
    schema:
      type: object
      required: [name, company]
      properties:
        name:
          type: string
          title: Name
          pattern: "^[a-z0-9]([-a-z0-9]*[a-z0-9])?$"
        company:
          type: string
          title: Company
        pet:
          type: string
          title: Office pet
          enum: [cat, dog, robot, none]
          default: cat
    submitActionId: create
    actions:
      rest:
        - id: create
          type: rest
          resourceRefId: create-game
          headers:
            - "Content-Type: application/json"
          payloadToOverride:
            - name: metadata.name
              value: ${ .json.name }
            - name: spec
              value: '${ { company: { name: .json.company }, office: { pet: .json.pet } } }'
          successMessage: Game ordered
          onEventNavigateTo:
            eventReason: CompositionCreated
            url: /compositions
            timeout: 120
            loadingMessage: Krateo is installing the game…
EOF
```

Add it to a page like any other widget, with `resource: forms`, or open it with a button, as in [Build a portal page](../build-a-portal-page.md#3-add-a-form).

How it works:

- `schema` is a JSON schema, and the form draws one field per property. The schema is the form's own: it doesn't have to match the resource it creates. `stringSchema` takes the same schema as a JSON string, which keeps the order of the properties exactly as written.
- `submitActionId` names the action that runs when the user submits.
- The `resourcesRefs` entry `create-game` is a `POST` to the GoldenPath compositions in `demo-system`. Snowplow fills in the body's `apiVersion`, `kind` and `metadata.namespace` from it.
- `payloadToOverride` sets the rest of the body. Each `value` is a jq expression over the form's values, which it reads under `.json`. Quote a value that contains `: `, as the `spec` line does, or YAML reads it as a mapping.
- `onEventNavigateTo` waits until Krateo has installed the game, then opens the list of compositions.

Other useful fields of a `Form`:

| Field | What it does |
|---|---|
| `initialValues` | Values the fields start with. They win over the schema's defaults. |
| `propertiesToHide` | Top-level properties of the schema not to show. |
| `reviewBeforeSubmit` | Shows the values for review before sending them. |
| `buttonConfig` | The labels and icons of the form's buttons. |
| `fieldHelp`, `textareas`, `checkboxes` | Help text under a field, multi-line text boxes, check boxes in place of switches. |

## Load options and show fields on condition

A hand-written form configures its fields with lists in `widgetData`, beside the schema. Each entry names its field by its path from the root of the form, such as `company` or `service.nodePort`:

| List | What it does |
|---|---|
| `autocomplete` | Loads a field's options from a RESTAction. Typed text is kept unless the entry says `closed: true`. |
| `dependencies` | Loads a field's options from a RESTAction, with another field's value. A closed list unless `closed: false`. |
| `displayingDependencies` | Shows a field only while another field has a value, or a given value. |
| `objectFields` | For a list of objects, which field of each row is its title. |
| `suggestions` | A fixed list of suggestions. Typed text is kept. |

The RESTActions that `autocomplete` and `dependencies` use are listed in the form's `resourcesRefs`, with verb `GET`. For example, to suggest company names from `game-companies`, and to show the office pet only once a company is filled in, add to the form above:

```yaml
spec:
  resourcesRefs:
    items:
      - id: companies
        apiVersion: templates.krateo.io/v1
        resource: restactions
        name: game-companies
        namespace: demo-system
        verb: GET
      # ...and the create-game entry, as before
  widgetData:
    autocomplete:
      - name: company
        resourceRefId: companies
    displayingDependencies:
      - name: pet
        dependsOn:
          name: company
          conditionType: notEmpty
    # ...and the rest of widgetData, as before
```

A dependent list sends the parent's value to its RESTAction as an extra, under the name in `extra.key`:

```yaml
dependencies:
  - name: zone
    dependsOn:
      name: region
    resourceRefId: zones
    extra:
      key: region
```

The RESTAction reads it as `.region`. When the user changes the region, the zone is cleared.

## Rules for options RESTActions

- Answer with a list: `[{"label": "Europe", "value": "eu"}]`, or `["eu", "us"]`. Anything else counts as a failed load.
- A value typed by a user can reach the RESTAction as an extra. Never put it into a `path` as it is: escape it with jq's `@uri`, or use it only to pick from the answer.
- Don't name an extra `username`, `groups`, `displayName`, `email`, `sub` or `uid`. RESTActions read the signed-in user's identity from those names, so the portal refuses them.
- If the source doesn't answer within 15 seconds, the field says the options couldn't be loaded. An open field still takes typed text. A closed field can't be filled until the source answers, unless its entry sets `fallback: manual`.

## Next steps

- [Keep widgets up to date](./keep-widgets-up-to-date.md)
- [Write a RESTAction](../../04-restactions/write-a-restaction.md)
