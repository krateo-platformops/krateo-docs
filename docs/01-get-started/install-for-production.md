---
title: Install for production
description: 'Install Krateo on a production cluster, and choose how browsers reach the portal: cloud load balancers, node ports or a Gateway.'
sidebar_position: 5
type: how-to
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

The [quickstart](./quickstart.md) runs Krateo on your own machine. This page installs it on a production cluster and makes the portal reachable for your users.

## Requirements: Kubernetes 1.36 or later

- **Kubernetes 1.36 or later.** Krateo relies on `MutatingAdmissionPolicy`, which is generally available from 1.36.
- **Helm 3.8 or later.**
- **A default StorageClass.** The observability stack keeps its data on persistent volumes.
- **Enough CPU and memory to reserve.** The default install of 0.3.1015, the portal and the observability stack without agents, reserves about 7 CPUs and 15 GiB of memory, measured on a test cluster with four nodes. One node with 4 CPUs isn't enough. Krateo uses less than it reserves while nobody works with it, but Kubernetes only starts what it can reserve.
- **About 32 GB of volumes.** They are four volumes on the default StorageClass, each written from one node.
- **What your exposure needs**, from the next step: a load balancer controller, which managed clusters have, or the Gateway API and a Gateway controller.

## Choose exposure

Browsers call four Krateo services directly: the portal (`frontend`), sign-in (`authn`), content (`snowplow`) and events (`krateo-sse-proxy`). `exposure.type` sets how they are reached. The installer writes the address of each into the portal's configuration, so the portal finds the other three.

Pick one, and write the values for the installer chart. Keep the file in version control: upgrades use it too.

<Tabs groupId="exposure">
<TabItem value="loadbalancer" label="LoadBalancer (default)" default>

For a cloud cluster. Each of the four services gets its own cloud load balancer.

```sh
cat > krateo-values.yaml <<'EOF'
bootstrap:
  coreProvider:
    enabled: true
exposure:
  type: LoadBalancer
EOF
```

The services listen on these ports:

| Service | Port |
|---|---|
| `frontend` | 8080 |
| `authn` | 8082 |
| `snowplow` | 8081 |
| `krateo-sse-proxy` | 8080 |

To use one port for all four, add `port` under `exposure`, such as `port: 80`.

A load balancer takes a minute or two to get its address. Until it has one, the portal's configuration lacks that service. The installer adds it at its next reconcile, and reloading the portal picks it up.

</TabItem>
<TabItem value="nodeport" label="NodePort">

For bare metal, or a cluster without a load balancer controller. Each service gets a port on every node: 31000 for `frontend`, 31001 for `authn`, 31002 for `snowplow` and 31003 for `krateo-sse-proxy`.

```sh
cat > krateo-values.yaml <<'EOF'
bootstrap:
  coreProvider:
    enabled: true
exposure:
  type: NodePort
EOF
```

The addresses use a node's external IP, or its first internal IP when it has none. Make sure browsers can reach that IP on those ports.

</TabItem>
<TabItem value="gateway" label="Gateway">

For hostnames and HTTPS, through the Gateway API. The four services stay inside the cluster, and the installer creates one `HTTPRoute` for each, attached to a Gateway that you name. Each service gets a hostname under `baseDomain`, and `hosts` overrides one:

```sh
cat > krateo-values.yaml <<'EOF'
bootstrap:
  coreProvider:
    enabled: true
exposure:
  type: Gateway
  gatewayRef:
    name: krateo-gateway
    namespace: krateo-system
  baseDomain: example.com
  hosts:
    frontend: portal.example.com
EOF
```

With these values the portal is at `https://portal.example.com`, and the others at `authn.example.com`, `snowplow.example.com` and `krateo-sse-proxy.example.com`.

- **The installer creates neither the Gateway API CRDs nor the Gateway.** Until the CRDs exist it creates no routes, and nothing fails. To have it create the Gateway and its cert-manager certificate too, set `exposure.edge.enabled: true`.
- **Set both `gatewayRef.name` and `baseDomain` or `hosts`.** With either missing, the installer creates no routes, and the portal keeps addresses that only work on the cluster: nothing reports an error.
- **A Gateway in another namespace** must allow routes from the Krateo namespace, in its listener's `allowedRoutes.namespaces`.

`gatewayMode: path` serves the whole portal on one host instead, with each service on its own path, through the agent gateway.

</TabItem>
</Tabs>

`bootstrap.coreProvider.enabled` installs core-provider, which the installer needs on a cluster that has no Krateo yet. For a classic `Ingress`, set `componentValues.<component>.ingress` instead. The [installer's configuration reference](https://github.com/krateo-platformops/installer/blob/main/docs/configuration.md#exposure--one-model-for-browser-facing-components) describes every exposure setting.

## Install the chart

<InstallerCommand values="krateo-values.yaml" />

## Watch it converge

The installer installs the components one after another, and lists the ones that are still to come in a report. Wait until none is left, and then until every component is `Ready`:

{/* Keep all three commands and their order. `kubectl wait --all` only knows the objects that exist when it starts, and the Installer
can be Ready before later components exist (seen with 0.3.1015 in 3 of 5 installs). `withheld=0` has to come first. */}

```sh
until kubectl get configmap krateo-withheld-report -n krateo-system \
  -o jsonpath='{.data.summary}' 2>/dev/null | grep -q ' withheld=0 '; do sleep 5; done
kubectl wait installers --all -n krateo-system --for=condition=Ready --timeout=15m
kubectl wait compositions --all -n krateo-system --for=condition=Ready --timeout=15m
```

Run all the commands, in this order. The installer can report `Ready` too early, while components are still missing, so waiting for that alone isn't enough.

If you switched on optional features, the last command can time out although everything is installed: a few components contain nothing that Krateo can check. They show `Unknown` with the reason `ZeroEvidence`, and you can ignore them.

If a component needs something your cluster doesn't have, the first command never ends. Press Ctrl+C, and read in the report which component is missing and why:

```sh
kubectl get configmap krateo-withheld-report -n krateo-system -o yaml
```

Find the portal's address:

<Tabs groupId="exposure">
<TabItem value="loadbalancer" label="LoadBalancer (default)" default>

```sh
kubectl get service frontend -n krateo-system
```

The portal is at `http://<EXTERNAL-IP>:8080`, or on the port you set in `exposure.port`.

</TabItem>
<TabItem value="nodeport" label="NodePort">

```sh
kubectl get nodes -o wide
```

The portal is at `http://<node IP>:31000`, with a node's `EXTERNAL-IP`, or its `INTERNAL-IP` when it has none.

</TabItem>
<TabItem value="gateway" label="Gateway">

The portal is at its host, `https://portal.example.com` in the example values.

</TabItem>
</Tabs>

Sign in as `admin`, with the password this command prints:

```sh
kubectl -n krateo-system get secret admin-password -o jsonpath='{.data.password}' | base64 -d
```

## Next steps

- [Change a component's values safely](../08-administration/change-a-component-s-values-safely.md)
- [Upgrade Krateo](../08-administration/upgrade-krateo.md)
