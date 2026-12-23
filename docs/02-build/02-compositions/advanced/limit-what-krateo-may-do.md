---
title: Limit what Krateo may do
description: Keep a composition's release when the composition is deleted, freeze it, or only watch it, with the management and deletion policies. Keep an object for the release's pre-delete hooks.
sidebar_position: 1
type: how-to
---

By default Krateo may do everything to a composition's Helm release: install it, upgrade it, set back what drifts and uninstall it. Three annotations narrow that down:

| Annotation | Goes on | What it does |
|---|---|---|
| `krateo.io/deletion-policy` | The composition | Keeps the release when the composition is deleted |
| `krateo.io/management-policy` | The composition | Chooses which of install, upgrade and uninstall Krateo may do |
| `krateo.io/teardown` | An object the chart creates | Lets that object outlive the rest of the release until the uninstall |

## Keep the release when you delete the composition

Set the deletion policy to `orphan`:

```sh
kubectl -n demo-system annotate goldenpath my-game krateo.io/deletion-policy=orphan
```

When you delete `my-game` now, Krateo removes the composition but doesn't uninstall its release. The release, and everything it created, keeps running, and nothing reconciles it any more.

Use it when you need to delete a composition and create it again, for example to restore it from a backup, without touching what runs. A composition created later with the same kind, name and namespace adopts the release instead of installing a second one. See [Choose the release name](./choose-the-release-name.md).

The policy takes two values:

| Value | On delete |
|---|---|
| `delete`, or no annotation | Krateo uninstalls the release. |
| `orphan` | Krateo keeps the release. |

Any other value also keeps the release, because a typo must never delete something. Krateo reports it as `Synced=False` with the reason `DeletionPolicyInvalid`, on every check, until you fix it.

## Choose what Krateo may do

The management policy is a comma-separated set of verbs:

| Verb | Lets Krateo |
|---|---|
| `observe` | Read the release and report its health. Always included. |
| `create` | Install the release. |
| `update` | Upgrade the release: apply a new `spec`, a new chart version, or set back what drifted. |
| `delete` | Uninstall the release when the composition is deleted. |

No annotation means all four. Four presets have names: `default` (all four), `observe-create-update`, `observe-delete` and `observe`.

For example, to freeze a composition as it is installed, and keep its release if it's deleted:

```sh
kubectl -n demo-system annotate goldenpath my-game krateo.io/management-policy=observe,create
```

What happens without each verb:

- **Without `create`:** a composition whose release isn't installed stays uninstalled. `Ready` reads `False`, with the reason `CreateWithheldByPolicy`.
- **Without `update`:** the installed release is frozen. A change to the `spec`, a new chart version, or drift is reported and not applied. `Ready` stays `True`, with the reason `UpdateWithheldByPolicy`, and the message names what differs. Krateo also doesn't roll back a release that is stuck in a Helm operation: `Ready` then reads `False`, with the reason `RecoveryWithheldByPolicy`.
- **Without `delete`:** deleting the composition keeps the release, as with `krateo.io/deletion-policy: orphan`.

`krateo.io/deletion-policy: orphan` always wins. Krateo uninstalls only when the set has `delete` and the deletion policy isn't `orphan`.

A value that doesn't parse, such as an unknown verb or a stray comma, makes Krateo act on nothing, as with `observe`. It reports `Synced=False` with the reason `ManagementPolicyInvalid`, and the message names the bad part.

To give Krateo back full control, remove the annotation:

```sh
kubectl -n demo-system annotate goldenpath my-game krateo.io/management-policy-
```

The edit takes effect at once. With `update` allowed again, the next check applies whatever differs.

## Keep an object for the pre-delete hooks

When a composition is deleted, Krateo first deletes the objects of its release that carry finalizers, then runs `helm uninstall`. A chart with a `pre-delete` hook may need one of those objects while the hook runs, for example a Secret that the hook's Job reads.

Mark that object in the chart with `krateo.io/teardown: with-release`:

```yaml title="templates/externalsecret.yaml"
metadata:
  name: {{ .Values.global.compositionName }}-db
  annotations:
    krateo.io/teardown: with-release
```

Krateo leaves it alone, and Helm deletes it with the rest of the release, after the pre-delete hooks. `with-release` is the only value. Any other value is ignored.
