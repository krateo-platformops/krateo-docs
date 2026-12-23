---
title: Upgrade Krateo
description: Move a running Krateo to a newer installer version with helm upgrade, check the result, and roll back if you need to.
sidebar_position: 5
type: how-to
---

Each installer version pins a version of every Krateo component. Upgrading Krateo means upgrading the installer chart: the installer then moves each component whose pinned version changed.

This page upgrades from one installer version to a later one. To move from Krateo 3, see [Migrate from Krateo 3](../../09-migrate/index.md).

## What an upgrade does

1. `helm upgrade` installs the new installer chart.
2. The chart updates the `Installer` resource: the component versions, and the settings from your values file that an upgrade carries (see [Which settings an upgrade changes](./installer-settings.md#which-settings-an-upgrade-changes)). Feature flags that you changed on the running platform stay as they are.
3. The installer then upgrades each component whose version changed, in dependency order. A component waits until those it depends on are `Ready` again.

`helm upgrade` returns after step 2. The components move during the next minutes.

The `Installer` resource's API version follows the installer version: installer 0.3.975 serves it as `composition.krateo.io/v0-3-975`. Address it as `installer`, as the commands on these pages do, and `kubectl` finds whichever version is current.

## Before you upgrade

1. **Check that the platform is healthy now.** An upgrade on top of a failing component is hard to read afterwards.

   ```sh
   kubectl get installer installer -n krateo-system -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}{"\n"}'
   kubectl get compositiondefinitions -n krateo-system
   ```

   The first command should print `True`, and every line of the second should say `True` under `READY`.

2. **Check the Kubernetes version.** Krateo needs Kubernetes 1.36 or later.

3. **Get your values file.** Upgrade with the same file you installed with, kept up to date. If you don't have it, start from the values of your last install or upgrade:

   ```sh
   helm get values installer -n krateo-system -o yaml > krateo-values.yaml
   ```

   It must keep `bootstrap.coreProvider.enabled: true`.

4. **Remove old version overrides.** A `components` entry in your values file holds that component at your version through every upgrade. Delete the entries you no longer need, or the upgrade leaves those components behind.

5. **List your feature flags.** If your values file sets `features`, list each of those flags under `valuesOwnedFeatures`, or the upgrade refuses to start. See [Choose what to install](./choose-what-to-install.md#turn-a-feature-on-at-install-time).

## Upgrade

Choose the version. This takes the latest one:

```sh
VERSION=$(helm show chart oci://ghcr.io/krateo-platformops/charts/installer | grep '^version:' | cut -d' ' -f2)
echo $VERSION
```

For a specific version, set it yourself instead, such as `VERSION=0.3.975`.

Then upgrade, with your values file:

```sh
helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
  --version "$VERSION" \
  --namespace krateo-system \
  -f krateo-values.yaml
```

Don't use `--reuse-values`. It replays the values of the previous release, which may not match your file.

## Check the result

The `Installer` resource now has the new version, in its `VERSION` column:

```sh
kubectl get installer installer -n krateo-system
```

Wait for the installer and the components to be `Ready`:

```sh
kubectl wait installers --all -n krateo-system --for=condition=Ready --timeout=15m
kubectl wait compositiondefinitions --all -n krateo-system --for=condition=Ready --timeout=20m
```

The chart column of the components' Helm releases shows the versions they now run:

```sh
helm list -n krateo-system
```

If a component you expect is missing, check the [withheld components](./how-the-installer-works.md#withheld-components).

## Roll back

**Don't use `helm rollback`.** It restores the installer's Helm release, but it doesn't update the `Installer` resource, so the components stay on the new versions while Helm reports the old one.

To go back, upgrade to the previous version instead, with the same values file:

```sh
VERSION=0.3.971
helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
  --version "$VERSION" \
  --namespace krateo-system \
  -f krateo-values.yaml
```

Replace `0.3.971` with the version you upgraded from. This works like any upgrade: the installer moves each component back to the version that installer version pins.

To roll back **a single component**, keep the new installer version and hold that component at its previous version, with a `components` entry in your values file:

```yaml
components:
  - name: portal
    version: 1.8.312
```

Apply it with `helm upgrade` at the version you run, as in [Change a value](./change-a-value.md#in-your-values-file). Remove the entry when a fixed version is out, or it holds the component back at every later upgrade.

Two limits apply to both kinds of rollback:

- **The older chart must still be published.** The installer pulls it again.
- **Go back one version at a time.** A newer component may have added fields to its resources that an older version doesn't know. After each step, check the component's conditions, as in [Change a value](./change-a-value.md#check-the-result).
