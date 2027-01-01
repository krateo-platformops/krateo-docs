---
title: Create, modify and delete a composition
description: Order a service from a blueprint, modify what you ordered and delete it, in the portal or with kubectl.
sidebar_position: 2
type: how-to
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

A composition is an ordinary Kubernetes resource, so you can work with it from the portal, with `kubectl`, or from Git with Argo CD or Flux. This page shows the portal and `kubectl`.

The examples need the blueprint `golden-path` from the [Quickstart](../../01-get-started/quickstart.md). If it isn't in your cluster, [publish it](../01-blueprints/publish-a-blueprint.md) first.

## Create a composition

<Tabs groupId="quickstart-way">
<TabItem value="portal" label="Portal" default>

1. Open **Blueprints** and find the blueprint's card.
2. On the card, select **Create**.
3. Enter a **Name** and choose a **Composition namespace**, then fill in the rest of the form.
4. Select **Review**, then **Create composition**. The portal shows the exact resource it's about to create. Select **Confirm create**.

The portal opens the composition's page.

</TabItem>
<TabItem value="kubectl" label="kubectl">

```sh
kubectl apply -f - <<'EOF'
apiVersion: composition.krateo.io/v1-2-0
kind: GoldenPath
metadata:
  name: my-game
  namespace: demo-system
spec:
  company:
    name: Acme
  office:
    pet: dog
EOF
```

You set only what you want to change. Every other value keeps [its default](./how-compositions-work.md#the-order).

Wait until it's ready:

```sh
kubectl -n demo-system wait goldenpath/my-game --for=condition=Ready --timeout=5m
```

</TabItem>
</Tabs>

A composition's name can have at most 44 characters.

You need permission to create the blueprint's kind in that namespace. Without it, the API server refuses the composition, and the portal shows the error.

## Modify a composition

Modify the composition, never the objects it created: Krateo sets those back at its next check.

<Tabs groupId="quickstart-way">
<TabItem value="portal" label="Portal" default>

1. On the composition's page, select **Edit values**.
2. Modify the values.
3. Select **Save changes**, then **Confirm update**.

</TabItem>
<TabItem value="kubectl" label="kubectl">

Patch only the values that change:

```sh
kubectl -n demo-system patch goldenpath my-game --type merge \
  -p '{"spec":{"office":{"time":"day"}}}'
```

`kubectl edit` and a new `kubectl apply` of the whole resource work too.

While the blueprint serves two versions, name the composition's own version in your commands: see [Upgrade policies](../01-blueprints/upgrade-policies.md#change-a-composition-that-stays-on-the-old-version).

</TabItem>
</Tabs>

Krateo runs `helm upgrade` with the new values within seconds. To know when the change has been applied, compare two numbers:

```sh
kubectl -n demo-system get goldenpath my-game \
  -o jsonpath='{.metadata.generation} {.status.observedGeneration}{"\n"}'
```

The first one, the generation, goes up with every change to the `spec`. The second one is the generation that Krateo has applied. When the two match, `Ready` describes the new values.

While Krateo runs Helm, `status.helmOperation` says so. A change is finished when `Ready` is `True` for the new generation and `status.helmOperation` is gone.

## Delete a composition

<Tabs groupId="quickstart-way">
<TabItem value="portal" label="Portal" default>

On the composition's page, open **More actions**, select **Delete** and confirm.

</TabItem>
<TabItem value="kubectl" label="kubectl">

```sh
kubectl -n demo-system delete goldenpath my-game
```

</TabItem>
</Tabs>

Krateo uninstalls the release and deletes what the composition created. The composition itself is gone once that's finished.

- Objects that the chart marks `helm.sh/resource-policy: keep` stay.
- Objects that are removed from outside the cluster, such as a repository, get up to five minutes. After that, Krateo uninstalls the release anyway.
- A paused composition isn't deleted until you [resume it](./pause-and-resume.md).

To keep everything that the composition created, see [Management and deletion policies](./advanced/management-and-deletion-policies.md).

:::warning
Deleting a blueprint deletes its compositions and their data too. [Publish a blueprint](../01-blueprints/publish-a-blueprint.md) explains how to remove one safely.
:::

## Next steps

- [Check the status of a composition](./check-the-status-of-a-composition.md)
