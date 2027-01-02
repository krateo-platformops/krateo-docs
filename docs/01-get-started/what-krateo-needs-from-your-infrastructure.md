---
title: What Krateo needs from your infrastructure
description: Krateo runs on Kubernetes. Which parts of a cloud management platform Krateo provides, which come from Kubernetes, and which your infrastructure provider has to deliver.
sidebar_position: 5
type: explanation
---

Krateo is a cloud management platform based on Kubernetes. It adds self-service, governance, observability and cost management to a cluster, and leaves computing power, storage, networking and the protection of the data on disk to the infrastructure under that cluster. How well many requirements are met therefore depends on your infrastructure provider.

Krateo reaches that infrastructure through Kubernetes and other standard interfaces, such as a StorageClass for volumes, a load balancer, the S3 API for object storage, OpenID Connect for sign-in and OTLP for telemetry. It doesn't matter who is behind them. On this page, the *infrastructure provider* is whoever delivers them: a public cloud, a hosting company, or your own team with its own hardware.

## Who provides what

| Area | Krateo | Kubernetes | Your infrastructure provider |
|---|---|---|---|
| Services to order | The catalog, the forms, and keeping each service in its declared state | Runs the controllers and stores what was ordered | The machines, networks and databases themselves, within your account's quota |
| Sign-in and permissions | Signs people in and gives each one a Kubernetes identity | Enforces permissions with RBAC on every request | An API server that signs and accepts client certificates |
| Separating tenants | A namespace, permissions and a quota for each tenant, or [a platform of its own](../04-tenancy/child-platforms.md) where you need stronger separation | Enforces permissions and quotas | Separate nodes or clusters where you need stronger separation |
| Network access | Routes to the portal and its services | Services and the Gateway API | Load balancers, public addresses, DNS, a network plug-in that enforces network policies, and protection against attacks from the internet |
| Data on disk | Declares the volumes it needs | Attaches them to the workloads | The storage, its encryption, its speed and its copies |
| Secrets | Reads them from Kubernetes, or from a secret manager if you connect one | Stores them | Encryption of the cluster's database, and the secret manager |
| Backups | Can schedule database backups and copy them to a second location | Runs the jobs | The storage for both copies, in places that don't fail together |
| Availability | Puts its components back when they drift | Restarts failed workloads and moves them to healthy nodes | Several zones, spare nodes, and a control plane with an agreed uptime |
| Monitoring | Collects logs, metrics and traces from the cluster, and raises alerts | Reports the state of workloads and nodes | Monitoring of what is under the cluster: hardware, network and the control plane, if you don't run it |
| Cost | Applies your price list, and shows and exports the costs of each tenant | Reports what workloads request and use | The prices, and the bill for what's outside the cluster |
| Where data is kept | Keeps its own data in the cluster | Runs workloads on the nodes you give it | The country and data center of the nodes, volumes and backups |

Some of Krateo's part is optional: tenants, cost and backups, for example, are features that you switch on.

## What every installation needs

Your provider has to deliver these before you [install Krateo for production](./install-for-production.md).

| The cluster needs | Because | Without it |
|---|---|---|
| **Kubernetes 1.36 or later** | Krateo uses admission policies that older versions don't have | The installer chart refuses to install |
| **Certificate signing for clients**: the signer `kubernetes.io/kube-apiserver-client` | Each sign-in gets a short-lived client certificate from the cluster | Nobody can sign in |
| **An API server address that accepts client certificates**, with no proxy in front that ends TLS | People and services identify themselves with these certificates | Sign-in seems to work, but requests are refused |
| **A default StorageClass** whose volumes can be written from one node | The observability stack stores logs, metrics, traces and audit records | Its databases don't start |
| **A network plug-in that enforces network policies**, on one node and between nodes | Krateo's charts limit who may reach some internal ports | The policies are accepted but have no effect, and nothing reports it |
| **A load balancer controller**, node addresses that browsers can reach, or a Gateway | Browsers call the portal and three more services | The portal can't be opened |
| **Outbound access over HTTPS** to the registries of the charts and images | The cluster downloads Krateo's components | Components stay in an error state |
| **A namespace that allows privileged workloads,** if your cluster enforces Pod Security | The collector for logs and metrics runs as root on each node and reads the node's log files | The collector doesn't start, and logs and metrics are missing |

### Size

In our test, four nodes with 4 CPUs and 16 GiB each, plus a separate control plane, were enough for 50 people in 5 teams and 400 compositions, also after one of the nodes had been taken away.

| What we tested | |
|---|---|
| Installation | The default installation of installer 0.3.1045, without assistants and without customers' platforms |
| Cluster | A test cluster (kind) with Kubernetes 1.36, not a managed cluster |
| People | 50, each opening a page every 20 seconds, and others signing in |
| Compositions | 400. Only 100 of them had a running controller |
| Changes | Up to 4 a minute. The portal's data service then used almost all of the 4 CPUs it may use, so more changes a minute need more than we tested |
| Reserved | 8.7 CPUs and 15.4 GiB in the whole cluster, control plane and Kubernetes' own pods included (25 December 2026) |

95 % of the pages opened within about half a second, and none failed while all nodes were there. The exception is the marketplace page. It reads a catalog from the internet and takes about 5 seconds.

Plan with these limits:

- **We haven't looked for the smallest size,** and we haven't measured more people or more compositions.
- **A managed cluster keeps a part of each machine for itself.** Compare the *allocatable* CPU and memory of your nodes with these figures, not the size of the machine.
- **The portal's data service needs 2 free CPUs and 4 GiB on a single node.** Leave this much room on a second node too, so that it can move there.

### Volumes

A default installation creates four volumes, all in the default StorageClass and each written from one node:

| Used for | Size |
|---|---|
| Logs, metrics, traces and audit records | 15 GiB |
| Coordination of that database | 5 GiB |
| Saved searches and dashboards | 10 GB, and 2 GB for its logs |

The first one fills with your telemetry. Its size depends on how much your workloads write and how long you keep it.

### Registries

The cluster downloads charts from `ghcr.io`, and images from `ghcr.io`, `docker.io`, `quay.io`, `reg.kyverno.io` and `docker.hyperdx.io`. If your cluster can't reach them directly, set up a mirror in the container runtime of the nodes. Krateo has no single setting that redirects all images. [Outside services](../08-administration/outside-services.md) lists everything else that Krateo can contact.

### Check your cluster

authn, Krateo's sign-in service, comes with a script that tests a cluster before you install anything. It covers certificate signing, the API server's address, network policies and service account tokens. It creates a temporary namespace and a certificate request, and removes both at the end:

```sh
git clone --depth 1 https://github.com/krateo-platformops/authn.git
authn/go/authn/hack/cluster-check/cluster-check.sh --context my-cluster
```

It ends with `CLUSTER CHECK: PASS` or `CLUSTER CHECK: FAIL`. [Its README](https://github.com/krateo-platformops/authn/blob/main/go/authn/hack/cluster-check/README.md) explains each check and what to do if it fails.

For storage, look for a class marked `(default)`:

```sh
kubectl get storageclass
```

## What optional features need

These features are off by default. Each needs something from your provider as soon as you switch it on.

| Feature | Interface | What your provider has to deliver |
|---|---|---|
| Sign-in with your organization's accounts | OpenID Connect | An identity provider, and a client registered for Krateo |
| Public certificates, issued automatically | ACME | A public hostname that the certificate authority can reach on port 80 |
| DNS records that follow the platform's address | The DNS service's API | A DNS service that [external-dns](https://kubernetes-sigs.github.io/external-dns/) supports, and a credential for the zone |
| Database backups | S3 API | Object storage, and a credential that can write to the bucket |
| Backups as volume snapshots | `VolumeSnapshotClass` | A storage driver that can take snapshots |
| A second copy of the backups | S3 API | A second bucket in another location, on storage that can refuse overwrites and deletes |
| Secrets from an external secret manager | External Secrets | A secret manager that [External Secrets](https://external-secrets.io/) supports |
| Sending telemetry to your own monitoring | OTLP | An address that receives OTLP, reachable from the cluster |
| Ordering resources on a cloud | The cloud's API | An account with enough quota, and a credential with only the permissions the services need |

## What Krateo can't make up for

Krateo doesn't add these if they're missing underneath. Agree them with your provider, and test them.

- **Encryption on disk.** Krateo doesn't encrypt volumes, backups in object storage or the cluster's database. Choose a StorageClass and buckets that are encrypted. Ask who holds the keys and whether you can bring your own. Ask how the cluster's database (etcd) is encrypted too, because Kubernetes keeps Secrets there and doesn't encrypt them unless it's configured to.
- **A backup of the cluster's state.** What teams ordered, the blueprints and Krateo's configuration are Kubernetes resources, so include the cluster's state in your backup plan. On a managed cluster, ask whether the provider backs it up and how you restore it.
- **A second copy of its own services.** By default, the portal, sign-in, the data service and the telemetry databases each run once. If the node with one of them fails, Kubernetes starts it on another node. In our test, most clicks in the portal failed for about 3 minutes while the data service moved. Your applications don't depend on it and go on running.
- **Uptime.** The portal and its services can't be more available than the cluster they run on. Hardware, network and storage set the limit, so Krateo doesn't promise a percentage. Ask for the agreed uptime of the control plane, the nodes, the storage and the load balancers.
- **Location.** Your data lies where your cluster, its volumes, its backups and its keys lie. You choose the place, and Krateo runs there if the cluster meets the needs above. If data has to stay in one country, choose the regions accordingly, also for the backups. Krateo can't guarantee where your provider keeps data.
- **Encryption between nodes.** Encrypting the traffic between the machines of the cluster is a feature of its network. Ask whether your network plug-in or your provider does it. [Encrypt traffic between nodes](../08-administration/encrypt-traffic-between-nodes.md) shows one way, and what it cost in our test.
- **A second site.** Running in two sites and switching between them is set up by whoever operates the platform.
- **Certificates of an organization.** ISO 27001, ISO 22301, ISO 20000-1 and public-sector qualifications are given to the organization that runs the service. Krateo helps with records, access reviews and backups, but doesn't bring a certificate.

## Next steps

- [Install for production](./install-for-production.md)
- [How Krateo works](./how-krateo-works.md)
- [Tenants and isolation](../04-tenancy/tenants-and-isolation.md)
