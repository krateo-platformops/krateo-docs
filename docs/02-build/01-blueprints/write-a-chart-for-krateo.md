---
title: Write a chart for Krateo
description: What a Helm chart needs before Krateo can offer it as a blueprint, the values Krateo passes to it, and how to name what it creates.
sidebar_position: 1
type: how-to
---

A blueprint is an ordinary Helm chart. Krateo needs one extra file in it, `values.schema.json`, and passes the chart a few values of its own when it installs it. This page covers both, and how to name the objects the chart creates.

If you already have a chart that installs with `helm install`, you are most of the way there.

## What Krateo makes of a chart

When you publish a chart, Krateo turns it into a new kind of Kubernetes resource:

| From the chart | Becomes | Example: the Quickstart's game |
|---|---|---|
| `name` in `Chart.yaml` | the kind, in PascalCase | `golden-path` → `GoldenPath` |
| `version` in `Chart.yaml` | the API version: `v`, then the version with dashes for dots | `1.0.0` → `composition.krateo.io/v1-0-0` |
| `values.schema.json` | the `spec` of the new kind, and the order form in the portal | `spec.company.name`, `spec.office.pet`, ... |
| `values.yaml` | the defaults of the `spec` fields | `office.pet: cat` |

Each order of the kind, called a composition, is installed as a Helm release of the chart, with the composition's `spec` as the values. [How compositions work](../02-compositions/how-compositions-work.md) explains the rest.

Every patch release of the chart gets its own API version: chart `1.0.1` serves `v1-0-1`. [Release a new chart version](./release-a-new-chart-version.md) explains how existing compositions move to it.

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
- **Give each property a `title` and a `description`.** The portal's order form shows them as the field's label and help text.
- **Use constraints.** `enum`, `minimum`, `maximum`, `pattern` and `required` become validation rules on the new kind, so a wrong value is refused when someone orders, not later when Helm installs the chart.
- **Keep `values.yaml` and the schema's defaults the same.** Krateo takes each field's default from `values.yaml`, because that is what Helm uses. A `default` in the schema whose key is missing from `values.yaml` is dropped. When they disagree, the blueprint's `SchemaDefaultsMatchValues` condition names each path.
- **Allow `global`.** Krateo passes the chart a `global` object (see below). If the schema sets `"additionalProperties": false` at the top, declare `global` as an object, or Helm refuses the values.

Most JSON Schema features work. A few can't be expressed in a Kubernetes CRD, and Krateo loosens or drops them. [Check a chart before publishing](./advanced/check-a-chart-before-publishing.md) lists them, and shows how to see what happens to your schema before you publish it.

If a chart has no schema and you can't add one, a blueprint can ask Krateo to infer one from `values.yaml` with the annotation `krateo.io/values-schema: infer`. An inferred schema has types but no constraints, so any value of the right type is accepted.

## Use the values Krateo passes

When Krateo installs a composition, it adds these values under `global`, next to the composition's `spec`:

| Value | What it holds | For the Quickstart's `my-game` |
|---|---|---|
| `global.compositionName` | the composition's name | `my-game` |
| `global.compositionNamespace` | its namespace | `demo-system` |
| `global.compositionId` | its UID, unique in the cluster | `d9ffdda0-...` |
| `global.compositionKind` | the kind | `GoldenPath` |
| `global.compositionGroup` | the API group | `composition.krateo.io` |
| `global.compositionResource` | the plural resource name | `goldenpaths` |
| `global.compositionApiVersion` | the composition's apiVersion | `composition.krateo.io/v1-0-0` |
| `global.compositionInstalledVersion` | the API version being installed | `v1-0-0` |
| `global.krateoNamespace` | the namespace Krateo runs in | `krateo-system` |
| `global.gracefullyPaused` | `"true"` while the composition is [gracefully paused](../02-compositions/pause-and-resume.md), else `"false"` | `"false"` |

Krateo's values win over a key with the same name in the composition's `spec.global`. Other keys you set under `global` are kept.

## Name what the chart creates

Krateo installs each composition as a Helm release whose name is the composition's name, a dash and 8 characters derived from the composition's UID, for example `my-game-zf44zzv4`. The suffix keeps two compositions of different kinds, with the same name in the same namespace, from sharing one release. [How compositions work](../02-compositions/how-compositions-work.md) has the details.

So `{{ .Release.Name }}` isn't the name a person chose. Choose what the chart's objects are named after:

- **`{{ .Values.global.compositionName }}`** gives names people can guess, such as `svc/my-game`. Two compositions of one kind can't have the same name in one namespace, so these names don't collide within a blueprint. They can collide with another chart that uses the same names in that namespace.
- **`{{ .Release.Name }}`** gives names that never collide, such as `svc/my-game-zf44zzv4`. People then look the name up by label.

Either way, Krateo labels every object the chart creates with the composition it belongs to, so a label selector always finds them:

```sh
kubectl -n demo-system get deployments,services -l krateo.io/composition-name=my-game
```

The labels are `krateo.io/composition-name`, `krateo.io/composition-namespace`, `krateo.io/composition-id`, `krateo.io/composition-kind`, `krateo.io/composition-group`, `krateo.io/composition-resource` and `krateo.io/composition-installed-version`.

Put namespaced objects in the composition's namespace: set `namespace: {{ .Release.Namespace }}` on each of them. Krateo installs the release into the composition's namespace.

## What a chart may contain

Anything Helm can install:

- **Any Kubernetes resources**, including resources of other controllers that create things outside the cluster, such as a database on a cloud or a Git repository. See [Providers](../providers.md).
- **Hooks.** Krateo runs install, upgrade and delete hooks as Helm does. If a first install fails or is interrupted, Krateo installs it again, so install hooks may run more than once. [Recover a stuck install](../02-compositions/advanced/recover-a-stuck-install.md) explains how to keep that manual.
- **A `crds/` folder.** Helm installs these CRDs with the first install of a release and never upgrades them.
- **Subcharts**, packaged in the chart's `charts/` folder.

## Keep names short

The kind, the API version and the name of the controller that runs the blueprint are all built from the chart's name and version, and Kubernetes limits their length: the controller's name, for example, is the plural kind, the API version and `-controller`, at most 63 characters. When a name doesn't fit, the blueprint reports `Ready=False` with the reason `DerivedNameTooLong` and names what is too long. Keep the chart name short, and keep pre-release suffixes brief.

## Package and push the chart

Krateo reads charts from an OCI registry, a Helm repository or a `.tgz` URL. To push to an OCI registry:

```sh
helm package ./my-app
helm push my-app-0.1.0.tgz oci://registry.example.com/charts
```

The chart is then at `oci://registry.example.com/charts/my-app`, version `0.1.0`. If the registry needs a sign-in, see [Use a private registry](./use-a-private-registry.md).

Before you publish it, check that the chart renders with its defaults, and that Krateo can turn its schema into a kind:

```sh
helm template my-app ./my-app
```

```sh
docker run --rm -v "$PWD:/w" ghcr.io/krateo-platformops/core-provider:2.13.184 crdcheck --chart /w/my-app
```

[Check a chart before publishing](./advanced/check-a-chart-before-publishing.md) explains the second command's output.

## Next steps

- [Publish a blueprint](./publish-a-blueprint.md)
- [Custom status and health](./advanced/custom-status-and-health.md): show more than Ready in a composition's status
