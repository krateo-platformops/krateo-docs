---
title: Networking, ingress and certificates
description: Traffic enters through a Gateway API gateway, certificates are issued and renewed automatically, and DNS records are kept in step with the gateway.
sidebar_position: 4
type: explanation
status: draft
capability: '7.3'
audience: [plat, sre]
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Traffic enters through a Gateway API gateway, certificates are issued and renewed automatically, and DNS records are kept in step with the gateway. An internal certificate authority bundle is distributed to workloads.

## Components

- [gateway-api-crds](https://gateway-api.sigs.k8s.io/)
- agentgateway
- [cert-manager](https://cert-manager.io/docs/)
- [cert-manager-issuers](https://cert-manager.io/docs/)
- [external-dns](https://kubernetes-sigs.github.io/external-dns/)
- [trust-manager](https://cert-manager.io/docs/trust/trust-manager/)
- internal-ca-bundle
