---
title: Management and deletion policies
description: Keep a composition's release when the composition is deleted, freeze it, or only watch it, with the management and deletion policies.
sidebar_position: 1
type: how-to
---

By default, Krateo may do everything to the Helm release of a composition: install it, upgrade it, set back what drifts and uninstall it. Two annotations on the composition narrow that down.

The examples use `my-game` from the [Quickstart](../../../01-get-started/quickstart.md). While a blueprint serves two versions, name the composition's own version in the commands: see [Upgrade policies](../../01-blueprints/upgrade-policies.md#change-a-composition-that-stays-on-the-old-version).

## Keep the release: the deletion policy

Sometimes you need to delete a composition and create it again without touching what runs, for example to restore it from a backup. Set the deletion policy to `orphan` first:

```sh
kubectl -n demo-system annotate goldenpath my-game krateo.io/deletion-policy=orphan
```

When you delete `my-game` now, Krateo removes the composition but doesn't uninstall its release. The release, and everything it created, keeps running, and nothing reconciles it any more. A composition created later with the same kind, name and namespace adopts the release instead of installing a second one.

The policy takes two values:

| Value | On delete |
|---|---|
| `delete`, or no annotation | Krateo uninstalls the release. |
| `orphan` | Krateo keeps the release. |

Any other value also keeps the release, because a typo must never delete something. Krateo reports it as `Synced=False` with the reason `DeletionPolicyInvalid`, on every check, until you fix it.

## Limit what Krateo may do: the management policy

The management policy says which of these steps Krateo may do at all. With `observe`, for example, it only watches:

```sh
kubectl -n demo-system annotate goldenpath my-game krateo.io/management-policy=observe
```

Krateo still reports the health of the release, but changes nothing, not even when you delete the composition. These are the values:

| Value | Install | Upgrade, and set back drift | Uninstall |
|---|---|---|---|
| `default`, or no annotation | yes | yes | yes |
| `observe-create-update` | yes | yes | no |
| `observe-delete` | no | no | yes |
| `observe` | no | no | no |

What a "no" means for a composition:

- **Install:** a composition whose release isn't installed yet stays uninstalled, with `Ready=False` and the reason `CreateWithheldByPolicy`.
- **Upgrade:** an installed release is frozen. A change to the `spec`, a new chart version or drift is reported, with the reason `UpdateWithheldByPolicy`, but not applied.
- **Uninstall:** deleting the composition keeps the release, as with the deletion policy `orphan`.

For any other combination, write a comma-separated list of verbs: `observe` (report health), `create` (install), `update` (upgrade, and set back drift) and `delete` (uninstall). For example, `observe,create` only installs the release. `observe` is always included, even when you leave it out.

A value that Krateo can't read counts as `observe`. Krateo reports it as `Synced=False` with the reason `ManagementPolicyInvalid`.

## Next steps

- [Recover a stuck install](./recover-a-stuck-install.md)
