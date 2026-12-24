---
title: Connecting clouds and services
description: Offer services from any cloud, data center or SaaS product in one catalog, with operators that already exist or controllers that Krateo generates from an API description.
sidebar_position: 2
type: explanation
capability: '2.1'
---

A team that orders an application often needs more than the application: a repository, a database, a virtual machine, a DNS name. These live in different places, each with its own console, login and tool. Krateo brings them into one catalog. Teams order a service, and don't have to know which clouds are behind it.

## One model for everything

Whatever is outside the cluster appears inside it as a Kubernetes resource, with a controller that makes the real thing match. This gives every service the same handling, wherever it runs:

- **Ordering:** a blueprint can put resources from several clouds and products into one order, with one form.
- **Permissions:** Kubernetes RBAC decides who may order, change and delete.
- **Repair:** if somebody changes the real thing by hand, the controller notices and changes it back.
- **Health:** the order shows as ready when all its parts are, also those outside the cluster.
- **Clean-up:** deleting the order deletes everything it created.

## Three ways to connect a service

| | Use it when | Effort |
|---|---|---|
| **An existing operator** | The cloud's vendor or a community already offers one | Install it, and use its resources in your blueprints |
| **A generated provider** | The service has a REST API with an OpenAPI document | Describe which request does what, in YAML |
| **A provider of your own** | The service has no REST API, or needs special logic | Write four methods in Go |

You can mix them freely, also within one blueprint. [How Krateo connects to a cloud](./how-krateo-connects-to-a-cloud.md) explains how each works and how to choose.

## What your infrastructure and accounts must provide

Krateo works with the clouds you already have. It needs an account in each service, with the rights to manage what your blueprints create, and network access from the cluster to the service's API. What a service can do, how fast it is and what it costs stays with its provider.

## Start here

- Try it without any account: [Manage any REST API](./manage-any-rest-api.md) connects a small practice cloud in about 15 minutes.
- Connect a real one: look in the [component catalog](/components#clouds-and-services) for a ready-made provider, then [give it its credentials](./give-a-provider-its-credentials.md).
- Offer your own private cloud: [OpenStack as a service](./openstack-as-a-service.md).

## Components

- [oasgen-provider](/components/clouds/oasgen-provider): generates a kind and a controller from an OpenAPI document
- [provider-runtime](/components/clouds/provider-runtime): the Go library for providers you write yourself
- [core-provider](/components/self-service/core-provider): turns the blueprints that use these resources into services
