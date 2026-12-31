---
title: Publish a blueprint
description: Register a Helm chart with a CompositionDefinition, from an OCI registry, a Helm repository or a .tgz URL, and read what Krateo reports back.
sidebar_position: 3
type: how-to
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

You publish a chart as a blueprint with a **CompositionDefinition**: a Kubernetes resource that names the chart and its version. Krateo reads the chart, creates a new kind for it, and starts a controller that installs each order of that kind.

Each blueprint has one CompositionDefinition, so `kubectl get compositiondefinitions` lists your blueprints.

The examples publish the Quickstart's game, `golden-path` 1.2.0, in the namespace `demo-system`. If you have published it already, they change nothing. You can also publish a blueprint in the portal, as the [Quickstart](../../01-get-started/quickstart.md#publish-the-game) shows.

## Put the chart into a registry

Krateo gets the chart from an OCI registry, a Helm repository or a web address. `golden-path` is in a registry already. To publish a chart of your own, such as the one from [Write a chart for Krateo](./write-a-chart-for-krateo.md), package it and push it first:

```sh
helm package my-app
helm push my-app-0.1.0.tgz oci://registry.example.com/charts
```

## Create the CompositionDefinition

Where the chart lives decides how you name it in `spec.chart`:

<Tabs groupId="chart-source">
<TabItem value="oci" label="OCI registry" default>

Give the registry's path in `url`, the chart's name in `repo`, and its version:

```sh
kubectl apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: golden-path
  namespace: demo-system
spec:
  chart:
    url: oci://ghcr.io/krateo-platformops/charts
    repo: golden-path
    version: "1.2.0"
EOF
```

The portal's install form writes the address the same way. You can also give the full address in `url`, such as `oci://ghcr.io/krateo-platformops/charts/golden-path`, and leave out `repo`: it names the same chart.

</TabItem>
<TabItem value="helm-repo" label="Helm repository">

Give the repository's address in `url`, the chart's name in `repo`, and its version. For a chart you would install with `helm repo add example https://charts.example.com` and `helm install example/my-app`:

```sh
kubectl apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: my-app
  namespace: demo-system
spec:
  chart:
    url: https://charts.example.com
    repo: my-app
    version: "0.1.0"
EOF
```

A Helm repository also accepts a version range, such as `0.1.x`. Krateo then picks the newest version that matches.

</TabItem>
<TabItem value="tgz" label=".tgz URL">

Give the address of the packaged chart. The version is the one inside the package, so leave `version` out:

```sh
kubectl apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: my-app
  namespace: demo-system
spec:
  chart:
    url: https://example.com/charts/my-app-0.1.0.tgz
EOF
```

</TabItem>
</Tabs>

- **Always set a version** for a chart from a registry or a repository. For an OCI registry, a CompositionDefinition without one takes the newest stable version it finds, so what it installs can change although nobody edited it. Once set, `version` and `repo` can be changed but not removed.
- **The namespace is where the blueprint lives,** not where the orders go. Users can order the blueprint in any namespace in which they may create resources.

## Wait until it's ready

This takes under a minute for a small chart:

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

Then look at what Krateo created:

```sh
kubectl get compositiondefinition golden-path -n demo-system -o wide
```

```
NAME          READY   SYNCED   AGE   API VERSION                    KIND         PACKAGE URL                                                 TARGET   CONNECTION   GENERATION   OBSERVED
golden-path   True    True     67m   composition.krateo.io/v1-2-0   GoldenPath   oci://ghcr.io/krateo-platformops/charts/golden-path:1.2.0   Local    Healthy      1            1
```

At the end of the line, `OBSERVED` equals `GENERATION`: the status describes your last change of the blueprint.

The new kind, `GoldenPath`, is now part of the Kubernetes API. `kubectl explain` lists the values that an order may set:

```sh
kubectl explain goldenpaths.spec --api-version=composition.krateo.io/v1-2-0
```

The blueprint also has a **controller** of its own: a Deployment that installs, upgrades and repairs its compositions. Its name contains the plural of the kind, and the version:

```sh
kubectl get deployment goldenpaths-v1-2-0-controller -n krateo-system
```

```
NAME                            READY   UP-TO-DATE   AVAILABLE   AGE
goldenpaths-v1-2-0-controller   1/1     1            1           67m
```

You never manage it: Krateo starts it with the blueprint and removes it with the blueprint.

In the portal, the blueprint appears under **Blueprints** > **Added by your team**. Its page shows what the chart creates at its default values, and which images it runs.

## Get the names for a script

The plural of a kind follows English rules and isn't always the kind plus `s`, and the API version changes with every version of the chart. A script can read both from the status of the blueprint:

```sh
kubectl get compositiondefinition golden-path -n demo-system \
  -o jsonpath='{.status.apiVersion} {.status.kind} {.status.resource}{"\n"}'
```

```
composition.krateo.io/v1-2-0 GoldenPath goldenpaths
```

## If it isn't ready

Print the conditions of the blueprint:

```sh
kubectl get compositiondefinition golden-path -n demo-system \
  -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}: {.message}{"\n"}{end}'
```

The reason of `Ready` says what's wrong, and its message names the cause. These are the ones that you meet most:

- **`Creating`**: Krateo is creating the kind or starting the controller. Wait.
- **`ChartUnreadable`**: Krateo can't get the chart or read it: a wrong URL or version, an invalid chart, or a registry that needs [credentials](./use-a-private-registry.md).
- **`Unavailable`**: the registry has timed out or answered with a server error for more than about 2 minutes, or the blueprint's controller has just stopped running.
- **`ValuesSchemaMissing`**: the chart has no `values.schema.json`.
- **`SchemaDefaultContradiction`**: a default in the schema breaks the rules of its own field, for example `"default": "medium"` on a field whose `enum` allows only `small` and `large`.
- **`DerivedNameTooLong`**: a name built from the chart's name and version is too long for Kubernetes. [Shorten the chart's name](./write-a-chart-for-krateo.md#what-a-chart-may-contain).

[Ready reasons](/components/reference/ready-reasons) lists all of them.

If you can't add a schema to a chart, for example because it isn't yours, let Krateo infer one from the chart's `values.yaml`: set the annotation `krateo.io/values-schema: infer` on the CompositionDefinition. An inferred schema has types but no rules, so an order can have any value of the right type.

## Remove a blueprint

:::danger[This deletes what users ordered]
Deleting a CompositionDefinition also deletes the compositions on its current chart version, in all namespaces, and uninstalls their releases. **Their data goes too:** a volume claim that belongs to a release is deleted with it, and depending on the StorageClass, its volume as well. This can't be undone.

Compositions on an older chart version keep running, but nothing looks after them any more, and the definition stays in deletion. Move or delete them first.
:::

List the compositions, and back up what you need:

```sh
kubectl get goldenpaths -A
```

Then delete the blueprint:

```sh
kubectl delete compositiondefinition golden-path -n demo-system
```

Krateo removes the kind, its controller and the compositions on the blueprint's current chart version. Three things stay:

- objects that the chart marks `helm.sh/resource-policy: keep`
- usually, the volume claims that a StatefulSet made from its `volumeClaimTemplates`
- the releases of compositions whose [deletion policy](../02-compositions/advanced/management-and-deletion-policies.md) is `orphan`

If another CompositionDefinition publishes the same kind, the kind and its compositions stay too, with that blueprint.

If the definition stays in deletion, read its `Synced` condition. Krateo waits while it can't read the chart of another CompositionDefinition, because that chart might define the same kind. Correct the definition that the message names, for example its chart address or its login. Delete it only if no composition uses it, because deleting a definition also removes its compositions.

To stop changes without deleting anything, [pause the compositions](../02-compositions/pause-and-resume.md) instead.

## Next steps

- [Use a private registry](./use-a-private-registry.md)
- [Blueprint versions and upgrades](./blueprint-versions-and-upgrades.md)
