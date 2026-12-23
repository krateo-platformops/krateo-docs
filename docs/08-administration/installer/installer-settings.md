---
title: Installer settings
description: The settings of the installer chart that you are most likely to need, from how browsers reach the portal to registry credentials, and which of them an upgrade can change.
sidebar_position: 2
type: how-to
---

You set the installer's settings in its values file, the one you pass to `helm install` with `-f`. The installer copies them into the `Installer` resource, which is where they live afterwards (see [How the installer works](./how-the-installer-works.md)). This page describes the settings you're most likely to need. [Installer values](../../10-reference/installer-values.md) lists them all.

## Basic settings

### How browsers reach the portal: `exposure`

`exposure.type` is `LoadBalancer` (the default), `NodePort` or `Gateway`. The installer works out each service's address and writes it into the portal's configuration. [Install for production](../../01-get-started/install-for-production.md) shows each type.

### The portal's addresses: `componentValues.frontend.config`

Sometimes browsers reach the portal's services at addresses that the installer can't work out, for example through port-forwards or a proxy of your own. Then set the addresses yourself:

```yaml
componentValues:
  frontend:
    config:
      AUTHN_API_BASE_URL: http://krateo.localhost:31001
      SNOWPLOW_API_BASE_URL: http://krateo.localhost:31002
      EVENTS_API_BASE_URL: http://krateo.localhost:31003
      EVENTS_PUSH_API_BASE_URL: http://krateo.localhost:31003
```

These are sign-in (`AUTHN_API_BASE_URL`), the portal's backend (`SNOWPLOW_API_BASE_URL`) and the event stream (`EVENTS_API_BASE_URL` and `EVENTS_PUSH_API_BASE_URL`). An address you set wins over the one the installer would compute, except one that starts with `http://localhost` or `http://127.0.0.1`, which the installer ignores. The [Quickstart](../../01-get-started/quickstart.md) uses these values.

### Users and demo content: `componentValues.portal`

| Setting | Default | What it does |
|---|---|---|
| `enableAdminUser` | `true` | Creates the `admin` user, with cluster-admin rights. Its password is in the `admin-password` Secret. |
| `enableDemoSystemNamespace` | `true` | Creates the `demo-system` namespace, for trying Krateo out. |
| `enableCyberjokerUser` | `false` | Creates `cyberjoker`, a demo user with rights in `demo-system` only. |
| `platformName` | empty | A name for this installation, shown in the portal next to the namespace switcher. |

A production install that signs people in through an identity provider can turn off the `admin` user and the demo namespace:

```yaml
componentValues:
  portal:
    enableAdminUser: false
    enableDemoSystemNamespace: false
```

### What to install: `features`

Feature flags turn optional parts of Krateo on and off. See [Choose what to install](./choose-what-to-install.md).

### Private registries: `registryAuth`

Krateo pulls the charts of its components from inside the cluster. If they come from a registry that needs credentials, such as a mirror in your company, put the password or token in a Secret in `krateo-system`, and point `registryAuth` at it:

```yaml
registryAuth:
  enabled: true
  username: my-user
  passwordRef:
    name: registry-credentials
    key: token
```

To pull the charts from your mirror instead of `ghcr.io`, also set `ociRepo` to its address, such as `oci://registry.example.com/krateo/charts`. A few components name a registry of their own, and keep pulling from it. With charts in more than one registry that needs credentials, list one entry per registry under `registryAuth.registries` instead, each with its own `repo`, `username` and `passwordRef`. A registry with no entry then gets no credentials.

## Advanced settings

| Setting | What it does |
|---|---|
| `componentValues.<component>` | Any value of a component's chart: replicas, resources, node selectors and so on. See [Change a value](./change-a-value.md). |
| `components` | Overrides one component's pinned version. The list is matched by `name`, so an entry needs only `name` and `version`. Your version then stays, through every upgrade, until you remove the entry. Use it to take a fix early or hold a component back, and remove it afterwards. |
| `namespaces.krateo` | The namespace Krateo is installed in, `krateo-system` by default. It can't be changed after the install. |
| `bootstrap.coreProvider.enabled` | Installs core-provider, the engine that installs everything else. Keep it `true` in your values file: every `helm install` and `helm upgrade` needs it. |
| `bootstrap.waitForSynced` | When `true`, `helm install` and `helm upgrade` wait until the platform has applied the new values before they return. Give them a long `--timeout`, such as `40m`. |
| `core-provider.*` | Values for core-provider itself. They apply through `helm install` and `helm upgrade` only, not through `componentValues`. |
| `authn.jwt.keyGeneration` | Raising it by one rotates the key that signs portal sessions, which signs everyone out. To rotate without signing people out, raise `authn.jwt.overlapGenerations` to `1` first, and keep it there for at least 24 hours. |
| `externalDns` | The DNS provider, credentials and zones for the `externalDns` feature. |
| `vertexAI`, `localModel`, `hitlApproval` | The language model of Krateo's AI agents, and whether they ask a person before they change the cluster. They apply only when the agents are on. |

## Which settings an upgrade changes

The installer applies your values file in full on the first install. A later `helm upgrade` applies only some of it to the running platform:

| Changed by `helm upgrade` | Applied on the first install only |
|---|---|
| `componentValues`, `exposure`, `registryAuth`, `vertexAI`, `hitlApproval`, the component versions, and the `features` listed in `valuesOwnedFeatures` | `ociRepo`, `namespaces`, `authn`, `adminsGroups`, `externalDns`, `localModel`, and every other `features` flag |

To change a setting from the second column on a running platform, patch the `Installer` resource, as for a value in [Change a value](./change-a-value.md#on-the-live-installer-resource). `namespaces` can't change at all.

An upgrade also never removes a value. A key that you delete from your values file stays on the `Installer` resource until you set it to `null` there. See [Remove a value](./change-a-value.md#remove-a-value).
