---
title: Networking, ingress and certificates
description: Traffic enters through a Gateway API gateway, certificates are issued and renewed automatically, and DNS records are kept in step with the gateway.
sidebar_position: 4
type: explanation
status: draft
capability: '7.3'
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Traffic enters through a Gateway API gateway, certificates are issued and renewed automatically, and DNS records are kept in step with the gateway. An internal certificate authority bundle is distributed to workloads.

## Components

gateway-api-crds, agentgateway, cert-manager, cert-manager-issuers, external-dns, trust-manager, internal-ca-bundle.
