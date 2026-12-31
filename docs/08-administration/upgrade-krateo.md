---
title: Upgrade Krateo
description: Move a running platform to a newer installer version, check that it arrived, and go back if you have to.
sidebar_position: 9
type: how-to
---

This page upgrades one installer release to the next. To move from Krateo 3, see [Migrate from Krateo 3](../09-migrate/index.md).

During an upgrade, the services that your teams ordered keep running. The portal and sign-in restart when their version changes, so tell your users that they may be unavailable for some minutes.

## Before you upgrade

1. Find out which version you run:

   ```sh
   helm list -n krateo-system
   ```

   The column `CHART` shows it, for example `installer-0.3.1095`.

2. Read what changes. The [releases of the installer](https://github.com/krateo-platformops/installer/releases) list it, and each component has its own notes in the [component catalog](/components). From 0.3.1003 on, each release starts with what you need to do (**For whoever updates**) and whether you can go back (**Way back**). Read these for every version between yours and the new one.

3. Have your values file ready. It must be the one your platform runs with, including `bootstrap.coreProvider.enabled: true` from the installation. To see what was applied last, run `helm get values installer -n krateo-system`.

4. Check that the platform is healthy now. Repair what isn't `True` before you upgrade, or you won't know later what caused it:

   ```sh
   kubectl get compositions -n krateo-system \
     -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,REASON:.status.conditions[?(@.type=="Ready")].reason'
   ```

   `Unknown` with the reason `ZeroEvidence` is fine. It means that the component contains nothing to check.

5. If you can, upgrade a test platform first.

## Upgrade

```sh
helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
  --version <new version> --namespace krateo-system --timeout 30m \
  -f krateo-values.yaml
```

Always pass your values file, and don't use `--reuse-values`: it would bring back older settings.

Helm returns after a few minutes. The components move to their new versions after that, one after another.

:::warning[If Helm reports a failure, run the upgrade again]
Near the end, Helm waits until the platform has taken over the new version. Without `--timeout 30m`, it gives up after 5 minutes, which can be too short. You then see `UPGRADE FAILED: post-upgrade hooks failed`.

What happens next depends on the version you're upgrading to:

- **0.3.1072 or later:** the upgrade goes on in the cluster. Wait until this command prints nothing and [the platform is ready](#check-the-result):

  ```sh
  kubectl get installers.composition.krateo.io installer -n krateo-system \
    -o jsonpath='{.metadata.annotations.krateo\.io/update-unfinished}'
  ```

  Then run the same upgrade again, so that Helm records it as successful. If the text is still there after 20 minutes, the upgrade has stopped. The text says what to do.
- **Before 0.3.1072:** the upgrade stops halfway. Run the same command again until Helm reports success. Until then components can still have their old versions, even if everything is ready.
:::

### Wait between two upgrades

If you upgrade to **0.3.1098 or later**, you don't have to wait: start the next upgrade as soon as the platform is ready.

If you upgrade to a **version before 0.3.1098**, wait first. After an upgrade, Krateo keeps the previous version for up to ten minutes, also when all components are already ready. Wait until this command shows only the version you've just installed:

```sh
kubectl get crd installers.composition.krateo.io \
  -o jsonpath='{.spec.versions[?(@.served==true)].name}{"\n"}'
```

If you start too early, the upgrade to such a version fails after about 20 minutes with `post-upgrade hooks failed`. The command above then goes on showing two versions, and running the same upgrade again doesn't help. Your platform keeps working. There are two ways out:

- **Upgrade to 0.3.1098 or later.** This frees the platform by itself. It takes about ten minutes longer than usual.
- **Stay below 0.3.1098:**
  1. Run the upgrade with the newer of the two versions that the command shows. `v0-3-1081` means 0.3.1081.
  2. Wait until the command shows only that version.
  3. Run the upgrade with the version you want.

### Stop at 0.3.1053 on the way

If you run a version before 0.3.1053, upgrade to 0.3.1053 first. [Check the result](#check-the-result), wait until everything is ready, and then go on. Later releases expect components that are already updated and running.

On a platform that your teams rely on, go through the releases one by one, [wait between them where it's needed](#wait-between-two-upgrades), and try each on a test platform before.

### Upgrade the sign-in in two steps with 0.3.1095

From 0.3.1095 on, a `User`, `LDAPConfig`, `OAuthConfig` or `OIDCConfig` may refer only to a Secret in the namespace of `authn`, usually `krateo-system`, and the reference must name that namespace. Otherwise Krateo refuses the sign-in. Check yours before you upgrade.

The resources for sign-in have to be updated before `authn` itself:

1. Find out which version of `authn` you run:

   ```sh
   kubectl get compositiondefinition authn -n krateo-system -o jsonpath='{.spec.chart.version}{"\n"}'
   ```

2. Keep `authn` at this version for now. Add it to `krateo-values.yaml`, for example:

   ```yaml
   components:
     - name: authn
       version: 0.100.0
   ```

3. Upgrade to 0.3.1095, and wait until `authn-crd` shows its new version and `True`:

   ```sh
   kubectl get compositiondefinition authn-crd -n krateo-system \
     -o custom-columns='VERSION:.spec.chart.version,READY:.status.conditions[?(@.type=="Ready")].status'
   ```

4. Take the entry out of the file again, and run the same upgrade once more. `authn` then moves to its new version.

### Values that have a new name

The upgrade refuses the old names before it changes anything. The message names the key, but not its replacement:

| Since | Component | Old | New |
|---|---|---|---|
| 0.3.1034 | `identity-lifecycle` | `accessRequest.smtp.tenantId` | `accessRequest.smtp.token.url` and `accessRequest.smtp.token.scope` |
| 0.3.1039 | `krateo-certificate-probe` | `networkPolicy.apiServerCidrs` | `networkPolicy.apiServerCIDRs` |
| 0.3.1039 | `krateo-certificate-probe` | `networkPolicy.apiServerPort` | `networkPolicy.apiServerPorts`, a list |

Change only these components. Others still use the old spelling.

## Check the result

1. The status of the `installer` release is `deployed`:

   ```sh
   helm list -n krateo-system --filter '^installer$'
   ```

   If it's `failed`, run the upgrade again. In our test, everything was ready after a failed upgrade, but the components still had their old versions.

2. The `Installer` resource is served in the new version:

   ```sh
   kubectl get crd installers.composition.krateo.io -o jsonpath='{.spec.versions[?(@.served==true)].name}{"\n"}'
   ```

   For up to ten minutes, the command shows the previous version, too.

3. No component is withheld, and all are ready. The summary must say `withheld=0`:

   ```sh
   kubectl get configmap krateo-withheld-report -n krateo-system -o jsonpath='{.data.summary}{"\n"}'
   kubectl get compositions -n krateo-system \
     -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,REASON:.status.conditions[?(@.type=="Ready")].reason'
   ```

4. Sign in to the portal and open a page that your teams use.

## Go back to the previous version

Run the same upgrade with the older version number:

```sh
helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
  --version <previous version> --namespace krateo-system --timeout 30m \
  -f krateo-values.yaml
```

First read the paragraph **Way back** in the [releases of the installer](https://github.com/krateo-platformops/installer/releases), for every version that you go back over. Some need a step before, such as taking a value out of your file.

**Don't use `helm rollback`.** It reports success, but it doesn't change the `Installer` resource, so the platform stays on the new version.

### Go back past a release that added a component

These releases added a component: 0.3.1014, 0.3.1025, 0.3.1034 and 0.3.1054.

{/* installer sends one line for every later release that adds a component. Valid from 0.3.1013 on, not before. */}

**If you switched the new component on, switch it off before you go back.** The installer doesn't stop you if you forget. It then uninstalls the component without asking.

1. Save what you need from the component.
2. Switch its feature off in `krateo-values.yaml`, and run the upgrade with the version that you have now.
3. Wait until the component's resources are gone.
4. Go back to the older version.

**0.3.1014 needs a stop on the way.** From this release or a later one, go back to 0.3.1013 first, and wait until everything is ready. Then go on to the older version. If you skip 0.3.1013, the installer refuses and names the component, also if you never switched it on.

Don't restart pods or nodes while the platform goes back.

### Limits

Going back has limits:

- **Not every version can go back to every older one.** If a newer release changed how a component stores its resources, an older version may not be able to read or delete them. The component's upgrade notes say so.
- **The Keycloak provider doesn't go back.** This concerns you if you use Krateo's Keycloak integration. An older installer release is still accepted, but the provider keeps its version. Until the next upgrade, `keycloak-config-kog` and therefore the `Installer` itself aren't reported as ready. Sign-in goes on working. When a step on this page says to wait until everything is ready, leave these two out. The steps you can't take back are 0.28.1, which arrives with installer 0.3.1030, and 0.32.1 with 0.3.1046.
- **Go back soon, and one release at a time.** The further apart the versions are, the more has changed.
- **Data isn't turned back.** What components wrote since the upgrade stays as it is.

