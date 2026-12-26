---
title: Management and deletion policies
description: Keep a composition's release when the composition is deleted, freeze it, or only watch it, with the management and deletion policies. Keep an object for the release's pre-delete hooks.
sidebar_position: 1
type: how-to
---

By default, a composition's controller may do everything to its Helm release: install it, upgrade it, set back what drifts and uninstall it. Three annotations narrow that down. While the blueprint serves two versions, [name the composition's own version](../../01-blueprints/blueprint-versions-and-upgrades.md#change-a-composition-while-two-versions-are-served) when you set them.

| Annotation | Goes on | What it does |
|---|---|---|
| `krateo.io/deletion-policy` | The composition | Keeps the release when the composition is deleted |
| `krateo.io/management-policy` | The composition | Chooses which of install, upgrade and uninstall Krateo may do |
| `krateo.io/teardown` | An object the chart creates | Lets that object outlive the rest of the release until the uninstall |

## The deletion policy

The annotation `krateo.io/deletion-policy` on a composition says whether its release is uninstalled when the composition is deleted. To keep the release, set the deletion policy to `orphan`:

```sh
kubectl -n demo-system annotate goldenpath my-game krateo.io/deletion-policy=orphan
```

When you delete `my-game` now, Krateo removes the composition but doesn't uninstall its release. The release, and everything it created, keeps running, and nothing reconciles it any more.

Use it when you need to delete a composition and create it again, for example to restore it from a backup, without touching what runs. A composition created later with the same kind, name and namespace adopts the release instead of installing a second one.

The policy takes two values:

| Value | On delete |
|---|---|
| `delete`, or no annotation | Krateo uninstalls the release. |
| `orphan` | Krateo keeps the release. |

Any other value also keeps the release, because a typo must never delete something. Krateo reports it as `Synced=False` with the reason `DeletionPolicyInvalid`, on every check, until you fix it.

## The management policy

The annotation `krateo.io/management-policy` on a composition says what its controller may do to the release. It takes one of these values:

- **`default`, or no annotation:** the controller does everything. It installs the release, upgrades it when the `spec` or the chart version changes, sets back what drifts, and uninstalls it when the composition is deleted.
- **`observe-create-update`:** everything except the uninstall. Deleting the composition keeps the release, as with the [deletion policy](#the-deletion-policy) `orphan`.
- **`observe-delete`:** no install and no upgrade, but an uninstall when the composition is deleted. A composition whose release isn't installed yet stays uninstalled, with `Ready=False` and the reason `CreateWithheldByPolicy`. An installed release is frozen: a change to the `spec`, a new chart version or drift is reported, with the reason `UpdateWithheldByPolicy`, but not applied.
- **`observe`:** the controller only watches. It reports the release's health and changes nothing, not even when the composition is deleted.
- **A comma-separated list of verbs,** for a combination the four values above don't cover. The verbs are `observe` (report health), `create` (install), `update` (upgrade, and set back drift) and `delete` (uninstall). `observe` is always included, even when you leave it out.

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
