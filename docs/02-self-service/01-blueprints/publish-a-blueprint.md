---
title: Publish a blueprint
description: Register a Helm chart with a CompositionDefinition, from an OCI registry, a Helm repository or a .tgz URL, and read what Krateo reports back.
sidebar_position: 2
type: how-to
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

You publish a chart as a blueprint by creating a **CompositionDefinition**: a resource that names the chart and its version. Krateo then reads the chart, creates a new kind for it and starts a controller that installs each order of that kind.

:::note[Blueprint or CompositionDefinition?]
The two words name the same thing from two sides. **Blueprint** is Krateo's word for the idea: a service built from a chart, that teams order and configure again and again. **CompositionDefinition** is the Kubernetes resource that publishes one. Each published blueprint is one CompositionDefinition, so `kubectl get compositiondefinitions` lists your blueprints.
:::

The examples use the Quickstart's game, golden-path 1.2.0, in the `demo-system` namespace. Any chart with a `values.schema.json` works the same way: see [Write a chart for Krateo](./write-a-chart-for-krateo.md).

## Create the CompositionDefinition

Where the chart lives decides how you name it in `spec.chart`:

<Tabs groupId="chart-source">
<TabItem value="oci" label="OCI registry" default>

Give the full address of the chart in `url`, and its version:

```sh
kubectl apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: golden-path
  namespace: demo-system
spec:
  chart:
    url: oci://ghcr.io/krateo-platformops/charts/golden-path
    version: "1.2.0"
EOF
```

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

A few things to know about `spec.chart`:

- **Always set a version.** For an OCI registry, a CompositionDefinition without one takes the newest stable version it finds, so what it installs can change without anyone editing it. Once set, `version` can be changed but not removed.
- **With an `oci://` URL, `repo` is added to the URL.** `url: oci://ghcr.io/krateo-platformops/charts` with `repo: golden-path` names the same chart as the example above. The portal's install form uses this form.
- **The namespace is where the blueprint lives,** not where orders go. People can order the blueprint in any namespace they may create resources in.
- **A chart behind a sign-in** needs credentials: see [Use a private registry](./use-a-private-registry.md).

## Wait until it's ready

Krateo fetches the chart, creates the kind and starts its controller. This takes under a minute for a small chart:

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

Then look at what it created:

```sh
kubectl get compositiondefinition golden-path -n demo-system -o wide
```

```
NAME          READY   SYNCED   AGE   API VERSION                    KIND         PACKAGE URL                                                 TARGET   CONNECTION   GENERATION   OBSERVED
golden-path   True    True     67m   composition.krateo.io/v1-2-0   GoldenPath   oci://ghcr.io/krateo-platformops/charts/golden-path:1.2.0   Local    Healthy      1            1
```

Each blueprint gets a **controller** of its own: a Deployment in Krateo's namespace, named after the plural kind and the API version. It watches the blueprint's compositions, and installs, upgrades and repairs each one. You never manage it: Krateo starts it with the blueprint and removes it with the blueprint.

```sh
kubectl get deployment goldenpaths-v1-2-0-controller -n krateo-system
```

```
NAME                            READY   UP-TO-DATE   AVAILABLE   AGE
goldenpaths-v1-2-0-controller   1/1     1            1           67m
```

The new kind is now part of the Kubernetes API. `kubectl explain` shows the fields an order may set:

```sh
kubectl explain goldenpaths.spec --api-version=composition.krateo.io/v1-2-0
```

The blueprint's status holds the kind, the API version and the plural name, so you don't have to work them out from the chart:

```sh
kubectl get compositiondefinition golden-path -n demo-system -o jsonpath='{.status.apiVersion} {.status.kind} {.status.resource}{"\n"}'
```

```
composition.krateo.io/v1-2-0 GoldenPath goldenpaths
```

This matters most for the plural name, which follows English rules and isn't always the kind plus `s`. It also matters for the API version, which changes with every chart version: an order sent to an older API version that no controller serves any more is accepted, but nothing picks it up.

## Read the conditions

`Ready` says whether the blueprint can take orders. While it isn't, its reason says why:

| Reason | Ready | What it means |
|---|---|---|
| `Available` | True | The kind is served and its controller runs |
| `Creating` | False | Krateo is creating the kind or starting the controller |
| `ChartUnreadable` | False | The chart can't be fetched or read: a wrong URL or version, a missing sign-in, or an invalid chart. The message names the cause |
| `Unavailable` | False | The registry has timed out or answered with a server error for more than about 2 minutes, or the blueprint's controller has just stopped running. The message names the cause |
| `ControllerNotRunning` | False | The blueprint's controller has been down for more than about 2 minutes |
| `ValuesSchemaMissing` | False | The chart has no `values.schema.json` |
| `SchemaDefaultContradiction` | False | A default in the schema breaks the rules of its own field, for example `"default": "medium"` on a field whose `enum` allows only `small` and `large`. Kubernetes refuses a kind whose defaults are invalid, so Krateo can't create it. The message names each such field |
| `DerivedNameTooLong` | False | A name built from the chart's name and version is too long for Kubernetes |

Every reason, for blueprints and compositions, is in [Ready reasons](/components/reference/ready-reasons).

Other conditions report on the schema, and never stop the blueprint from working:

- **`SchemaFullyEnforced`**: `False` when Krateo had to drop or loosen part of the schema. The full list is in `status.schemaWarnings`. See [Check a chart before publishing](./advanced/check-a-chart-before-publishing.md).
- **`SchemaDefaultsMatchValues`**: `False` when a default in the schema differs from `values.yaml`. The kind uses the value from `values.yaml`.
- **`ValuesSchemaAuthored`**: `True` when the chart ships its own schema.

To see them all:

```sh
kubectl get compositiondefinition golden-path -n demo-system -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
```

The status also says what the chart creates at its default values, in `status.contents`, and which images it runs, in `status.chartImages`. The portal shows both on the blueprint's page.

## See it in the portal

The blueprint appears in the portal under **Blueprints**. Select **Added by your team** to see the blueprints your team published. Its card opens the order form, built from the chart's schema.

To publish a blueprint from the portal instead of with `kubectl`, follow the [Quickstart](../../01-get-started/quickstart.md).

## Remove a blueprint

Deleting a CompositionDefinition removes the kind, its controller and the compositions on its current chart version, with everything their charts installed. Three things stay: objects that the chart marks `helm.sh/resource-policy: keep`, usually the volume claims that a StatefulSet made from its `volumeClaimTemplates`, and the releases of compositions whose [deletion policy](../02-compositions/advanced/management-and-deletion-policies.md) is `orphan`.

:::danger[This deletes what people ordered]
Deleting a CompositionDefinition also deletes the compositions on its current chart version, in all namespaces, and uninstalls their releases. **Their data goes too:** a volume claim that belongs to a release is deleted with it, and depending on the StorageClass, its volume as well. This can't be undone.

Compositions on an older chart version keep running, but nothing looks after them any more, and the definition stays in deletion. Move or delete them first.

List what exists, and back up what you need:

```sh
kubectl get goldenpaths -A
```
:::

```sh
kubectl delete compositiondefinition golden-path -n demo-system
```

After that, a small Lease named `<version>.<plural>.composition.krateo.io` stays in Krateo's namespace, for example `v1-2-0.goldenpaths.composition.krateo.io`. It has no effect.

The one exception is another CompositionDefinition of the same kind: the kind and its compositions then stay, with that blueprint. To stop changes without deleting anything, pause the blueprint's compositions instead: see [Pause and resume](../02-compositions/pause-and-resume.md).

## Next steps

- [Use a private registry](./use-a-private-registry.md)
- [Blueprint versions and upgrades](./blueprint-versions-and-upgrades.md)
- [Create, modify and delete a composition](../02-compositions/create-modify-and-delete-a-composition.md)
