---
title: Encrypt traffic between nodes
description: How to switch on WireGuard encryption in Cilium, what it cost in our test, and how long connections were interrupted.
sidebar_position: 10
type: how-to
---

Encrypting the traffic between the nodes of a cluster is a task for whoever runs the cluster. Krateo doesn't switch it on and works without it. This page shows how we did it with [Cilium](https://docs.cilium.io/en/stable/security/network/encryption-wireguard/), and what we measured.

:::warning[One test cluster]
All figures come from **one managed test cluster with three nodes**, of 8 CPUs each, in December 2026. It ran Kubernetes 1.36 and Cilium 1.20.5, with a VXLAN tunnel, the kube-proxy replacement and the L7 proxy. We haven't tested any other setup. Try it on a test cluster of your own first.
:::

## Before you start

- **Do it before you install Krateo,** while the cluster is empty.
- **On a running platform, plan a maintenance window,** for switching on and for going back. Going back interrupted more than switching on.
- **Ask who manages Cilium in your cluster.** If your provider does, ask whether you may change its settings, and whether the change stays.

## What is encrypted

| Traffic | Encrypted |
|---|---|
| Between pods on different nodes | Yes |
| From a node to a pod on another node | Yes |
| Between nodes, outside the pod network | No. That is a separate setting of Cilium, node encryption, and it stays off |
| From clients outside the cluster to your load balancer | No. Use [HTTPS](./networking-ingress-and-certificates.md) for it |
| Within one node | No. It never leaves the node |

## Switch it on

1. Save this as `wireguard.yaml`:

   ```yaml
   apiVersion: cilium.io/v2
   kind: CiliumNodeConfig
   metadata:
     name: wireguard
     namespace: kube-system
   spec:
     nodeSelector: {}
     defaults:
       enable-wireguard: "true"
   ```

2. Apply it, and restart Cilium on all nodes at the same time:

   ```sh
   kubectl apply -f wireguard.yaml
   kubectl -n kube-system delete pod -l k8s-app=cilium
   kubectl -n kube-system rollout status daemonset/cilium --timeout=5m
   ```

We advise against going node by node. In our one try, switching on that way interrupted new connections for up to 22 seconds, and switching on all nodes at once didn't interrupt them. While only some nodes encrypt, they may not reach the others.

## Check that it works

```sh
for pod in $(kubectl -n kube-system get pods -l k8s-app=cilium -o name); do
  kubectl -n kube-system exec "$pod" -c cilium-agent -- cilium-dbg status | grep Encryption
done
```

Each node shows `Wireguard`, and one peer for each other node. If you capture packets on a node's network card, you see UDP port 51871 instead of readable traffic.

## Go back

```sh
kubectl -n kube-system delete ciliumnodeconfig wireguard
kubectl -n kube-system delete pod -l k8s-app=cilium
kubectl -n kube-system rollout status daemonset/cilium --timeout=5m
```

The check then shows `Disabled` on each node.

## How long connections were interrupted

| | Tries | New connections between pods failed for up to |
|---|---|---|
| Switching on, all nodes at once | 4 | 0 seconds. Cilium was ready again after 14 to 19 seconds |
| Going back, all nodes at once | 3 | 9, 6 and **53 seconds** |
| Switching on, node by node | 1 | 22 seconds |
| Going back, node by node | 1 | 34 seconds |

In the worst try on the way back, one busy open connection also carried nothing for **104 seconds**, and a pod couldn't reach the Kubernetes API for **67 seconds**. We don't know why that try was so much worse than the others. Name lookups failed too when going back.

## What it costs

| | Without encryption | With encryption |
|---|---|---|
| One connection between two nodes | 2.2 to 2.5 Gbit/s | 0.84 to 0.87 Gbit/s |
| Eight connections between two nodes | 3.8 Gbit/s | 0.9 Gbit/s |
| CPU of a node, with 500 Mbit/s between each pair of nodes | 10 to 13 % | 36 to 37 % |

- **CPU varies:** another run with encryption and the same traffic used 26 to 29 %.
- **Packets are smaller:** the largest packet is about 100 bytes smaller than before.
- **Heavy traffic can cause errors:** with 1.5 Gbit/s between each pair of nodes, not all of it got through, and requests from some pods to the Kubernetes API failed although nothing was being changed. This didn't happen without encryption. Our test tool may have been part of the cause.

## What we haven't measured

- more than three nodes
- long runs under heavy load
- databases, and programs that elect a leader
- switching it on through Cilium's Helm values
- node encryption
- new or restarted nodes
- upgrades, and the rotation of keys
- a network that blocks UDP port 51871

## Next steps

- [What Krateo needs from your infrastructure](../01-get-started/what-krateo-needs-from-your-infrastructure.md)
- [Networking, ingress and certificates](./networking-ingress-and-certificates.md)
