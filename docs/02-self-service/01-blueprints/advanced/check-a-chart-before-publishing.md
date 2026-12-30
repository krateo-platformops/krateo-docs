---
title: Check a chart before publishing
description: Run crdcheck on a chart to see the kind Krateo would build from it, which parts of its schema it can't enforce, and which defaults differ, without a cluster.
sidebar_position: 2
type: how-to
---

Krateo builds a Kubernetes CRD from the `values.schema.json` of each chart. Not everything that JSON Schema can say fits in a CRD, and the API server refuses a CRD whose validation rules are too expensive. Without a check, you notice these problems only once the chart is published.

`crdcheck` tells you before. It's a command of the core-provider image that builds and validates the CRD exactly as Krateo does, but on your laptop or in CI, without a cluster. You need [Docker](https://docs.docker.com/get-docker/).

## Check a chart

Use the core-provider version your Krateo runs, because the generator changes between releases. This puts its image into a variable for the commands below:

```sh
IMAGE=$(kubectl get pods -n krateo-system -l app.kubernetes.io/name=core-provider \
  -o jsonpath='{.items[0].spec.containers[0].image}')
echo "$IMAGE"
```

Without a cluster, for example in CI, set `IMAGE` to `ghcr.io/krateo-platformops/core-provider:` and the version.

This example copies the chart `my-app` from [Write a chart for Krateo](../write-a-chart-for-krateo.md#start-with-a-chart), puts some problems into its schema and its values, and checks it:

```sh
cp -R my-app broken-app
cat > broken-app/values.yaml <<'EOF'
replicas: 2
EOF
cat > broken-app/values.schema.json <<'EOF'
{
  "type": "object",
  "properties": {
    "replicas": {"type": "integer", "minimum": 1, "default": 1},
    "size": {"type": "string", "enum": ["small", "large"], "default": "small"},
    "labels": {"type": "object", "patternProperties": {"^[a-z]+$": {"type": "string"}}},
    "global": {"type": "object"}
  }
}
EOF
docker run --rm -v "$PWD:/w" "$IMAGE" crdcheck --chart /w/broken-app
```

```
core-provider: 2.13.194
definition: applied=false statusFields=0
GVK: composition.krateo.io/v0-1-0, Kind=MyApp
CRD: myapps.composition.krateo.io
Warnings (1):
  path="spec.labels" kind=StructureLoosened message=patternProperties unsupported -> preserve-unknown
1 schema defaults do not reach the CRD (values.yaml has no such key):
  size (schema default "small")
1 schema defaults are replaced in the CRD by the value in values.yaml:
  replicas: schema=1 values.yaml=2
x-kubernetes-validations (0):
OK: the CRD was generated and passed validation
```

- **`GVK` and `CRD`**: the kind and API version of the blueprint's compositions, and the CRD's name.
- **`Warnings`**: what the CRD does differently from the schema. Here `labels` accepts any keys, because a CRD can't express `patternProperties`. Helm still checks the values against the full schema when it installs, so a wrong value is refused then, not when the order is created.
- **Defaults that don't reach the CRD**: `size` has a default in the schema but no key in `values.yaml`, so the kind has no default for it. Helm wouldn't apply it either. Add `size: small` to `values.yaml`.
- **Defaults replaced**: `replicas` defaults to 2, the value in `values.yaml`, not to the schema's 1. Make them the same.
- **`x-kubernetes-validations`**: the validation rules the CRD carries, written in CEL. Krateo generates some from the schema, for example for `if`/`then`/`else` and `dependentRequired`.

The exit code says whether the chart can be published:

| Exit code | Meaning |
|---|---|
| 0 | The CRD was built and passed the API server's validation. Warnings don't change this |
| 1 | Building or validating the CRD failed. The error is printed. On a cluster, the blueprint would not become ready |
| 2 | The chart couldn't be read: not found, no `values.schema.json`, or wrong arguments |

The image runs as user 65532. If it can't read your files, make them readable by everyone with `chmod -R a+rX broken-app`.

## Check a packaged or published chart

`--chart` also takes a packaged `.tgz`, or an `oci://` or `https://` address, with `--version` where the address needs one:

```sh
docker run --rm "$IMAGE" crdcheck --chart oci://ghcr.io/krateo-platformops/charts/golden-path --version 1.2.0
```

`crdcheck` can't sign in to a registry. Pull a private chart with Helm first, and check the file.

## Fix a rule that costs too much

The API server estimates how expensive each validation rule could be to check, and refuses a CRD whose rules could cost too much. The error contains `estimated rule cost exceeds budget`. On a cluster, the blueprint's `Synced` condition shows the same error.

The estimate assumes the worst case for every string, list and map with no size limit. So the fix is to give the fields the rule reads a limit: `maxLength` on strings, `maxItems` on lists, `maxProperties` on maps. A list of objects with `maxItems: 50` and string fields with `maxLength: 63` is usually enough. Run `crdcheck` again until it exits with 0.

## What the schema can use

Most of JSON Schema works, including `type`, `enum`, `const`, `minimum` and `maximum`, `minLength` and `maxLength`, `pattern`, `format`, `required`, `items`, `additionalProperties`, `allOf`, `$ref` and `$defs`. Krateo also enforces `dependentRequired`, and `not` and `if`/`then`/`else` when their conditions are simple. It drops the others with a warning.

What a CRD can't enforce:

| In the schema | In the CRD |
|---|---|
| `patternProperties`, `unevaluatedProperties` | The object accepts any keys |
| `dependentSchemas`, `prefixItems`, `unevaluatedItems` | Dropped |
| A field that may be a number or a string | Accepted as either, and checked by an admission policy Krateo creates |
| A field that may be an integer or a string | Accepted as either, as Kubernetes does for ports |

## Check the blueprint's status fields too

If the blueprint adds [status fields](./custom-status-and-health.md), they become part of the CRD, and their validation rules count against the same limits. Pass the CompositionDefinition with `--definition` to check them as well:

```sh
docker run --rm -v "$PWD:/w" "$IMAGE" crdcheck --chart /w/my-app-0.1.0.tgz --definition /w/compositiondefinition.yaml
```

The definition's `spec.chart.version` must equal the chart's version, and the chart's name must match its URL.

## Read the warnings of a published blueprint

A published blueprint reports the same in its conditions. They never stop it from working:

- **`SchemaFullyEnforced`** is `False` when Krateo had to drop or loosen part of the schema. The full list is in `status.schemaWarnings`.
- **`SchemaDefaultsMatchValues`** is `False` when a default in the schema differs from `values.yaml`. Its message names each path.
- **`ValuesSchemaAuthored`** is `True` when the chart has a schema of its own, and `False` when Krateo [inferred it](../publish-a-blueprint.md#if-it-isnt-ready).

## Use it in CI

Run `crdcheck` on every change to the chart, and fail the build on exit codes 1 and 2. To also fail on lost checks, add `--output json`, which prints one JSON object, and fail when one of its `warnings` has the kind `ConstraintDropped` or `StructureLoosened`.

## Next steps

- [Pin a chart by digest](./pin-a-chart-by-digest.md)
