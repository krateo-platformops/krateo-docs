---
title: Extras, pagination, errors and caching
description: Pass values to a RESTAction when you call it, return data page by page, handle failed calls, use snowplow's jq functions, and know what gets cached.
sidebar_position: 2
type: how-to
---

## Extras: values passed with each call

A RESTAction often needs a value that only the caller knows, such as the namespace selected on a page or the name of a row. Pass it as **extras**: a JSON object on the call. Portal pages pass extras for you, from the page's address or from the row a person clicked. See [Add a page to the portal](../../04-portal-pages/add-a-page-to-the-portal.md).

Each key of the extras becomes a value the RESTAction can read:

```yaml
spec:
  api:
  - name: games
    path: ${ "/apis/composition.krateo.io/v1-0-0/namespaces/" + (.namespace // "demo-system") + "/goldenpaths" }
```

Called with `extras={"namespace":"team-a"}`, this lists the games of `team-a`. Without extras, it falls back to `demo-system`. Snowplow also runs RESTActions in the background without any extras, so give each value a default with `//`, as above.

Where extras appear:

- **In `${ }` templates and in `spec.filter`**, as top-level keys: `.namespace`.
- **In a stage's `filter`**, under `.extras`: `.extras.namespace`. The stage's own response is under its name, next to it.

An extras key can't have the name of a stage, of an `errorKey` or `slice`. Snowplow refuses such a call with `400`, so that a caller can't replace the result of a stage.

## Pagination

A long list can be returned page by page. The caller adds `page` and `perPage` to the call. The RESTAction then sees `.slice`, with `page`, `perPage` and `offset` (the number of items before this page).

The RESTAction picks the page and says whether there is more, under `slice.continue` in its result:

```yaml
spec:
  api:
  - name: games
    path: /apis/composition.krateo.io/v1-0-0/namespaces/demo-system/goldenpaths
    filter: '[.games.items[] | .metadata.name]'
  filter: >-
    (.games // []) as $all
    | (.slice.offset // 0) as $o
    | (.slice.perPage // ($all | length)) as $pp
    | {items: $all[$o:$o + $pp], slice: {continue: (($o + $pp) < ($all | length))}}
```

An API that pages with a continuation token returns `slice.cursor` instead of `slice.continue`: there is more while the cursor isn't empty. A RESTAction that returns neither is treated as a single page.

A call without `page` and `perPage` gets no `.slice`, so the filter above returns the whole list.

## Errors

When a call fails, snowplow records the error and goes on with the other stages. The error goes under the stage's `errorKey`, `error` if you don't set one. It holds the status the API returned, with its HTTP code, reason and message. Give each stage its own `errorKey`, so that the page can tell which call failed:

```yaml
- name: games
  path: /apis/composition.krateo.io/v1-0-0/namespaces/demo-system/goldenpaths
  errorKey: gamesError
  continueOnError: true
```

`continueOnError` decides what the whole answer is when a stage fails and `spec.filter` has nothing to return because of it:

| | `spec.filter` returns a value | `spec.filter` returns nothing or fails |
|---|---|---|
| A stage **without** `continueOnError` failed | `200`, with the error under its `errorKey` | The failed stage's status, such as `404` or `403` |
| No such stage failed | `200` | `200` with `status: null` if nothing was returned; `500` if the filter failed |

So set `continueOnError: true` on stages whose failure the page can handle, for example by showing an empty list, and leave it off where a failure should make the whole answer fail.

For write stages, a stage whose `dependsOn` stage failed isn't sent. Set `continueOnError: true` on the write stage itself to send it anyway.

### The stage-outcome header

Every answer carries the header `X-Snowplow-Stage-Outcomes`. It lists, as JSON, each stage that didn't succeed, with a reason:

```
[{"name":"games","ok":false,"reason":"Forbidden"}]
```

`[]` means every stage succeeded. Reasons include `Forbidden`, `NotFound`, `Unauthorized`, `Timeout`, `Error` and `Skipped` (a write not sent because its dependency failed). Check this header when you call a RESTAction from a script: the HTTP status stays `200` when a stage with `continueOnError` fails.

## jq functions snowplow adds

Every jq expression in a RESTAction (filters, iterators and `${ }` templates) can use these, as can widget expressions:

- **`sha256`** turns a string into its SHA-256 hash, in hexadecimal.
- **The `health` module** turns the many ways services report health (`Healthy`, `running`, `GREEN`, `CrashLoopBackOff`, `true`) into four values: `OK`, `Warning`, `Critical` and `Unknown`. Load it with `include "health";` at the start of a filter. It has `normalize_health`, `worst_health`, `health_summary`, `health_rollup`, and `usage_pct`, `usage_health` and `usage_summary` for used against available capacity.
- **The `quantity` module** turns Kubernetes quantities such as `100m`, `4817987n` or `71192Ki` into numbers, so you can add, compare and chart them. Load it with `include "quantity";`. It has `quantity`, `millicores`, `bytes`, `sum_quantities`, `utilization_pct` and `provisioning_verdict`. A value it can't read becomes `null`, never `0`.

For example, this filter sums the CPU requests of a namespace's pods in millicores:

```yaml
- name: pods
  path: /api/v1/namespaces/demo-system/pods
  filter: >-
    include "quantity";
    [.pods.items[].spec.containers[].resources.requests.cpu // empty] | map(millicores) | add
```

## What gets cached

Snowplow keeps the answers of RESTActions in a cache and keeps them up to date. When a Kubernetes object that a RESTAction read changes, snowplow runs the RESTAction again in the background, and open portal pages fetch the new answer. Pages load fast, and you don't need to tune anything for most RESTActions.

Some answers are never cached, so each call runs the RESTAction again:

- **A RESTAction with a write stage.** Writes run only when someone calls; see [Read stages and write stages](../write-a-restaction.md#read-stages-and-write-stages).
- **An answer that used an external API.** Snowplow can't know when another system's data changes.
- **An error answer.**

A widget can allow its external data to be cached for a short time, with the annotation `krateo.io/external-cache-ttl-seconds`. The value is a number of seconds, at most 120. It applies only when every external call of the widget's RESTAction used an endpoint with its own credentials, not `exportJwt`, so that the answer is the same for everyone. Use it for data that changes slowly, such as a list of versions:

```yaml
metadata:
  annotations:
    krateo.io/external-cache-ttl-seconds: "60"
```

How the cache works is described in [How snowplow serves the portal](../../07-under-the-hood/how-snowplow-serves-the-portal.md).

## Next steps

- [Test a RESTAction](./test-a-restaction.md)
