---
title: Change a value
description: Change a setting of one Krateo component, such as its replicas or resources, through the Installer resource, so that it stays changed.
sidebar_position: 3
type: how-to
---

Each Krateo component is a Helm chart, and you can set its values, as with any chart. The difference is where you set them: always through the installer, under `componentValues`, never on the component itself.

## Why not change the component directly

The installer writes every component's composition from the `Installer` resource, and it does that again every minute or so (see [How the installer works](./how-the-installer-works.md)). If you edit a component's composition, or upgrade its Helm release by hand, your change works for a minute, and then the installer puts the old value back.

`componentValues` is the part of the `Installer` resource that holds your values for each component, keyed by component name. The installer merges them into the component's composition at every pass, so they stay.

## Find the component and its values

The component names are the names of the CompositionDefinitions in `krateo-system`:

```sh
kubectl get compositiondefinitions -n krateo-system
```

`componentValues` is typed against each component's chart, so `kubectl explain` lists the values that a component accepts:

```sh
kubectl explain installer.spec.componentValues.frontend
```

## Change a value

There are two ways. Both end in the same place, the `Installer` resource.

### In your values file

This is the way to use when you keep the installer's values file in version control, as [Install for production](../../01-get-started/install-for-production.md) recommends. The change is recorded, and every later upgrade applies it again.

Add the value under `componentValues` in your values file. This example runs two replicas of the portal (`frontend`):

```yaml
componentValues:
  frontend:
    replicaCount: 2
```

Then apply the file with `helm upgrade`, at the version you already run. The first command reads that version from the cluster:

```sh
VERSION=$(kubectl get compositiondefinition installer -n krateo-system -o jsonpath='{.spec.chart.version}')
helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
  --version "$VERSION" \
  --namespace krateo-system \
  -f krateo-values.yaml
```

The upgrade merges the file's `componentValues` into the live `Installer` resource.

:::tip[Lost your values file?]
`helm get values installer -n krateo-system -o yaml` prints the values of your last install or upgrade. Save them as your file, and keep it from now on.
:::

### On the live Installer resource

This is quicker, and needs no Helm: patch the `Installer` resource with a merge patch. Try it with `--dry-run=server` first. Kubernetes then checks the change and prints the result without saving it:

```sh
kubectl patch installer installer -n krateo-system --type merge \
  -p '{"spec":{"componentValues":{"frontend":{"replicaCount":2}}}}' \
  --dry-run=server -o jsonpath='{.spec.componentValues.frontend}{"\n"}'
```

If the result is what you want, run it again without the last line:

```sh
kubectl patch installer installer -n krateo-system --type merge \
  -p '{"spec":{"componentValues":{"frontend":{"replicaCount":2}}}}'
```

A value that the component doesn't accept, such as a misspelled key, makes `kubectl` print `Warning: unknown field`, and Kubernetes drops it. Read the warnings before you go on.

Add the same value to your values file too, if you keep one. A later upgrade doesn't remove a value that's only on the `Installer` resource. But if your file sets the same key to something else, the file's value wins.

## How values merge

- **Objects merge key by key.** Setting `frontend.replicaCount` keeps every other value under `frontend`, such as its `config`.
- **Lists replace each other.** A list you set replaces the whole list, not single items. Give the complete list.
- **The installer computes a few values itself, and its values win.** For example, it sets the Service type of the components that browsers reach from `exposure`. Change `exposure`, not the component's `service.type`.

## Remove a value

Deleting a value from your values file doesn't remove it from the cluster. Upgrades merge the file into the `Installer` resource, and a merge only adds and changes keys.

To remove a value, set it to `null` with a merge patch. This puts `frontend` back on its chart's default number of replicas:

```sh
kubectl patch installer installer -n krateo-system --type merge \
  -p '{"spec":{"componentValues":{"frontend":{"replicaCount":null}}}}'
```

Then delete it from your values file too.

## Check the result

The change reaches the component at the installer's next pass, usually within a minute or two. The component's Helm release shows the values it now runs with:

```sh
helm get values frontend -n krateo-system
```

Then check the component's composition. Its kind is named after the component, here `Frontend`, and its conditions say whether the chart accepted the values and whether the component is `Ready`:

```sh
kubectl get frontends frontend -n krateo-system -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
```

A healthy component prints `ChartRenderable=True`, `Ready=True` and `Synced=True`. If `ChartRenderable` is `False`, the chart refused the values, and the condition's message says why. Fix or remove the value, as above.
