---
title: How snowplow serves the portal
description: For the curious, what snowplow does between the browser and the cluster. Identity, permissions, the cache and live refresh.
sidebar_position: 1
type: explanation
sidebar_label: How snowplow serves the portal
---

You don't need this page to build portal pages: [RESTActions](../04-restactions/write-a-restaction.md) and [Portal pages](../03-portal-pages/build-a-portal-page.md) cover everything you write. This page explains what happens behind them.

## A web service in front of the cluster

The portal is a web app that runs in the browser. It never talks to the Kubernetes API server directly. It asks **snowplow**, a web service that runs in `krateo-system`, for everything it shows:

```mermaid
flowchart LR
  browser[Portal in the browser] -->|"/call, with the sign-in token"| snowplow
  snowplow -->|as the signed-in person| api[Kubernetes API server]
  snowplow -->|with an endpoint Secret| ext[Other APIs]
```

Its main endpoint is `/call`. A `GET /call` names a Kubernetes resource:

- For a **widget**, snowplow returns it **resolved**: the data of its RESTAction, its templates evaluated, and its references marked with whether the person may use them.
- For a **RESTAction**, snowplow runs its calls and returns the result in `status`.
- For **any other resource**, snowplow returns the resource itself, without `managedFields` and the last-applied annotation.

`POST`, `PUT`, `PATCH` and `DELETE` on `/call` write a resource, as the person who asked. That's how forms and buttons create and change things.

The other endpoints you're most likely to meet:

| Endpoint | What it's for |
|---|---|
| `/call/read` | Runs a RESTAction sent in the request, without saving it. |
| `/call/dry-run` | Checks a write with the API server without making it. |
| `/list` | Lists the resources of a category in a namespace. |
| `/export` | Exports any list `/call` can return, as CSV, JSON or PDF. |
| `/refreshes` | A live stream that tells the browser when something it shows has changed. |
| `/jq` | Runs a jq expression, with snowplow's functions. |
| `/rbac` | Lists the Kubernetes calls a RESTAction would make. |
| `/capabilities` | Lists optional features this version supports. |
| `/swagger/` | Describes all endpoints. |
| `/health`, `/readyz` | Report whether snowplow is running and ready. |

[Test a RESTAction](../04-restactions/advanced/test-a-restaction.md) shows how to use them.

## Every call runs as a person

Each request for portal data carries the token that authn, Krateo's sign-in service, gave the person when they signed in. Snowplow checks the token's signature with authn's public keys, so it knows who is asking without asking authn each time.

At sign-in, authn also creates a Kubernetes identity for the person: a client certificate whose user is the person's name and whose groups are their groups. When snowplow asks the Kubernetes API on that person's behalf, it uses this identity, and Kubernetes RBAC decides exactly as it would for that person's own `kubectl`. Much of what a page shows comes from snowplow's own copies instead; there, snowplow checks the same RBAC rules itself, as described below.

Snowplow uses its own ServiceAccount to read endpoint Secrets, to keep its cache, and for `userAccessFilter` stages, whose results it filters by the person's rights. Writes always go out with the person's identity or with an endpoint's credentials, never with snowplow's own account.

## Permissions checked in place

A page has many references to check: each widget, each button and each row has a "may this person use it?" question. Asking the API server each time would be slow. Snowplow watches all Roles, ClusterRoles and their bindings, and answers these questions itself, from the same rules the API server would use.

This check covers RBAC only. In a cluster that also authorizes requests with webhooks, the page can show a button as allowed that the API server then refuses, or the other way round. The API server still decides when the action is made, so only the page is less precise.

## The cache

Snowplow keeps three layers of data, so that most pages load without a call to the API server:

1. **Copies of cluster objects.** Snowplow watches the kinds of resources that pages read, and keeps a local copy of them, as Kubernetes controllers do.
2. **Ready answers.** The answers of widgets and RESTActions, ready to send. An answer is stored under the permissions it was made with: people whose access comes from the same RBAC bindings share it, and a person whose bindings change gets a new answer.
3. **Dependencies.** For each answer, snowplow records which objects it read.

When an object changes, snowplow finds the answers that read it and makes them again in the background. Then it tells the browsers that show them, through `/refreshes`, and they fetch the new answer. That's how a page updates by itself when a composition becomes ready.

Snowplow also prepares answers ahead of time. When it starts, and when someone signs in, it walks the portal's pages and computes the answers people are likely to ask for first.

Some answers are never stored: those of RESTActions with write stages, those that used an external API (unless the widget allows a short cache), and those with a failure that can pass, such as a timeout. The background work never sends a write stage: writes happen only when a person asks for them.

The cache can be turned off, with the `CACHE_ENABLED` setting of snowplow. Pages then show the same data with the same permissions, but more slowly, because every request goes to the API server, and they don't update by themselves.

## Where to read more

The [snowplow component page](/components/self-service/snowplow) has snowplow's own documentation, generated from its repository.
