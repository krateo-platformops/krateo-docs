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

### Check these before 0.3.1100 and later

**0.3.1100** restarts core-provider, snowplow and every composition controller once. Services that your teams ordered keep running.

- `krateo-observability` 0.1.130 and `otel-collector-daemonset` 0.1.60, or later, must already run. The installer brings both, unless you hold them at an older version under `components` in your values file.
- If you set `SECRET_REFERENCES_NAMESPACE` or `SECRET_REFERENCES_SERVER` yourself under `env`, `cdc.env` or `chartInspector.env` of core-provider, take them out, and use `secretReferences` instead. Otherwise the upgrade of core-provider fails.
- Within an hour after the upgrade, look for blueprints and `KubernetesTarget` resources that use a Secret of another namespace. Nothing is refused, but [each Secret belongs in the namespace of its blueprint](../02-self-service/01-blueprints/use-a-private-registry.md#where-to-keep-the-secret), and a target's in the namespace of the target:

  ```sh
  kubectl get events -A --field-selector reason=SecretReferenceWouldBeRefused
  ```

  Krateo writes the event once after each start of core-provider, and Kubernetes keeps it for an hour. Later, an empty answer doesn't mean that there are none.

- Stopping a pod of core-provider or of a composition controller can take up to 30 seconds longer than before.
- If you go back to 0.3.1099, never uninstall or switch off `core-provider-crds` there: its resource types don't stay in the cluster, and every `CompositionDefinition` would be deleted with them. Take `core-provider` and `core-provider-crds` back together.

**0.3.1101** has three requirements:

- `authn` checks its values more strictly. It refuses malformed names, hosts, Secret keys and image references under `componentValues.authn`.
- If you use `access-review`, its telemetry endpoint must be reachable. Otherwise set `otel.auditLogs` to `off` for it.
- On a running platform, the resource types of `authn`, `frontend` and `access-review` have to be updated before the components themselves and the portal's pages. The next section shows how.

### Upgrade the portal and the sign-in in two steps with 0.3.1101

Do this if you go from a version before 0.3.1101 to 0.3.1101 or later:

1. List the components to hold, with the versions that you run now:

   ```sh
   kubectl get compositiondefinitions -n krateo-system \
     -o jsonpath='{range .items[*]}{"  - name: "}{.metadata.name}{"\n    version: "}{.spec.chart.version}{"\n"}{end}' \
     | grep -A1 -E 'name: (authn|frontend|access-review|portal|portal-agents|public-pages|.*-page)$' | grep -v '^--'
   ```

2. Add the output to `krateo-values.yaml`, under `components:`. If the file already has this list, keep its entries, and don't list a component twice:

   ```yaml
   components:
     - name: authn
       version: 0.114.0
     - name: frontend
       version: 1.8.249
     # and the others from the output
   ```

3. [Upgrade](#upgrade) to the new version, and wait until the resource types show their new versions and `True`. `access-review-crd` is there only if you use it:

   ```sh
   kubectl get compositiondefinitions authn-crd frontend-crd access-review-crd -n krateo-system --ignore-not-found \
     -o custom-columns='NAME:.metadata.name,VERSION:.spec.chart.version,READY:.status.conditions[?(@.type=="Ready")].status'
   ```

4. Take the entries out of the file again, and run the same upgrade once more. The components and pages then move to their new versions.

### Check these before 0.3.1104 and later

If you come from 0.3.1103 or older, go through this list before you upgrade. Most entries concern you only if you use the feature or set the value yourself. The [release notes](https://github.com/krateo-platformops/installer/releases) have the details.

| Since | If you | Do this |
|---|---|---|
| 0.3.1106 | have a script that reads the kubeconfig from the answer to a sign-in | Use the access token, or set `componentValues.authn.signIn.returnKubeconfig: true` |
| 0.3.1106 | use the assistants | Their conversations are now deleted 90 days after the last message. To keep them, set `componentValues.kagent.postgres.retention.sessionDays: 0` **before** you upgrade |
| 0.3.1106 | have assistants that reach Vertex AI without the agent gateway | Switch on `features.agentGateway`, or use a Gemini API key |
| 0.3.1106 | have blueprints in a registry with a private address, another port than 443, or no TLS | List it in `componentValues.blueprint-render-service`, under `config.privateChartHosts` and `networkPolicy.extraChartDestinations`. Without this, their previews stop working |
| 0.3.1106 | set `componentValues.snowplow.env.TARGET_TOKENS` | Remove it. Snowplow refuses it |
| 0.3.1107 | have `Alert` resources for the platform outside `krateo-system` | Name their namespaces in `componentValues.alert-provider.config.platformNamespaces` |
| 0.3.1107 | set `componentValues.authn.env.AUTHN_PEOPLE_INCLUDE_ACCOUNT` | Use `componentValues.authn.people.includeAccount` |
| 0.3.1108 | have portal pages of your own | A `navigate` action needs `path` or `pathValueKey`, not `resourceRefId`. A `DatePicker` sends a plain date, such as `2027-01-15` |
| 0.3.1113 | use `features.showback` | Back up its database first. Read the release notes: amounts can change |
| 0.3.1117 | have `Repo` or `LocalResource` resources of git-provider | Their Secrets and ConfigMaps have to be in the namespace of the resource. [Count the ones to change](https://github.com/krateo-platformops/git-provider/blob/0.19.0/docs/credentials.md#upgrading) |
| 0.3.1118 | use `features.keycloak` | Keycloak restarts once, and nobody can sign in through it meanwhile. Remove passwords that are written directly into a `KeycloakUser` |
| 0.3.1118 | restored the sign-in database before, and created a `ScheduledBackup` for it by hand | Krateo now has its own for a restored database. Delete yours once the new one has a finished backup, as in step 5 of [Undo a mistake](../06-operations/backup-and-disaster-recovery.md#case-1-undo-a-mistake) |
| 0.3.1119 | have Kyverno policies of your own for other kinds than Pods, Services and workloads | Check whether Kyverno needs a role to read these kinds, and apply it first |
| 0.3.1122 | fixed an older version of `krateo-observability` under `components` | Take it out. This version needs 0.1.130 or later |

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

Then [check the result](#check-the-result) in the same way as after an upgrade, and go on to the next older version only when everything is ready.

In our test, we went back from 0.3.1103 to 0.3.1100, one release after the other, without settings that only the newer versions know. All components returned to their older versions, and an ordered service kept running without a restart. The portal and the sign-in didn't answer for a few seconds.

**Don't use `helm rollback`.** It reports success, but it doesn't change the `Installer` resource, so the platform stays on the new version.

### Stop at 0.3.1113 and 0.3.1103 on the way back

Two versions are fixed stops. Without them, Helm refuses the step and changes nothing:

1. From 0.3.1116 or newer to a version older than 0.3.1113: go to 0.3.1113 first.
2. From 0.3.1104 or newer to a version older than 0.3.1103: go to 0.3.1103 first.

Wait at each stop until everything is ready, and then go on. We tested this way from 0.3.1122 to 0.3.1103.

For other versions, a script of the installer prints the stops. It needs Python with PyYAML:

```sh
git clone https://github.com/krateo-platformops/installer
python3 installer/hack/way-back.py path 0.3.1122 0.3.1100
```

**With `features.gateWriter`,** lift the gates before you go back to a version older than 0.3.1121. Otherwise they stay in force, also after the component is gone. The [release notes of 0.3.1122](https://github.com/krateo-platformops/installer/releases/tag/0.3.1122) have the steps.

### Go back past a release that added a component

These releases added a component: 0.3.1014, 0.3.1025, 0.3.1034, 0.3.1054, 0.3.1104, 0.3.1116 and 0.3.1121.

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
- **Data isn't turned back.** What components wrote since the upgrade stays as it is. Orders that were placed or changed in the meantime keep their new state, and incidents that were opened stay in the list. To get older data back, you need a [backup](../06-operations/backup-and-disaster-recovery.md).

