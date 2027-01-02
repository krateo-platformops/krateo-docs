---
title: Encrypt the connections to Krateo
description: Choose the oldest TLS version that Krateo's entrance accepts, tell browsers to use HTTPS only, and check both from outside.
sidebar_position: 11
type: how-to
---

People and programs reach Krateo through one entrance, the Gateway. This guide sets how strictly it encrypts: which TLS versions it accepts, and whether browsers may still try plain HTTP.

## What you have already

If you followed [Networking, ingress and certificates](./networking-ingress-and-certificates.md), Krateo has created:

- **HTTPS for every address,** with one certificate for all of them, which cert-manager renews.
- **A redirect for every address,** so that `http://` leads to `https://`.

The two settings below belong to your gateway, because it ends the encrypted connection. The examples are for [agentgateway](https://agentgateway.dev/), tested with version 1.8.1. Another gateway has settings of its own for the same two things: look for "minimum TLS version" and "response headers" in its documentation.

## Before you start

You need:

- the Gateway `krateo-gateway` from the networking guide, with agentgateway as its controller
- `curl` and [nmap](https://nmap.org/) on a computer outside the cluster

## Set the oldest TLS version

agentgateway accepts TLS 1.2 and 1.3, and no older version. Write the minimum down, so that it doesn't depend on a default:

```sh
kubectl apply -f - <<'EOF'
apiVersion: agentgateway.dev/v1alpha1
kind: AgentgatewayPolicy
metadata:
  name: krateo-tls-minimum
  namespace: krateo-system
spec:
  targetRefs:
    - group: gateway.networking.k8s.io
      kind: Gateway
      name: krateo-gateway
  frontend:
    tls:
      minProtocolVersion: "1.2"
EOF
```

With `"1.3"`, the Gateway refuses TLS 1.2 too. Current browsers can do that. Check your scripts, pipelines and older tools first.

## Tell browsers to use HTTPS only

Without more, a browser that opens an `http://` address sends its first request unencrypted, and only then follows the redirect. With the header `Strict-Transport-Security` (HSTS), a browser remembers after its first visit that this address is HTTPS only.

:::warning
For as long as the browser remembers it, people can't click away a certificate warning on this address. If the certificate expires, they can't get in. So start with one day, and raise it only after a certificate has been renewed once without trouble.
:::

A Gateway can have only one policy with a `transformation` in the `PreRouting` phase. Check first whether one already targets `krateo-gateway`:

```sh
kubectl get agentgatewaypolicies -n krateo-system -o yaml
```

If so, add the `response` part below to that policy instead of creating `krateo-hsts`. If a Helm chart created it, make the change in the chart's values, or the next upgrade removes it.

Otherwise, create the policy:

```sh
kubectl apply -f - <<'EOF'
apiVersion: agentgateway.dev/v1alpha1
kind: AgentgatewayPolicy
metadata:
  name: krateo-hsts
  namespace: krateo-system
spec:
  targetRefs:
    - group: gateway.networking.k8s.io
      kind: Gateway
      name: krateo-gateway
  traffic:
    phase: PreRouting
    transformation:
      response:
        set:
          - name: strict-transport-security
            value: "request.scheme == 'https' ? 'max-age=86400' : null"
EOF
```

`max-age` is the time in seconds, and `86400` is one day. The rule holds for each address on its own, not for other names under your domain. Later, you can raise it, for example to `31536000` for a year.

## Check it from outside

1. Ask which versions the entrance accepts:

   ```sh
   nmap -Pn -p 443 --script ssl-enum-ciphers portal.example.com | grep -E 'TLSv|SSLv'
   ```

   ```text
   |   TLSv1.2:
   |   TLSv1.3:
   ```

2. Look at the header on each of your addresses:

   ```sh
   for host in portal authn snowplow krateo-sse-proxy; do
     echo "$host: $(curl -sS -o /dev/null -D - https://$host.example.com/ | grep -i '^strict-transport-security')"
   done
   ```

   Each line ends with `strict-transport-security: max-age=86400`.

3. Check the redirect. It prints `301` and the address with `https://`:

   ```sh
   curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' http://portal.example.com/
   ```

4. See until when the certificate is valid, and when cert-manager renews it:

   ```sh
   kubectl get certificate krateo-edge-tls -n krateo-system \
     -o jsonpath='{.status.notAfter} {.status.renewalTime}{"\n"}'
   ```

Repeat these checks after you change the gateway or its version.

## Go back

- **TLS version:** change `minProtocolVersion`, or delete the policy `krateo-tls-minimum`. This counts for new connections at once.
- **HTTPS only:** don't delete the policy right away, because browsers keep what they remember until the time is over. In the policy, replace `max-age=86400` with `max-age=0` and keep the rest of the expression:

  ```yaml
  value: "request.scheme == 'https' ? 'max-age=0' : null"
  ```

  Each browser then forgets the rule at its next visit. Delete the policy only once the old `max-age` has passed, because a browser that hasn't come back still remembers it.

## Next steps

- [Networking, ingress and certificates](./networking-ingress-and-certificates.md): addresses, DNS and the certificate
- [Install for production](../01-get-started/install-for-production.md)
