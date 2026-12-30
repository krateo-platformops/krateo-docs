---
title: Shape the order form of a blueprint
description: Change the order form that the portal builds from a chart's values schema, and fill its fields with choices from the cluster.
sidebar_position: 0
type: how-to
---

You don't have to write an order form: the portal builds one for each blueprint, from the `values.schema.json` of its chart. To change the form, change the schema and [publish a new version](../blueprint-versions-and-upgrades.md) of the chart.

The examples use the chart `golden-path` from the [Quickstart](../../../01-get-started/quickstart.md). Its form opens with the **Create** button of the blueprint, at `/blueprints/demo-system/golden-path/new`.

## From the schema to the form

Every value in the schema becomes a field. This is the value `team` of `golden-path`:

```json
"team": {
  "type": "string",
  "title": "Team",
  "description": "The team whose application goes into production.",
  "minLength": 1,
  "maxLength": 24,
  "default": "Team Aurora"
}
```

In the form, it's a text field with the label **Team**, the description as a help text, and the text `Team Aurora` in it. [Form configuration](../../03-portal-pages/form-configuration.md#describe-a-field) lists what else a schema can do. An order form also has these rules:

- The fields have the order of the schema.
- An object, such as `company`, becomes a section of its own.
- The portal adds two fields at the top: the name of the composition, and its namespace. The list has only the namespaces in which the user may create the composition.
- `if` and `then` don't change the form: it always shows all the fields. An order that breaks such a condition is refused later, by Krateo or by Helm.

[Write a chart for Krateo](../write-a-chart-for-krateo.md#add-a-values-schema) explains the basics of the schema.

## Offer choices from the cluster

A field can get its choices from a [RESTAction](../../04-restactions/write-a-restaction.md), a resource that collects data from the cluster. This one returns the companies of the games that exist already:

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
  filter: "[.games.items[].spec.company.name] | unique"
EOF
```

In the schema, `x-krateo-options` connects the value `company.name` to it:

```json {10}
"company": {
  "type": "object",
  "title": "Company",
  "properties": {
    "name": {
      "type": "string",
      "title": "Company name",
      "maxLength": 20,
      "default": "Sunny Feet",
      "x-krateo-options": {"ref": "game-companies"}
    }
  }
}
```

The field now suggests the companies `Acme` and `Sunny Feet`:

![The section Company of the order form, with the suggestions Acme and Sunny Feet](./img/order-form-choices.png)

- `ref` is the name of a RESTAction in the namespace of the blueprint. For one in another namespace, write `<namespace>/<name>`. Krateo has one that lists the namespaces that the user may see: `krateo-system/form-options-namespaces`.
- The user can still type another company. To allow only the choices in the list, add `"closed": true`.

The users who order the blueprint need permission to `get` the RESTAction, and to read the data behind it.

## Make the choices depend on another field

Some choices depend on another field, such as the zones of a region. Here, a ConfigMap holds the zones, and the RESTAction returns those of one region:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: zones
  namespace: demo-system
data:
  europe: eu-a eu-b
  america: us-a us-b us-c
---
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: zones
  namespace: demo-system
spec:
  api:
    - name: zones
      path: /api/v1/namespaces/demo-system/configmaps/zones
      filter: .zones.data
  filter: '.zones[.region // "europe"] | split(" ")'
EOF
```

`dependsOn` sends the value of one field to the RESTAction of the other:

```json {9-13}
"region": {
  "type": "string",
  "title": "Region",
  "enum": ["europe", "america"]
},
"zone": {
  "type": "string",
  "title": "Zone",
  "x-krateo-options": {
    "ref": "zones",
    "closed": true,
    "dependsOn": {"field": "region", "param": "region"}
  }
}
```

1. The user chooses the region `america`. Until then, **Zone** can't be filled in.
2. The form runs the RESTAction `zones`, and sends the value as the [extra](../../04-restactions/pass-values-to-a-restaction.md) `region`. That's the name in `param`.
3. **Zone** offers `us-a`, `us-b` and `us-c`. When the user changes the region, the form clears the zone.

## Require a value only in new orders

A new value can't simply be `required` in the schema: the compositions that exist already don't have it. `x-krateo-required-on-create` requires it only in the form for a new order:

```json {4}
"costCenter": {
  "type": "string",
  "title": "Cost center",
  "x-krateo-required-on-create": true
}
```

It works only for values at the top level of the schema.

## When the choices don't appear

The portal reads these keywords from a ConfigMap, which Krateo creates next to the blueprint when you publish the chart. Its name contains the kind and the version. Check that it exists, and that your change is in it:

```sh
kubectl get configmap goldenpaths-v1-2-0-jsonschema-configmap -n demo-system \
  -o jsonpath='{.data.values\.schema\.json}'
```

Without this ConfigMap, the portal builds the form from the new kind instead. The fields are then in alphabetical order and have no choices, and a message above them says so.

## Next steps

- [Custom status and health](./custom-status-and-health.md)
- [Write your own order form](../../03-portal-pages/advanced/write-your-own-order-form.md)
