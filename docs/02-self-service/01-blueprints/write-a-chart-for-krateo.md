---
title: Write a chart for Krateo
description: Add a values schema to a Helm chart, so that Krateo can offer the chart as a blueprint, with an order form and rules for each order.
sidebar_position: 1
type: how-to
---

A blueprint is an ordinary Helm chart with one extra file, `values.schema.json`. The file describes the values that an order may set. Krateo builds the order form from it, and refuses an order that breaks its rules.

For this page you need [Helm](https://helm.sh/docs/intro/install/), but no cluster.

## Start with a chart

If you have a chart that installs with `helm install`, use that one. Otherwise, create this small chart. It runs a web server, and its values set the number of copies and their size:

```sh
mkdir -p my-app/templates
cat > my-app/Chart.yaml <<'EOF'
apiVersion: v2
name: my-app
version: 0.1.0
EOF
cat > my-app/values.yaml <<'EOF'
replicas: 1
size: small
global: {}
EOF
cat > my-app/templates/deployment.yaml <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}
spec:
  replicas: {{ .Values.replicas }}
  selector:
    matchLabels: {app: {{ .Release.Name }}}
  template:
    metadata:
      labels: {app: {{ .Release.Name }}}
    spec:
      containers:
        - name: web
          image: ghcr.io/nginx/nginx-unprivileged:1.30
          resources:
            limits:
              memory: {{ if eq .Values.size "large" }}256Mi{{ else }}64Mi{{ end }}
EOF
```

`global` stays empty: Krateo fills it in when it installs the chart. [Name the objects of a chart](./name-the-objects-of-a-chart.md) shows what's in it.

## Add a values schema

The schema has a property for each value that an order may set. A value without one can't be set:

```sh
cat > my-app/values.schema.json <<'EOF'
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
      "description": "How much memory each copy may use.",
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
EOF
```

Helm checks values against the same file, so you can try the rules right away. Ask for more copies than the schema allows:

```sh
helm template my-app --set replicas=9
```

```
Error: values don't meet the specifications of the schema(s) in the following chart(s):
my-app:
- at '/replicas': maximum: got 9, want 5
```

- **`title` and `description`** become the label and the help text of the field in the order form. [Shape the order form of a blueprint](./advanced/shape-the-order-form-of-a-blueprint.md) shows what else you can change.
- **`minimum`, `maximum`, `enum`, `pattern` and `required`** are the rules. Krateo makes them part of the new kind, so a wrong value is refused when a user orders, not later when Helm installs the chart.
- **`default`** fills in a value that the order leaves out. Use the same defaults as in `values.yaml`. If they differ, Krateo takes the one from `values.yaml`, because that's what Helm uses. If `values.yaml` doesn't have the value, Krateo drops the default.
- **`additionalProperties: false`** refuses values that the schema doesn't name. The schema then has to name `global`, or Helm refuses what Krateo adds.

Most JSON Schema features work. [Check a chart before publishing](./advanced/check-a-chart-before-publishing.md) lists the ones that don't, and shows what Krateo makes of your schema.

## Explain why an order is refused

The schema can't express every rule. For the others, stop the chart in a template, with Helm's `fail` or `required`:

```yaml
{{- if and (eq .Values.size "small") (gt (int .Values.replicas) 2) }}
{{- fail "choose the size large for more than 2 replicas" }}
{{- end }}
```

The composition then has the condition `ChartRenderable=False` with the reason `TemplateRefused`. Its message names the file and the line, but not your sentence, because a sentence can contain a value that somebody ordered.

To show the sentences of a chart, the platform team first reads them all and checks that none prints a value. Then it lists the chart in the values file of the installer, up to the last version that somebody has read:

```yaml
core-provider:
  errorTexts:
    checkedCharts:
      - oci://ghcr.io/example/charts/my-app >=0.1.0 <=0.1.0
```

An entry without an upper limit doesn't count. [Change a component's values safely](../../08-administration/change-a-component-s-values-safely.md) shows how to apply the file.

## What Krateo makes of the chart

When you publish the chart, Krateo turns it into a new kind of Kubernetes resource:

| From the chart | Becomes | For `my-app` |
|---|---|---|
| `name` in `Chart.yaml` | the kind, in PascalCase | `MyApp` |
| `version` in `Chart.yaml` | the API version: `v`, then the version with dashes for dots | `composition.krateo.io/v0-1-0` |
| `values.schema.json` | the `spec` of the kind, and the order form | `spec.replicas`, `spec.size` |
| `values.yaml` | the defaults in the `spec` | `replicas: 1`, `size: small` |

In the [Quickstart](../../01-get-started/quickstart.md), the chart `golden-path` 1.2.0 became the kind `GoldenPath` in `composition.krateo.io/v1-2-0`. Each order, such as `my-game`, is an object of that kind, called a **composition**. Krateo installs it as a Helm release of the chart, with its `spec` as the values. [How compositions work](../02-compositions/how-compositions-work.md) explains the rest.

## What a chart may contain

Anything that Helm can install. Krateo installs, upgrades and uninstalls the release as `helm` would:

- **Resources of other controllers** can create things outside the cluster, such as a database on a cloud or a Git repository. See [How Krateo connects to a cloud](../../03-clouds/how-krateo-connects-to-a-cloud.md).
- **Hooks** run as in Helm. If a first install fails or is interrupted, Krateo installs the chart again, so install hooks may run more than once. [Recover a stuck install](../02-compositions/advanced/recover-a-stuck-install.md) explains how to keep that manual.
- **CRDs in the folder `crds/`** are installed with the first install of a release, and never upgraded.
- **Subcharts** have to be packaged in the folder `charts/`.

Keep the name of the chart under about 40 characters. Krateo builds other names from it, such as `goldenpaths-v1-2-0-controller` for the controller of `golden-path` 1.2.0, and Kubernetes allows only 63 characters. The part before `-controller`, `goldenpaths-v1-2-0`, may have at most 52.

The [blueprint contract](https://github.com/krateo-platformops/blueprint-contract-spec) is an optional standard for how a blueprint works together with the platform: sign-in, roles, usage, health, events, tags and support requests.

## Next steps

- [Name the objects of a chart](./name-the-objects-of-a-chart.md)
- [Publish a blueprint](./publish-a-blueprint.md)
