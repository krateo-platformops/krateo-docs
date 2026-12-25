---
title: Hub and spoke clusters
description: What runs on the hub, what runs on a spoke, and what happens when the connection between them breaks.
sidebar_position: 4
type: explanation
---

One Krateo can manage compositions in several clusters. The cluster where Krateo runs is the **hub**. Each cluster that it manages is a **spoke**. People work on the hub only, and the applications run on the spokes.

```mermaid
flowchart LR
  subgraph hub[Hub]
    portal[Portal] --> comp[Composition]
    def[Definition] --> core[core-provider]
    comp --> core
    target[KubernetesTarget<br/>and its Secret] --> core
  end
  subgraph spoke[Spoke]
    copy[Copy of the composition] --> ctrl[The blueprint's controller]
    ctrl --> app[Application]
  end
  core -- "copies the composition" --> copy
  copy -. "status" .-> core
```

To connect a spoke, see [Run compositions on another cluster](./run-compositions-on-another-cluster.md).

## What stays on the hub

- The portal, sign-in, and everything else that Krateo itself consists of.
- The definitions of your blueprints. A definition names its spoke in `deploy.targetRef`. Without this field, it stays on the hub.
- The `KubernetesTarget` with the spoke's address and credentials. Definitions can only use targets in their own namespace.
- The compositions as people created them, with the status that comes back from the spoke.

## What Krateo puts on a spoke

- The new kind of the blueprint, and a copy of each composition.
- One controller for each blueprint. It downloads the chart and installs it, with rights derived from the chart.
- A small service that works out these rights, in the namespace that Krateo uses on the hub.
- An admission policy that marks each composition with its version.
- If your chart registry needs a login, a copy of that login. Krateo removes it again when nothing uses it any more.

There's no portal and no sign-in on the spoke, and no second Krateo to look after. The spoke needs Kubernetes 1.36 or later, and it must be able to reach the chart registry.

## Which side wins

The hub decides. A change on the hub reaches the spoke within seconds. If somebody changes the copy on the spoke, Krateo sets it back within a minute.

The controller on the spoke watches over the resources themselves. If somebody deletes a deployment of the application, the controller creates it again. In our test that took about 40 seconds.

## When the connection breaks

The hub checks every spoke every two minutes. If one doesn't answer, its `KubernetesTarget` changes to `Down` and names the reason.

- **The applications go on running.** The controller on the spoke doesn't need the hub, and still repairs what somebody deletes.
- **Changes wait.** What you change on the hub in the meantime reaches the spoke as soon as the connection is back.
- **The hub shows the last known state.** A composition can still say `Ready` although its spoke has been unreachable for an hour. So check the target first when something looks odd:

```sh
kubectl get kubernetestargets -A
```

## Which separation this gives you

A spoke is a cluster of its own, with its own nodes and its own administrators. The connection works in one direction only: the hub has far-reaching rights on the spoke, and the spoke has none on the hub. So protect the hub at least as well as the most important of its spokes.
