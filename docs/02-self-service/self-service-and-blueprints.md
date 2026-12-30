---
title: Self-service and blueprints
description: How a platform team offers services, and how people order, change and remove them without a ticket.
sidebar_position: 8
type: explanation
capability: '1.1'
---

With Krateo, a platform team offers services that other people order themselves. The platform team decides once what a service looks like. After that, a developer fills in a form, and Krateo builds the service and keeps it running.

Three words describe this:

| Word | What it is | In the [Quickstart](../01-get-started/quickstart.md) |
|---|---|---|
| **Blueprint** | A service that you offer. It's a Helm chart, with a schema that says what people can choose. | `golden-path` |
| **Composition** | One order of a blueprint | `my-game` |
| **Portal** | Where people find blueprints, order them and look after their compositions | |

## From a chart to a form

You don't build forms. Krateo reads the chart's `values.schema.json` and does two things with it:

- **It creates a new Kubernetes kind,** so that Kubernetes itself checks each order. An order that breaks a rule of the schema is refused.
- **The portal shows the form,** with a field for each value, the defaults filled in and the allowed values to choose from.

So the schema is where you decide how much freedom people get. [Write a chart for Krateo](./01-blueprints/write-a-chart-for-krateo.md) shows how.

## The way of an order

1. **The platform team publishes a blueprint.** It names the chart and its version, and Krateo starts a controller for it.
2. **A developer orders it,** in the portal or with `kubectl`. Both create the same resource: a composition.
3. **Krateo installs the chart** with the values of the order, and reports when everything is healthy.
4. **Krateo keeps it that way.** If somebody changes or deletes a part of it by hand, Krateo puts it back.
5. **The developer changes or deletes the composition** when they need to. Krateo updates or removes everything that belongs to it.

Because a composition is a Kubernetes resource, orders can also come from Git: put the composition in a repository, and let your GitOps tool apply it.

## Who may order what

Krateo has no permission system of its own. Whether somebody can order a blueprint depends on their Kubernetes rights: they need the right to create resources of that blueprint's kind in the namespace.

[Tenants and isolation](../04-tenancy/tenants-and-isolation.md) shows how to give each team or customer a namespace, a quota and the blueprints they may order.

## New versions

A blueprint is a chart, so it has versions. When you publish a new one, you decide whether existing compositions move to it by themselves, one by one after your approval, or not at all. See [Blueprint versions and upgrades](./01-blueprints/blueprint-versions-and-upgrades.md).

## Next steps

- **Try it:** the [Quickstart](../01-get-started/quickstart.md) goes the whole way with one blueprint.
- **Offer a service of your own:** [Write a chart for Krateo](./01-blueprints/write-a-chart-for-krateo.md), then [Publish a blueprint](./01-blueprints/publish-a-blueprint.md).
- **Understand an order in detail:** [How compositions work](./02-compositions/how-compositions-work.md).
- **Build pages for your portal:** [Build a portal page](./03-portal-pages/build-a-portal-page.md).
