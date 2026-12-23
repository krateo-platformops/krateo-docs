---
title: Choose the release name
description: Give a composition's Helm release a name of your choice with the krateo.io/release-name label, and learn how a recreated composition finds its old release.
sidebar_position: 3
type: how-to
---

Krateo names a composition's Helm release after the composition, with a suffix made from its UID: `my-game` gets the release `my-game-zf44zzv4`. [How compositions work](../how-compositions-work.md#the-release-name-has-a-suffix) explains why. This page shows how to choose the name yourself, and what happens to the release when a composition is deleted and created again.

## The release-name label

Krateo keeps the release name in the composition's label `krateo.io/release-name`. It writes the label once, at the first check, and from then on it always uses the label's value. So a label that is already there when the composition is created wins over the generated name.

To choose the name, set the label in the manifest that creates the composition:

```sh
kubectl apply -f - <<'EOF'
apiVersion: composition.krateo.io/v1-0-0
kind: GoldenPath
metadata:
  name: my-game
  namespace: demo-system
  labels:
    krateo.io/release-name: acme-game
spec:
  company:
    name: Acme
EOF
```

The release, and every object the chart names after the release, is now called `acme-game`:

```sh
helm list -n demo-system
```

Things to know:

- **Set it when you create the composition, and never change it.** Krateo looks for the release under the label's value. If you change the label later, Krateo finds no release under the new name and installs a second one, while the first keeps running with nobody reconciling it.
- **Choose a name that no other release in the namespace uses.** If a release with that name already exists, Krateo treats it as this composition's release and upgrades it with the blueprint's chart.
- **Helm limits release names to 53 characters.** Charts often add more to build object names, so shorter is safer.

Krateo's installer uses this label to give its own components fixed release names.

## When a composition is created again

When a composition is deleted, Krateo normally uninstalls its release, so a new composition with the same name starts from scratch. The release survives the delete only if the composition had the deletion policy `orphan`, or a management policy without `delete`. See [Limit what Krateo may do](./limit-what-krateo-may-do.md).

When a new composition has no release-name label, Krateo checks whether a release for it already exists before it installs one. It doesn't compare names: the old composition's UID, and so its suffix, is gone. Instead it reads which composition each release in the namespace was installed for. Every release records that in the labels of the objects it created: the composition's API group, resource, name and namespace. Then:

| What Krateo finds | What it does |
|---|---|
| One release that belongs to the same group, resource, name and namespace | Adopts it, and upgrades it instead of installing a new one |
| No such release | Installs a new release, with a new suffix |
| More than one such release | Refuses, because it can't tell which one is right |
| Another composition's release under the name it would generate | Refuses, so that it never takes over another composition's release |

A refusal shows in the composition's conditions, with a message that names the releases. Find out which release is the right one, remove the others with `helm uninstall`, and Krateo goes on at the next check.

So to recreate a composition without touching what runs:

1. Set `krateo.io/deletion-policy: orphan` on the composition.
2. Delete it.
3. Create it again, with the same kind, name and namespace.

Krateo adopts the release, and the next upgrade applies the new composition's values.
