---
title: Networking, ingress and certificates
description: Put the portal behind your Gateway with one hostname per service, HTTPS and certificates that renew themselves.
sidebar_position: 4
type: how-to
capability: '7.3'
---

By default, browsers reach the portal over plain HTTP, through load balancers or node ports. For real use, put it behind a Gateway: one entry point, HTTPS, and names your users can remember. This guide moves an existing installation there. The same values work for a new one.

## What browsers need to reach

The portal runs in the browser and calls three more services directly. Each of the four gets a hostname of its own, here under `example.com`:

| Service | Hostname in this guide | What it does |
|---|---|---|
| `frontend` | `portal.example.com` | the portal itself, the only address people type |
| `authn` | `authn.example.com` | sign-in |
| `snowplow` | `snowplow.example.com` | the content of the pages |
| `krateo-sse-proxy` | `krateo-sse-proxy.example.com` | live events |

All four must be reachable from your users' browsers. Nothing else in Krateo's default installation needs an address outside the cluster.

## Before you start

Krateo uses three things that you bring:

- **A Gateway API controller** of your choice, with its `GatewayClass`. This command shows the name you need, under `NAME`:

  ```sh
  kubectl get gatewayclass
  ```

- **[cert-manager](https://cert-manager.io/docs/)** and an issuer that may issue certificates for your domain. This guide uses a `ClusterIssuer` named `my-issuer`.
- **Your domain**, and the right to add DNS records to it.

The Gateway also needs an address. On a managed cluster, the load balancer of your provider gives it one. On your own hardware, something like MetalLB does.

## 1. Set the values

In `krateo-values.yaml`, the values file of your installation, replace the `exposure` section:

```yaml
exposure:
  type: Gateway
  gatewayRef:
    name: krateo-gateway
    namespace: krateo-system
  baseDomain: example.com
  hosts:
    frontend: portal.example.com
  edge:
    enabled: true
    gatewayClassName: my-gateway-class
    certificate:
      issuerRef:
        name: my-issuer
        kind: ClusterIssuer
```

`baseDomain` gives every service the name `<service>.example.com`, and `hosts` replaces one of them. With `edge.enabled`, Krateo creates the Gateway and the certificate and keeps them in step with the services.

If your file also sets addresses under `componentValues.frontend.config`, as the quickstart's does, set each of them to `null`. They would win over the new ones.

Apply it:

```sh
VERSION=$(helm list -n krateo-system -f '^installer$' -o json | sed -E 's/.*"chart":"installer-([^"]+)".*/\1/')
helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
  --version $VERSION --namespace krateo-system --timeout 30m \
  -f krateo-values.yaml
```

:::warning
From now on the old addresses stop working: the four services are only reachable through the Gateway. Do this when nobody needs the portal, and finish the next two steps right away.
:::

## 2. Check the Gateway and the certificate

Wait until both are ready:

```sh
until kubectl get gateway/krateo-gateway certificate/krateo-edge-tls -n krateo-system 2>/dev/null; do sleep 5; done
kubectl wait gateway/krateo-gateway -n krateo-system --for=condition=Programmed --timeout=10m
kubectl wait certificate/krateo-edge-tls -n krateo-system --for=condition=Ready --timeout=10m
```

An issuer that checks your domain over HTTP needs the DNS records first. In that case, do step 3 before you wait for the certificate.

## 3. Create the DNS records

Print the Gateway's address:

```sh
kubectl get gateway krateo-gateway -n krateo-system -o jsonpath='{.status.addresses[0].value}{"\n"}'
```

Point all four hostnames to it. This prints them:

```sh
kubectl get httproutes -n krateo-system -l krateo.io/exposed-component \
  -o jsonpath='{range .items[*]}{.spec.hostnames[0]}{"\n"}{end}' | sort -u
```

If the address can change, keep the records up to date automatically: [external-dns](https://kubernetes-sigs.github.io/external-dns/) reads the names from the Gateway's routes and works with many DNS providers.

## 4. Open the portal

Open `https://portal.example.com` and sign in. A minute or two after the Gateway is ready, Krateo also adds the redirects: whoever types `http://` is then sent to `https://`.

## What Krateo created

```sh
kubectl get gateway,certificate,httproute -n krateo-system
```

- **One Gateway** with a listener for port 80 and one HTTPS listener for each hostname.
- **One certificate** for all hostnames, in the Secret `krateo-edge-tls`. cert-manager renews it.
- **Two routes for each service:** one leads to the service, the other, with `-http` in its name, sends plain HTTP to HTTPS.

If you switch on a feature with a public address of its own, Krateo adds its listener, its route and its name in the certificate. You only add the DNS record.

:::note
Change these resources through the values file, not by hand: Krateo sets them back. The Gateway and the certificate stay when you uninstall Krateo, so that an accident doesn't take your address away.
:::

## Use a Gateway you manage yourself

Set `edge.enabled` to `false`, and put the name of your Gateway into `gatewayRef`. Krateo then creates only the routes. Your Gateway needs an HTTPS listener with exactly the hostname of each service, or people get no redirect from `http://`. If it's in another namespace, its listeners must allow routes from `krateo-system`.

## If it doesn't work

| What you see | Reason | What to do |
|---|---|---|
| No routes at all | the Gateway API isn't installed, or `gatewayRef.name` or the hostnames are missing | install the controller, or complete the values. Krateo reports no error for this |
| The Gateway isn't `Programmed` | the controller has no address for it, or doesn't know the class | read `kubectl describe gateway krateo-gateway -n krateo-system` |
| The certificate isn't `Ready` | the issuer can't check your domain | read `kubectl describe certificate krateo-edge-tls -n krateo-system` |
| The portal opens, but sign-in fails | the browser can't reach `authn.example.com` or doesn't trust its certificate | open that address in the browser: you see why |

## Next steps

- [Encrypt the connections to Krateo](./encrypt-connections-to-krateo.md): TLS versions, and HTTPS only for browsers
- [Change a component's values safely](./change-a-component-s-values-safely.md)
- [Install for production](../01-get-started/install-for-production.md) compares the other ways to reach the portal.
