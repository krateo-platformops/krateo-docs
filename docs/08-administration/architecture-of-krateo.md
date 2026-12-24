---
title: Architecture of Krateo
description: The components of a default installation, what each one does, and which of them talk to each other.
sidebar_position: 5
type: explanation
---

Krateo is a set of components that run in one Kubernetes cluster, by default in the namespace `krateo-system`. There is no central Krateo server. The components work together through the Kubernetes API: one writes a resource, another one reacts to it.

[How Krateo works](../01-get-started/how-krateo-works.md) explains the idea behind it. This page shows the parts.

## The platform map

```mermaid
flowchart TB
  person(["Person with a browser"]) --> frontend
  person --> authn
  person --> snowplow
  person --> sse[sse-proxy]
  tools(["kubectl, Git, scripts"]) --> api

  subgraph portal [Portal]
    frontend
    authn
    snowplow
    sse
  end

  authn --> api
  snowplow --> api[(Kubernetes API)]

  subgraph engine [Blueprints and compositions]
    core[core-provider] --> cdc[composition controllers]
    cdc --> inspector[chart-inspector]
  end

  subgraph clouds [Clouds and services]
    oasgen[oasgen-provider] --> rest[provider controllers]
  end

  core --> api
  cdc --> api
  oasgen --> api
  rest --> api
  rest --> cloud(["Cloud and SaaS APIs"])

  subgraph obs [Observability]
    collectors[OpenTelemetry collectors] --> store[(ClickHouse)]
  end
  sse --> store
  collectors --> api
```

An arrow means "calls". What the components create, change or delete in the cluster goes through the Kubernetes API, so your permissions and policies apply to all of it.

## The portal

| Component | What it does |
|---|---|
| [frontend](/components/self-service/frontend) | Serves the portal as a web app. It contains no pages of its own: it draws the widgets it finds in the cluster. |
| [authn](/components/security/authn) | Signs people in, with a password or with your identity provider, and gives each one a Kubernetes identity. |
| [snowplow](/components/self-service/snowplow) | Reads widgets and RESTActions from the cluster, fills them with data and returns them ready to draw. It also tells open pages when something they show has changed. |
| sse-proxy | Sends the cluster's events to open pages, for the bell and the event lists. It reads them from the observability store. |

When somebody opens a page, the browser loads the app from `frontend` once. After that it talks to `snowplow` for every widget, and to `authn` only to sign in. This is why the browser must be able to reach all four addresses, not only the portal's.

`frontend` holds no data and no rights. What a person may see and do in the cluster is decided by Kubernetes RBAC.

## Blueprints and compositions

| Component | What it does |
|---|---|
| [core-provider](/components/self-service/core-provider) | Turns each CompositionDefinition into a new kind of resource, and starts a controller for it. |
| Composition controllers | Install, change and remove the Helm releases of the compositions. |
| chart-inspector | Tells a controller which resources a chart will touch, so that the controller gets the permissions for exactly those. |

There is one controller for each version of a blueprint. The controllers of Krateo's own components share a few pods, to save resources: they are called `cdc-pool-…`.

## Clouds and services

| Component | What it does |
|---|---|
| [oasgen-provider](/components/clouds/oasgen-provider) | Generates kinds and a controller from the OpenAPI document of a service. |
| Provider controllers | Create, compare and repair the resources at the cloud or service. |

Providers that you install yourself, such as a cloud vendor's own operator, stand next to these. Krateo works with them in the same way. See [How Krateo connects to a cloud](../03-clouds/how-krateo-connects-to-a-cloud.md).

## Observability

| Component | What it does |
|---|---|
| OpenTelemetry collectors | Gather logs, metrics, traces and Kubernetes events, on every node and from Krateo's components. |
| ClickHouse | Stores them. The portal's pages about events, logs and alerts read from there. |
| Alert and incident controllers | Turn alerts into resources, so that they can be handled like everything else in the cluster. |

## The installer

The [installer](./the-installer-resource.md) is itself a composition. It creates a CompositionDefinition and a composition for every component, in the right order, and keeps them at the versions it was released with. [Kyverno](https://kyverno.io/), which checks policies, is installed with them.

## What is stored where

- **In the Kubernetes API:** blueprints, compositions, pages, forms, roles and the state of cloud resources. If you can restore the cluster's resources, you have the platform's configuration.
- **In volumes:** logs, metrics, traces and the history of events, in ClickHouse. Its web interface keeps its settings in MongoDB.
- **At the cloud:** the resources themselves.

The portal's components and the controllers have no volumes. After a restart, they read everything again from the Kubernetes API.

## Look at each part

Each component has a page in the [component catalog](/components), with its version, its kinds and its settings. For the components that publish a diagram, the page shows what runs in it and what it talks to.
