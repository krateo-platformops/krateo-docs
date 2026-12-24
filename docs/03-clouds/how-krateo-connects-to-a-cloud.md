---
title: How Krateo connects to a cloud
description: Everything outside the cluster is a Kubernetes resource with a controller behind it. Where those controllers come from, and how Krateo generates one from an OpenAPI document.
sidebar_position: 5
type: explanation
---

Krateo has no built-in list of clouds. A virtual machine, a DNS record or a repository is a Kubernetes resource, and a controller in the cluster makes the real thing match it. Connecting a cloud means having a controller for the things you want to use there.

## Where controllers come from

There are three sources, and one blueprint can mix them:

| The service has | What to use |
|---|---|
| A Kubernetes operator from its vendor or a community | That operator. Krateo works with any controller, such as AWS Controllers for Kubernetes, Azure Service Operator or OpenStack Resource Controller. |
| A REST API with an OpenAPI document | A controller that Krateo generates from the document. You write no code. |
| Neither, or an API that needs real logic | A controller you write in Go with Krateo's provider library. See [Build a provider in 15 minutes](./build-a-provider-in-15-minutes.md). |

The rest of this page is about the second row.

## From an OpenAPI document to a kind and a controller

You describe the service with a **RestDefinition**. It names the OpenAPI document, the kind you want, and which request creates, reads, changes and deletes one object. Krateo's component oasgen-provider does the rest:

```mermaid
flowchart LR
  oas["OpenAPI<br/>document"] --> rd[RestDefinition]
  rd --> crd["New kind<br/>(CRD)"]
  rd --> ctl["Controller<br/>for that kind"]
  crd --> res[Resource]
  res --> ctl
  ctl <--> api["The service's<br/>REST API"]
```

1. **It generates the kind.** The fields of its `spec` come from the body of the create request in the document, with types, descriptions and required fields. Kubernetes then rejects a missing field or a value of the wrong type before anything is sent to the cloud.
2. **It generates a configuration kind**, such as `BucketConfiguration` for `Bucket`, if the API needs credentials or fixed parameters.
3. **It starts a controller** for the new kind. Each RestDefinition has its own, so an API that misbehaves slows down only its own resources.

[Manage any REST API](./manage-any-rest-api.md) does all of this step by step with a small practice cloud.

## What the controller does

For every resource, and again every 3 minutes by default, the controller asks the API for the object and compares it with the `spec`:

- **It isn't there:** the controller creates it.
- **It's different:** the controller changes it back to what the `spec` says.
- **It matches:** the resource is `Ready`.
- **The resource is being deleted:** the controller deletes the object first, and only then lets the resource go.

Somebody who changes the object in the cloud's own console therefore sees the change undone at the next comparison. To change something for good, change the resource.

## Finding an object by name

Most clouds choose an object's ID themselves, so a new resource can't know it. That is what the `findby` action is for: it searches the API's list for an object whose `identifiers`, usually the name, match the `spec`. After that, the controller keeps the ID in the resource's `status` and reads the object directly.

It also means that Krateo **adopts what already exists**. If the list has an object with the same name, the controller takes it over instead of creating a second one, and from then on makes it match the `spec`. This is useful for bringing existing objects under Krateo, and a reason for care:

- Before you create a resource for an existing object, make its `spec` match the object, or the controller changes the object.
- Deleting the resource later deletes the adopted object too.
- Choose `identifiers` that are unique. If two objects can have the same name, add another field and set `identifiersMatchPolicy: AND`, so that all of them must match.

## When an API doesn't fit

Real APIs differ from the simple pattern. A RestDefinition can handle many differences itself:

- the answer uses other names or another structure than the request
- a list comes in pages
- the cloud answers at once and does the work later
- "not found" is something other than a 404
- a request needs fixed headers or query parameters, such as an API version

If one change takes several calls, or the service doesn't speak REST, put a small web service in front of it that offers a plain REST API. Krateo calls that service only for the requests that need it.

A one-time action, such as "erase this disk", has no state to compare, so don't model it as a resource: the controller could run it again. To start a job, such as a pipeline run, there is a separate action, `dispatch`. It sends a token with the request and finds the run again by that token, so each resource starts one run.

## Ready-made providers

A **provider** is a Helm chart with the RestDefinitions and OpenAPI documents for one service. Krateo publishes several, for example for GitHub, Azure DevOps, Aruba Cloud and OpenStack. The [component catalog](/components#clouds-and-services) lists them; their names end in `-provider-kog` or `-operator-kog`.

You install one like any chart, and can make your own the same way: start with the kinds you need, and add more when a blueprint asks for them. There is no need to cover the whole API of a service.

## Next steps

- [Manage any REST API](./manage-any-rest-api.md)
- [Give a provider its credentials](./give-a-provider-its-credentials.md)
- Every field of a RestDefinition: [oasgen-provider](/components/clouds/oasgen-provider)
