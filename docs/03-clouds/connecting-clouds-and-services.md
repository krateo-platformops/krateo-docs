---
title: Connecting clouds and services
description: Any API described by an OpenAPI document becomes Kubernetes resources through a generated provider, so a cloud or SaaS service can be offered as a blueprint without writing a controller..
sidebar_position: 2
type: explanation
status: draft
capability: '2.1'
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Any API described by an OpenAPI document becomes Kubernetes resources through a generated provider, so a cloud or SaaS service can be offered as a blueprint without writing a controller.

## Components

oasgen-provider, rest-dynamic-controller, core-provider, and the *-provider-kog and *-operator-kog repos in krateo-blueprints, for example github-provider-kog, keycloak-provider-kog, azuredevops-provider-kog, arubacloud-provider-kog. Cloud blueprints: gke-cluster, gcp-compute-instance, and the Google Config Connector charts krateo-gcp-configconnector and krateo-gcp-configconnector-crds.
