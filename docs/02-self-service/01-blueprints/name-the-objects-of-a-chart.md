---
title: Name the objects of a chart
description: Use the values that Krateo adds under global to name what a chart creates after the composition, and find the objects by their labels.
sidebar_position: 2
type: how-to
---

Every composition of a blueprint installs the same chart, so the objects of each one need names of their own. Most charts use the name of the Helm release. In Krateo, that name has a suffix that users don't know, so you may want to use the name of the composition instead.

The examples continue the chart `my-app` from [Write a chart for Krateo](./write-a-chart-for-krateo.md#start-with-a-chart).

## The release name has a suffix

Krateo installs the composition `my-game` as the release `my-game-zf44zzv4`. The eight characters at the end come from the UID of the composition. They keep two compositions with the same name apart, when they belong to different blueprints and are in the same namespace.

The Deployment of `my-app` has the name `{{ .Release.Name }}`, so it gets the suffix too. Such names never collide, but users can't guess them.

## Use the name of the composition

Krateo passes the name of the composition to the chart, in the value `global.compositionName`. Add a Service that uses it:

```sh
cat > my-app/templates/service.yaml <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: {{ .Values.global.compositionName }}
spec:
  selector: {app: {{ .Release.Name }}}
  ports:
    - port: 80
      targetPort: 8080
EOF
```

To see the result without a cluster, give Helm the release name and the value that Krateo would use for a composition `shop`:

```sh
helm template shop-zf44zzv4 my-app --show-only templates/service.yaml \
  --set global.compositionName=shop
```

```
---
# Source: my-app/templates/service.yaml
apiVersion: v1
kind: Service
metadata:
  name: shop
spec:
  selector: {app: shop-zf44zzv4}
  ports:
    - port: 80
      targetPort: 8080
```

The Service has the name that the user chose, `shop`. Its selector still uses the release name, as the labels of the pods do.

Within a blueprint, these names don't collide either: two compositions of one kind can't have the same name in one namespace. They can collide with another chart that uses the same names in that namespace.

Helm alone leaves the value empty. If the chart should also work with plain `helm install`, write `{{ .Values.global.compositionName | default .Release.Name }}`.

## All the values that Krateo adds

Krateo adds these values under `global`, next to the `spec` of the composition. A chart may use them, but doesn't have to:

| Under `global` | What it holds | For `my-game` |
|---|---|---|
| `compositionName` | the composition's name | `my-game` |
| `compositionNamespace` | its namespace | `demo-system` |
| `compositionId` | its UID, unique in the cluster | `d9ffdda0-...` |
| `compositionKind` | the kind | `GoldenPath` |
| `compositionGroup` | the API group | `composition.krateo.io` |
| `compositionResource` | the plural resource name | `goldenpaths` |
| `compositionApiVersion` | the composition's apiVersion | `composition.krateo.io/v1-2-0` |
| `compositionInstalledVersion` | the API version being installed | `v1-2-0` |
| `krateoNamespace` | the namespace Krateo runs in | `krateo-system` |
| `gracefullyPaused` | `"true"` while the composition is [gracefully paused](../02-compositions/pause-and-resume.md), else `"false"` | `"false"` |

If a composition's `spec.global` sets one of these keys, Krateo's value overrides it. Other keys under `global` reach the chart unchanged.

## Find the objects by label

Whatever their names are, Krateo labels every object in the release, so a label selector finds them:

```sh
kubectl -n demo-system get deployments,services -l krateo.io/composition-name=my-game
```

Helm hooks and the files in `crds/` don't get the labels. [Fields of a composition](../02-compositions/composition-fields.md#labels-on-what-krateo-creates) lists all the labels.

## Next steps

- [Publish a blueprint](./publish-a-blueprint.md)
