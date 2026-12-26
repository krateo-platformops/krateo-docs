---
title: OpenStack as a service
description: Run a private cloud with OpenStack on Kubernetes, and offer its machines, networks and volumes in Krateo's portal.
sidebar_position: 4
type: explanation
capability: '2.3'
---

OpenStack is open-source software for a private cloud: virtual machines, networks, volumes and images on hardware of your own choice. Krateo helps with it in two separate ways. You can use both, or only one of them.

| | What Krateo does | You need it if |
| --- | --- | --- |
| **Run OpenStack** | Installs OpenStack on a Kubernetes cluster and keeps its services in order | You don't have an OpenStack yet |
| **Use OpenStack** | Makes machines, networks and volumes orderable as Kubernetes resources | Your teams should get them from the portal |

## Run OpenStack on Kubernetes

OpenStack consists of many services, such as Keystone for sign-in, Nova for machines and Neutron for networks. Each needs others before it can start. In Krateo, one composition of the kind `Openstack` describes the whole cloud:

```mermaid
flowchart TB
  O[Composition: Openstack] --> D[Database, queue and cache]
  D --> K[Keystone: sign-in]
  K --> G[Glance: images]
  K --> N[Neutron: networks]
  K --> V[Nova: machines]
  K --> H[Horizon: dashboard]
```

Krateo installs each service when those it depends on are ready. You choose how much you want:

- **A small start:** sign-in, images and the dashboard. This runs on a trial cluster.
- **Single services:** name the ones you need, and Krateo adds what they depend on.
- **Everything that needs no special hardware:** 31 services, with DNS, orchestration, key storage and more.

The charts come from the community project OpenStack-Helm. Krateo adds the order, one form for the settings, and passwords that are generated for each installation.

## Use OpenStack from Krateo

Providers turn OpenStack's objects into Kubernetes resources: projects and users, images, networks, machines, volumes, and physical servers. A blueprint can combine them, for example a machine with its network and a volume. Your teams then order the result with one form, and deleting the order deletes all its parts.

This also works with an OpenStack that Krateo didn't install. It must be reachable from the cluster, and you need an account with the right to manage these objects.

## What your infrastructure must provide

OpenStack can't create hardware. These parts come from you or your infrastructure provider:

| For | You need |
| --- | --- |
| Virtual machines | Nodes with the kernel module `openvswitch`, and `/dev/kvm` for full speed |
| Volumes for the machines | A Ceph cluster |
| Addresses that can be reached from outside | A network interface with the outer network on the network nodes |
| Physical servers | Servers that can be controlled over the network, and an interface in their installation network |

## Next steps

- [Run OpenStack and create a VM](./run-openstack-and-create-a-vm.md) starts with the small installation.
- [How Krateo connects to a cloud](./how-krateo-connects-to-a-cloud.md) explains how providers work.

## Components

- [OpenStack blueprint](/components/clouds/openstack-blueprint): installs OpenStack
- [OpenStack Nova and Neutron](/components/clouds/openstack-nova): machines and networks as resources
- [OpenStack Ironic](/components/clouds/openstack-ironic): physical servers as resources
