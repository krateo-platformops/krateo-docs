---
title: Write a chart for Krateo
description: What a Helm chart needs before Krateo can offer it as a blueprint, the values Krateo passes to it, and how to name what it creates.
sidebar_position: 1
type: how-to
---

A blueprint is an ordinary Helm chart. Krateo needs one extra file in it, `values.schema.json`. This page covers what Krateo makes of a chart, the schema, and how to name the objects the chart creates.

If you already have a chart that installs with `helm install`, you are most of the way there.

## What Krateo makes of a chart

When you publish a chart, Krateo turns it into a new kind of Kubernetes resource:

| From the chart | Becomes | Example: the Quickstart's game |
|---|---|---|
| `name` in `Chart.yaml` | the kind, in PascalCase | `golden-path` → `GoldenPath` |
| `version` in `Chart.yaml` | the API version: `v`, then the version with dashes for dots | `1.2.0` → `composition.krateo.io/v1-2-0` |
| `values.schema.json` | the `spec` of the new kind, and the order form in the portal | `spec.company.name`, `spec.office.pet`, ... |
| `values.yaml` | the defaults of the `spec` fields that have a `default` in the schema | `office.pet: cat` |

Each time someone orders the blueprint, from the portal or with `kubectl`, they create an object of this new kind, called a **composition**. Krateo installs each composition as a Helm release of the chart, with the composition's `spec` as the values. [How compositions work](../02-compositions/how-compositions-work.md) explains the rest.

Every patch release of the chart gets its own API version: chart `1.2.1` would serve `v1-2-1`. [Blueprint versions and upgrades](./blueprint-versions-and-upgrades.md) explains how existing compositions move to it.

## Add a values schema

Krateo builds the new kind from the chart's `values.schema.json`, at the root of the chart. A chart without one isn't published: the blueprint reports `Ready=False` with the reason `ValuesSchemaMissing`.

The schema describes every value a person may set. This is the schema of a small chart, `my-app`:

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "replicas": {
      "type": "integer",
      "title": "Replicas",
      "description": "How many copies of the app run.",
      "minimum": 1,
      "maximum": 5,
      "default": 1
    },
    "size": {
      "type": "string",
      "title": "Size",
      "description": "small or large.",
      "enum": ["small", "large"],
      "default": "small"
    },
    "global": {
      "type": "object",
      "title": "Global",
      "description": "Set by Krateo when it installs the chart. Leave it empty."
    }
  }
}
```

A few rules make the schema work well with Krateo:

- **Every value a person may set is a property.** Values that are left out of the schema can't be set in an order.
- **Give each property a `title` and a `description`.** The portal's order form shows them as the field's label and help text. [Shape the order form of a blueprint](./advanced/shape-the-order-form-of-a-blueprint.md) shows what else you can change.
- **Use constraints.** `enum`, `minimum`, `maximum`, `pattern` and `required` become validation rules on the new kind, so a wrong value is refused when someone orders, not later when Helm installs the chart.
- **Keep `values.yaml` and the schema's defaults the same.** For every field that has a `default` in the schema, Krateo takes the value from `values.yaml`, because that is what Helm uses. A field without one isn't shown in an order's `spec`. A `default` in the schema whose key is missing from `values.yaml` is dropped. When they disagree, the blueprint's `SchemaDefaultsMatchValues` condition names each path.
- **Allow `global`.** Krateo passes the chart a `global` object (see below). If the schema sets `"additionalProperties": false` at the top, declare `global` as an object, or Helm refuses the values.

Most JSON Schema features work. A few can't be expressed in a Kubernetes CRD, and Krateo loosens or drops them. [Check a chart before publishing](./advanced/check-a-chart-before-publishing.md) lists them, and shows how to see what happens to your schema before you publish it.

If a chart has no schema and you can't add one, a blueprint can ask Krateo to infer one from `values.yaml` with the annotation `krateo.io/values-schema: infer`. An inferred schema has types but no constraints, so any value of the right type is accepted.

## Values Krateo adds

When Krateo installs a composition, it adds these values under `global`, next to the composition's `spec`. A chart may use them, for example to name or label what it creates, but doesn't have to:

| Value | What it holds | For the Quickstart's `my-game` |
|---|---|---|
| `global.compositionName` | the composition's name | `my-game` |
| `global.compositionNamespace` | its namespace | `demo-system` |
| `global.compositionId` | its UID, unique in the cluster | `d9ffdda0-...` |
| `global.compositionKind` | the kind | `GoldenPath` |
| `global.compositionGroup` | the API group | `composition.krateo.io` |
| `global.compositionResource` | the plural resource name | `goldenpaths` |
| `global.compositionApiVersion` | the composition's apiVersion | `composition.krateo.io/v1-2-0` |
| `global.compositionInstalledVersion` | the API version being installed | `v1-2-0` |
| `global.krateoNamespace` | the namespace Krateo runs in | `krateo-system` |
| `global.gracefullyPaused` | `"true"` while the composition is [gracefully paused](../02-compositions/pause-and-resume.md), else `"false"` | `"false"` |

If a composition's `spec.global` sets one of these keys, Krateo's value overrides it. Other keys under `global` reach the chart unchanged.

## Name what the chart creates

Krateo doesn't name a composition's Helm release after the composition alone: it adds a dash and 8 characters derived from the composition's UID. The composition `my-game` is installed as the release `my-game-zf44zzv4`. The suffix keeps two compositions of different kinds, with the same name in the same namespace, from sharing one release. [How compositions work](../02-compositions/how-compositions-work.md) has the details.

Many charts name their objects after the release, for example the ones made with `helm create`. Their objects get the suffix too, such as `svc/my-game-zf44zzv4`. You can keep that, or name the objects after the composition instead:

- **Names based on the release** never collide, but people can't guess them: they find the objects by label, as shown below.
- **Names based on the composition**, with `{{ .Values.global.compositionName }}` in the templates, are the names people chose, such as `svc/my-game`. Two compositions of one kind can't have the same name in one namespace, so these names don't collide within a blueprint. They can collide with another chart that uses the same names in that namespace.

Either way, Krateo labels every object in the release, so a label selector finds them. Helm hooks and the files in `crds/` don't get the labels.

```sh
kubectl -n demo-system get deployments,services -l krateo.io/composition-name=my-game
```

The labels are `krateo.io/composition-name`, `krateo.io/composition-namespace`, `krateo.io/composition-id`, `krateo.io/composition-kind`, `krateo.io/composition-group`, `krateo.io/composition-resource`, `krateo.io/composition-installed-version` and `krateo.io/krateo-namespace`.

## What a chart may contain

Krateo does nothing unusual with the release: it installs, upgrades and uninstalls it as `helm` would. The only additions are the `global` values and the labels above. So a chart may contain anything Helm can install:

- **Any Kubernetes resources**, including resources of other controllers that create things outside the cluster, such as a database on a cloud or a Git repository. See [How Krateo connects to a cloud](../../03-clouds/how-krateo-connects-to-a-cloud.md).
- **Hooks.** Krateo runs install, upgrade and delete hooks as Helm does. If a first install fails or is interrupted, Krateo installs it again, so install hooks may run more than once. [Recover a stuck install](../02-compositions/advanced/recover-a-stuck-install.md) explains how to keep that manual.
- **A `crds/` folder.** Helm installs these CRDs with the first install of a release and never upgrades them.
- **Subcharts**, packaged in the chart's `charts/` folder.

## Keep the chart name short

A composition's name can have at most 44 characters. For the names built from the chart, the limit is on the chart's side: Kubernetes limits names to 63 characters, and Krateo builds several names from the chart's name and version. The longest is usually the name of the blueprint's controller, `<plural kind>-<API version>-controller`: golden-path 1.2.0 gives `goldenpaths-v1-2-0-controller`, 29 characters. A name that doesn't fit stops the blueprint with `Ready=False` and the reason `DerivedNameTooLong`.

So the plural kind and the API version together may have **at most 51 characters**: 63, less the two dashes and `controller`. The plural kind is about as long as the chart's name: `golden-path` gives `goldenpaths`, 11 characters. The API version is `v` and the version with dashes for dots: `1.0.0-rc.1` gives `v1-0-0-rc-1`, 11 characters. With a version of that length, keep the chart's name under about 40 characters.

## Optional: the blueprint contract

The [blueprint contract](https://github.com/krateo-platformops/blueprint-contract-spec) describes what a blueprint declares and how it works together with the platform: sign-in, roles, usage, health, events, tags and support requests. A chart doesn't need it to be published as a blueprint. If you want to adopt it, start with the README, then read [the interfaces at run time](https://github.com/krateo-platformops/blueprint-contract-spec/blob/main/docs/interfaces.md) and [the schema](https://github.com/krateo-platformops/blueprint-contract-spec/tree/main/schemas/v2).

## Next steps

- [Publish a blueprint](./publish-a-blueprint.md)
- [Check a chart before publishing](./advanced/check-a-chart-before-publishing.md): see what Krateo makes of the schema, without a cluster
- [Custom status and health](./advanced/custom-status-and-health.md): show more than Ready in a composition's status
