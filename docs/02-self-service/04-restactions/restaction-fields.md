---
title: Fields of a RESTAction
description: Every field of a RESTAction, and where this chapter explains it.
sidebar_position: 7
type: reference
---

This page lists every field. The links lead to the page that explains a field with an example.

## spec

| Field | What it does |
|---|---|
| `api` | The list of calls |
| `filter` | The [final filter](./write-a-restaction.md#shape-the-whole-result): a jq expression that runs once, after all the calls, and shapes the whole result |

## A call

Each entry of `spec.api` is one call. Snowplow's messages call it a stage.

| Field | What it does |
|---|---|
| `name` | The call's name, and the name of its result. Required. |
| `path` | The path to call, with its query |
| `verb` | The HTTP method. `GET` by default. |
| `headers` | A list of headers, each as `"Name: value"` |
| `payload` | The body of the request |
| `filter` | A jq expression that shapes the call's result |
| `dependsOn` | `name` is the call to [wait for](./chain-calls.md#use-a-result-in-the-next-call). `iterator` is a list: the call [runs once for each item](./chain-calls.md#run-a-call-once-for-each-item). |
| `resolve` | With `true`, runs the [RESTAction](./chain-calls.md#run-another-restaction) that `path` points to |
| `endpointRef` | The `name` and `namespace` of the [endpoint](./call-an-external-api.md) to call. Without it, the call goes to the Kubernetes API. |
| `exportJwt` | With `true`, sends [the user's token](./advanced/use-the-users-identity.md#send-the-users-token-exportjwt) to the endpoint, instead of the endpoint's credentials |
| `errorKey` | The name for the [error](./handle-failed-calls.md#find-the-error-in-the-result) if the call fails. `error` by default. |
| `continueOnError` | With `true`, the RESTAction can [do without this call](./handle-failed-calls.md#continueonerror) |
| `userAccessFilter` | Keeps only the items that [the user may see](./who-sees-what.md#list-what-the-user-may-see-useraccessfilter) |
| `access` | Asks [what the user may do](./advanced/use-the-users-identity.md#ask-what-the-user-may-do-access), instead of making a call |

`path`, `payload` and each entry of `headers` can be a [jq expression](./chain-calls.md#use-a-result-in-the-next-call) between `${` and `}`. Text outside the braces doesn't work, so put it inside, in quotes. For a header with the name of a game:

- Right: `${ "X-Game: " + .name }`
- Wrong: `X-Game: ${ .name }`

## userAccessFilter

| Field | What it does |
|---|---|
| `verb` | The permission to check for each item, such as `get`. Required. |
| `group` | The API group to check. `""` is the core group. Required. |
| `resource` | The resource to check, in the plural, such as `goldenpaths` |
| `resourcesFrom` | Instead of `resource`: a jq expression that returns a list of resources, for when you don't know them in advance |
| `namespaceFrom` | A jq expression that finds the namespace in an item. `.metadata.namespace` by default. |
| `nameFrom` | A jq expression that finds the name in an item. `.metadata.name` by default. |

## access

| Field | What it does |
|---|---|
| `verb` | The permission to ask about, such as `delete`. Required. |
| `resource` | The resource, in the plural. Required. |
| `group` | The API group. Leave it out for the core group. |
| `namespace` | The namespace. Without it, the question is about the whole cluster. |
| `name` | One object, for `get`, `update`, `patch` and `delete` |
