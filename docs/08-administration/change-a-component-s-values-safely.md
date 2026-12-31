---
title: Change a component's values safely
description: Change a setting of one of Krateo's components so that it stays, check that it arrived, and take it back.
sidebar_position: 8
type: how-to
---

Every component of Krateo is installed from its own Helm chart and has its own settings, such as the number of copies or the memory it may use. You change them in one place: under `componentValues` in your values file.

Don't change a component directly. The installer compares it with its description again and again, and undoes changes made with `kubectl edit` or `kubectl scale`.

This guide runs a second copy of the portal's web interface as an example.

## Find the setting

`componentValues` has one entry for each component, and under it the settings of that component's chart. `kubectl explain` shows them:

```sh
kubectl explain installers.spec.componentValues.frontend
```

The [component's page](/components) describes what each one does.

## Change it

1. Add the setting to your values file:

   ```yaml
   componentValues:
     frontend:
       replicaCount: 2
   ```

2. Apply the file with the version you already run:

   ```sh
   VERSION=$(helm list -n krateo-system -f '^installer$' -o json | sed -E 's/.*"chart":"installer-([^"]+)".*/\1/')
   helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
     --version $VERSION --namespace krateo-system --timeout 30m \
     -f krateo-values.yaml
   ```

A misspelled setting stops the upgrade with an error, and nothing changes.

## Check the result

The change passes through three places. Check them in this order, and you know where it stopped if it doesn't arrive:

1. The `Installer` resource has the value:

   ```sh
   kubectl get installers installer -n krateo-system -o jsonpath='{.spec.componentValues.frontend.replicaCount}'
   ```

2. The component's own resource has it, and is `Ready`. This can take a few minutes:

   ```sh
   kubectl get frontends frontend -n krateo-system -o jsonpath='{.spec.replicaCount}'
   ```

3. The running component has it:

   ```sh
   kubectl get deployment frontend -n krateo-system
   ```

If the first one has the value and the second one doesn't after several minutes, the installer may decide this setting itself. For example, it computes the addresses of the portal's services from `exposure`. The [report of the installer](./the-installer-resource.md#withheld-components) lists such settings under `ignored-overrides.yaml`.

## Take a change back

Deleting a line from your values file isn't enough. An upgrade adds and changes values, but it never removes one, because it can't know whether somebody else needs it.

- **To go back to a certain value**, write that value into the file and apply it.
- **To remove the setting**, delete it from the file, and remove it from the `Installer` resource too. `null` deletes a field:

  ```sh
  V=$(kubectl get compositiondefinition installer -n krateo-system \
    -o jsonpath='{.status.apiVersion}' | cut -d/ -f2)
  kubectl patch installers.$V.composition.krateo.io installer -n krateo-system --type merge \
    -p '{"spec":{"componentValues":{"frontend":{"replicaCount":null}}}}'
  ```

  The component then uses its chart's default again.

## Change something quickly

In an emergency you can patch the `Installer` resource without Helm. It takes effect in the same way, and it survives upgrades:

```sh
V=$(kubectl get compositiondefinition installer -n krateo-system \
  -o jsonpath='{.status.apiVersion}' | cut -d/ -f2)
kubectl patch installers.$V.composition.krateo.io installer -n krateo-system --type merge \
  -p '{"spec":{"componentValues":{"frontend":{"replicaCount":2}}}}'
```

The first command finds the version that the installer runs, and the second one names it. Always name it when you write to the `Installer` resource, also in your own scripts. For some minutes after an upgrade, `kubectl` may otherwise use the previous version, and the resource goes back to it.

Add the same setting to your values file afterwards. If the file has another value for it, the next upgrade brings that one back.
