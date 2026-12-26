---
title: Run OpenStack and create a VM
description: Install OpenStack as one composition, sign in to its dashboard, and grow it to virtual machines.
sidebar_position: 6
type: how-to
---

Krateo can run OpenStack on Kubernetes. One composition of the kind `Openstack` installs its services in the right order and keeps them running.

In this guide you start small: with sign-in, images and the dashboard. This part runs on any cluster, also on a trial cluster. For virtual machines you need a larger cluster with special nodes. The second half shows what changes.

## Before you start

You need:

- a running Krateo, for example from the [quickstart](../01-get-started/quickstart.md);
- 1 CPU and 3 GiB of free memory for the small installation;
- a default StorageClass and 15 GiB of storage, for the database and the images;
- nodes with amd64 processors;
- `kubectl` and `helm` with administrator rights on the cluster.

There can be only one OpenStack installation in a cluster.

## 1. Prepare the cluster

OpenStack's pods run only on nodes with a certain label. Set it on all nodes:

```sh
kubectl label --overwrite nodes --all openstack-control-plane=enabled
```

External Secrets generates the passwords, so each installation has its own:

```sh
helm upgrade --install external-secrets external-secrets \
  --repo https://charts.external-secrets.io --version 2.14.0 \
  --namespace external-secrets --create-namespace --set installCRDs=true --wait
```

If External Secrets is already running in your cluster, skip this command.

## 2. Publish the blueprint

```sh
OPENSTACK=0.3.85
RELEASE=https://github.com/krateo-blueprints/krateo-openstack-blueprint/releases/download/$OPENSTACK
kubectl create namespace openstack-system
kubectl apply -f $RELEASE/compositiondefinition-openstack.yaml
helm upgrade --install openstack-capabilities \
  oci://ghcr.io/krateo-blueprints/charts/openstack-capabilities --version $OPENSTACK \
  --namespace openstack-system
kubectl wait compositiondefinition/openstack -n openstack-system --for=condition=Ready --timeout=5m
```

The second chart adds the roles that decide who can order OpenStack, and shows the blueprint in the portal.

## 3. Install OpenStack

Create one composition:

```sh
kubectl create namespace openstack
kubectl apply -f - <<'EOF'
apiVersion: composition.krateo.io/v0-3-85
kind: Openstack
metadata:
  name: openstack
  namespace: openstack
spec:
  profile: identity
EOF
```

Krateo now installs five services, one after the other: the database, a cache, Keystone (sign-in), Glance (images) and Horizon (the dashboard). Each one starts when the services it needs are ready. So at first you see only some of them. In our test this took about 10 minutes. Wait until everything is ready:

```sh
kubectl wait openstack/openstack -n openstack --for=condition=Ready --timeout=30m
kubectl get compositions -n openstack
```

## 4. Sign in to the dashboard

Print the password of the user `admin`:

```sh
kubectl get secret openstack-credential-identity-admin -n openstack \
  -o jsonpath='{.data.password}' | base64 -d
```

Open a tunnel to the dashboard, and leave it running:

```sh
kubectl port-forward -n openstack service/horizon-int 8000:80
```

Then open [http://localhost:8000](http://localhost:8000) and sign in as `admin`, with the password from above and the domain `Default`.

## 5. Prepare the nodes for virtual machines

From here on you need more room: in our test, one machine with 16 vCPUs and 64 GB of memory was enough for Krateo, these services and one small VM. The nodes must also be able to run virtual machines and their network:

- **The kernel module `openvswitch`** on these nodes. Ubuntu brings it; minimal container images of some providers don't.
- **`/dev/kvm`** if the machines should be fast. Without it they run in software. That's enough for a try, but slow.
- **An MTU of 1500** on the nodes' network. If yours is lower, set it in the composition as `network.underlayMTU`.

Three more labels say which nodes run what. For a trial, set them on all nodes:

```sh
kubectl label --overwrite nodes --all openstack-compute-node=enabled \
  openvswitch=enabled openstack-network-node=enabled
```

| Label | What runs there |
| --- | --- |
| `openstack-control-plane` | The APIs, the database and the message queue |
| `openstack-compute-node` | The virtual machines |
| `openvswitch` | The virtual network. Needed on every compute node and every network node |
| `openstack-network-node` | Routers, DHCP and metadata for the virtual networks |

## 6. Add compute and network

Tell the composition which services you want. Krateo adds those that they depend on:

```sh
kubectl patch openstack openstack -n openstack --type=merge \
  -p '{"spec":{"enabled":["horizon","nova","neutron"]}}'
```

The existing services keep running. In our test, the new ones were ready after 21 minutes. Wait for them:

```sh
until kubectl get compositions -n openstack | grep -q nova; do sleep 10; done
kubectl wait compositions --all -n openstack --for=condition=Ready --timeout=45m
```

If your nodes have `/dev/kvm`, add `"compute":{"virtType":"kvm"}` to `spec`. Every node with the label `openstack-compute-node` then needs `/dev/kvm`.

## 7. Create a network and a VM

Start a pod with the OpenStack client. It takes its credentials from a Secret of the installation:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: openstack-client
  namespace: openstack
spec:
  containers:
    - name: client
      image: quay.io/airshipit/openstack-client:2025.1-ubuntu_jammy
      command: [sleep, infinity]
      envFrom:
        - secretRef:
            name: keystone-keystone-admin
EOF
kubectl wait pod/openstack-client -n openstack --for=condition=Ready --timeout=5m
```

Create a network, then a small VM from the test image that the installation brings:

```sh
os() { kubectl exec -n openstack openstack-client -- openstack "$@"; }
IMAGE=$(os image list -f value -c Name | grep -i cirros | head -1)

os network create demo
os subnet create demo --network demo --subnet-range 192.168.10.0/24
os server create first-vm --image "$IMAGE" --flavor m1.tiny --network demo --wait
os server list
```

The VM is running when its status is `ACTIVE`. You also find it in the dashboard, under **Project > Compute > Instances**.

## Remove it again

Delete what you created in OpenStack while it still answers, then the composition:

```sh
kubectl exec -n openstack openstack-client -- openstack server delete first-vm --wait
kubectl exec -n openstack openstack-client -- openstack network delete demo
kubectl delete pod openstack-client -n openstack
kubectl delete openstack openstack -n openstack
```

The volumes and the generated passwords stay in the namespace. To delete them too, with all images and accounts, delete the namespace:

```sh
kubectl delete namespace openstack
```

## Next steps

- To reach the dashboard and the APIs from outside the cluster, a new installation can publish them over HTTPS with the setting `publicEndpoints`. It needs version 0.3.85 or later. The [README](https://github.com/krateo-blueprints/krateo-openstack-blueprint#readme) says what it was tested with, and what wasn't tested.
- The [README of the blueprint](https://github.com/krateo-blueprints/krateo-openstack-blueprint#readme) covers all services, storage with Ceph, external networks and updates. For all 31 components that need no special hardware, plan 16 vCPUs, 64 GB of memory and at least 2 nodes, better 3.
- [How Krateo connects to a cloud](./how-krateo-connects-to-a-cloud.md) explains how to manage networks and machines as Kubernetes resources.
