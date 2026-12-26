---
title: Move to the installer chart
description: Install Krateo 4 on a new cluster, and carry over your settings, sign-in and accounts from Krateo 3.
sidebar_position: 3
type: how-to
---

Krateo 3 was installed with `krateoctl` and a file `krateo.yaml`. Krateo 4 is one Helm chart, the installer, with one values file. This page sets up the new cluster and carries over what the platform itself needs.

## 1. Create the new cluster

It needs Kubernetes 1.36 or later. [What Krateo needs from your infrastructure](../01-get-started/what-krateo-needs-from-your-infrastructure.md) lists the rest. Leave the old cluster as it is.

## 2. Translate your configuration

There's no automatic conversion. Start with an empty values file and take over only what you still need:

| In Krateo 3 | In Krateo 4 |
|---|---|
| `--type nodeport` or `loadbalancer` | `exposure.type: NodePort` or `LoadBalancer` |
| `--type ingress` | `exposure.type: Gateway`, with the Gateway API. Also set `exposure.gatewayRef.name` and `exposure.baseDomain` or `exposure.hosts`. Without them no addresses are created, and you see no error. See [Install for production](../01-get-started/install-for-production.md) |
| Values of a component in `krateo-overrides.yaml` | `componentValues.<component>`. Many keys have changed, so compare them with the component's page in the [catalog](/components) |
| Profiles that switch parts on or off | `features`. Also list every feature that you change in `valuesOwnedFeatures`. See [Choose what to install](../08-administration/choose-what-to-install.md) |
| The Secrets `jwt-sign-key`, `krateo-db`, `krateo-db-user`, and all whose names end in `-clientconfig` | Don't copy them. The new platform creates its own keys, certificates and database |
| The FinOps components with `ExporterScraperConfig`, `FocusConfig` and other kinds | These kinds no longer exist. See [Cost management](../07-cost/index.md) |

The history of events and the cost data of the old platform don't move. Export what you have to keep.

## 3. Install

Follow [Install for production](../01-get-started/install-for-production.md), and sign in as `admin` once.

## 4. Carry over sign-in

The kinds for accounts, LDAP, OAuth and OIDC still exist with the same names. If you connected your company's identity provider, set it up again with [Sign in with your identity provider](../05-security/sign-in-with-your-identity-provider.md), because the address of the portal has changed: the provider has to know the new one.

Accounts that you created in Krateo itself can move. Don't carry over the account of anybody who will sign in with your identity provider.

Set `OLD` and `NEW` to the contexts of the two clusters, and create `clean.jq` as shown in [Compositions and CompositionDefinitions](./compositions-and-compositiondefinitions.md#before-you-start). Then export the accounts, without `admin`, which the new platform already has, and without the demo account `cyberjoker`:

```sh
kubectl --context $OLD get users.basic.authn.krateo.io -n krateo-system -o json |
  jq '.items |= map(select(.metadata.name | IN("admin", "cyberjoker") | not))' | jq -f clean.jq > users.json
```

The accounts bring their groups along, and a group can have other rights on the new platform than on the old one. List who is in which group:

```sh
jq -r '.items[] | "\(.metadata.name): \(.spec.groups // [] | join(", "))"' users.json
```

Edit `users.json`: take out the accounts that you no longer need, and the groups that somebody shouldn't have on the new platform. Look first at everybody who is in an administrators' group. Groups that start with `system:` are refused at sign-in.

Each account refers to a Secret with its password in `krateo-system`. Copy these, too:

```sh
for SECRET in $(jq -r '.items[].spec.passwordRef.name' users.json | sort -u); do
  kubectl --context $OLD get secret $SECRET -n krateo-system -o json |
    jq '{apiVersion, kind, type, data, metadata: {name: .metadata.name, namespace: .metadata.namespace}}' |
    kubectl --context $NEW create -f -
done
```

If a Secret with the same name already exists on the new cluster, `create` stops with `already exists` and changes nothing. Don't go on then: the account would use the other Secret's password. First give your Secret a new name, also in `users.json`.

When all Secrets are copied, create the accounts:

```sh
kubectl --context $NEW apply -f users.json
```

The passwords stay the same as on the old platform. Choose new ones when the move is done. If you need a second factor, use your company's identity provider for sign-in.

What the groups may do doesn't come along. Apply your own Roles and RoleBindings on the new cluster, and check them: [People, groups and roles](../05-security/identity-single-sign-on-and-roles.md) explains what the portal needs.

## Check the result

After about a minute, look at the accounts. `NAMEAVAILABLE` must be `True` for each of them:

```sh
kubectl --context $NEW get users.basic.authn.krateo.io -n krateo-system
```

If it says `False`, that account can't sign in. Leave it out of the export.

Then sign in to the new portal with one of the accounts. It shows no services yet.

## Next step

- [Compositions and CompositionDefinitions](./compositions-and-compositiondefinitions.md)
