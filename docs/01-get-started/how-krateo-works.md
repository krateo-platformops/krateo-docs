---
title: How Krateo works
description: Everything in Krateo is a Kubernetes custom resource. What that means, and how a Helm chart becomes a service that teams order.
sidebar_position: 4
type: explanation
---

The [quickstart](./quickstart.md) shows the whole model in small. You registered a Helm chart, Krateo turned it into a new kind of Kubernetes resource, and creating one of those resources installed and ran the app. This page explains what happened, and how the rest of Krateo builds on the same idea.

## Everything is a Kubernetes custom resource

Krateo extends Kubernetes with its own kinds of resource, and keeps all its state in the cluster as custom resources: the services teams order, the blueprints they come from, the portal's pages and forms, the resources created on clouds, and Krateo's own components. Four things follow from that.

- **Every change goes through the Kubernetes API server.** Whether you click in the portal, run `kubectl`, sync from Git with Argo CD or Flux, or call the API from a script, the change reaches the API server exactly as a `kubectl` command would. The same validation, controllers and permissions apply.
- **Kubernetes RBAC is the single authority.** Signing in gives each person a Kubernetes identity, and the portal reads and writes with that identity. A user sees and does in the portal exactly what RBAC allows them with `kubectl`.
- **Controllers make what you declare happen, and keep it that way.** Each of these resources describes something that should exist, such as a running app, a repository or a portal page. A controller creates it, and puts it back when it drifts.
- **You use the Kubernetes tools you already know.** `kubectl get`, `describe` and `explain` show Krateo's resources, their events say what happened to them, and the Kubernetes audit log records who changed them.

## From a blueprint to a running service

A service starts as a blueprint and ends as running workloads and cloud resources:

```mermaid
flowchart LR
  chart["Blueprint<br/>(Helm chart)"] --> cd[CompositionDefinition]
  cd --> kind["New kind<br/>(CRD)"]
  kind --> comp[Composition]
  comp --> release[Helm release]
  release --> res["Workloads and<br/>cloud resources"]
```

1. **A platform team writes a blueprint**: a Helm chart whose `values.schema.json` describes what users can set.
2. **A CompositionDefinition registers it.** core-provider reads the schema, generates a CRD for a new kind, such as `GoldenPath`, and starts a controller for that kind.
3. **A team orders the service** by creating a resource of the new kind, called a composition. They fill in a portal form, built from the same schema, or apply it with `kubectl`. The composition's `spec` holds the chart's values.
4. **The controller installs the chart** as a Helm release, with the `spec` as its values, and keeps the release reconciled with the composition. Changing the `spec` upgrades the release, and deleting the composition uninstalls it. The composition's `Ready` condition reports the health of what the chart created.
5. **The chart can create anything, on any cloud.** A chart can hold plain Kubernetes workloads, like the game in the quickstart, or resources that a controller turns into something outside the cluster: a virtual machine, a database, a network or a repository, on any public or private cloud or SaaS service. Krateo works with the controllers that already exist, such as AWS Controllers for Kubernetes or Google Config Connector. For a service that has none, you can have Krateo generate one: describe the service's API to Krateo with its OpenAPI document, and Krateo creates the resource kinds and a controller for them.

Krateo installs itself the same way: the installer registers each of Krateo's components with a CompositionDefinition, and `kubectl get compositiondefinitions -n krateo-system` lists them.
