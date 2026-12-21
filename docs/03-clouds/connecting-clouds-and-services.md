---
title: Connecting clouds and services
description: Any API described by an OpenAPI document becomes Kubernetes resources through a generated provider, so a cloud or SaaS service can be offered as a blueprint without writing a controller..
sidebar_position: 2
type: explanation
status: draft
capability: '2.1'
audience: [eval, plat, sre, sec, fin]
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Any API described by an OpenAPI document becomes Kubernetes resources through a generated provider, so a cloud or SaaS service can be offered as a blueprint without writing a controller.

## Components

The generated-provider toolchain:

- [oasgen-provider](/components/clouds/oasgen-provider): generates a kind and a controller from an OpenAPI document
- rest-dynamic-controller: the controller it runs for each generated kind
- [core-provider](/components/self-service/core-provider): turns blueprints that use those kinds into services

Providers built with it are listed in the [component catalog](/components#clouds-and-services). Each one is a repo named `*-provider-kog` or `*-operator-kog`.
