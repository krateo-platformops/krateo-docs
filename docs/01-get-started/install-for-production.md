---
title: Install for production
description: 'Install Krateo on a production cluster, and choose how browsers reach the portal: cloud load balancers, node ports or a Gateway.'
sidebar_position: 6
type: how-to
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

The [quickstart](./quickstart.md) runs Krateo on your own machine. This page installs it on a production cluster and makes the portal reachable for your users.

## Requirements: Kubernetes 1.36 or later

- **Kubernetes 1.36 or later.** Krateo relies on `MutatingAdmissionPolicy`, which is generally available from 1.36.
- **Helm 3.8 or later.**
- **A default StorageClass.** The observability stack keeps its data on persistent volumes.
- **Enough room.** The default install reserves about 9 CPUs and 16 GiB of memory. In our test, four nodes with 4 CPUs and 16 GiB each were enough for 50 users and 400 compositions. [What Krateo needs from your infrastructure](./what-krateo-needs-from-your-infrastructure.md#size) says what exactly we tested, and what we didn't.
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

The installer installs the components one after another. Wait until it and every component report `Ready`:

{/* The Installer can report Ready before its later components exist (seen with 0.3.1015 in 3 of 5 installs), and `kubectl wait --all`
only waits for the objects that exist when it starts. The withheld check after the commands covers that case. A single condition that means
"everything is installed" belongs in the installer; the page can then wait for it with one command. */}

```sh
kubectl wait installers --all -n krateo-system --for=condition=Ready --timeout=15m
kubectl wait compositions --all -n krateo-system --for=condition=Ready --timeout=15m
```

The installer can still be adding components when the commands finish. Check that none is left to come:

```sh
kubectl get configmap krateo-withheld-report -n krateo-system -o jsonpath='{.data.summary}'
```

When none is left, the output includes `withheld=0`. Otherwise, wait a few minutes and run the two `kubectl wait` commands again.

If you switched on optional features, the last command can time out although everything is installed: a few components contain nothing that Krateo can check. They show `Unknown` with the reason `ZeroEvidence`, and you can ignore them.

In the first 15 minutes, the installer can briefly show that it isn't ready again. This goes away by itself, usually within about a minute. If it lasts longer than 10 minutes, its conditions name the component that it waits for:

```sh
kubectl describe installers.composition.krateo.io installer -n krateo-system
```

If `withheld` stays above 0, a component needs something your cluster doesn't have. The full report says which component, and why:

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
