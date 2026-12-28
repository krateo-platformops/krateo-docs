---
title: Extras, pagination, errors and caching
description: Pass values to a RESTAction when you call it, return data page by page, handle failed calls, use snowplow's jq functions, and know what gets cached.
sidebar_position: 2
type: how-to
---

The examples use the `restaction` helper function from [Write a RESTAction](../write-a-restaction.md#before-you-start).

## Extras: the inputs of a RESTAction

The RESTActions so far take no input: each call returns the same data. Think of a RESTAction as a function in a programming language. Often it needs parameters, such as the namespace selected on a page or the name of the row a person clicked. Those parameters are **extras**: a JSON object sent with the call. Portal pages send extras for you, from the page's address or from the row a person clicked. See [Add a page to the portal](../../04-portal-pages/add-a-page-to-the-portal.md).

Each key of the extras becomes a value the RESTAction can read. This RESTAction returns one game, the one named by the extra `name`. The highlighted text shows where `name` is sent, with the call, and where it's read, in the stage's `path`:

export const extrasExample = [`kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: game
  namespace: demo-system
spec:
  api:
  - name: game
    path: \${ "/apis/composition.krateo.io/v1-0-0/namespaces/demo-system/goldenpaths/" + (`, ` // "my-game") }
    filter: '{name: .game.metadata.name, company: .game.spec.company.name, pet: .game.spec.office.pet}'
  filter: '.game'
EOF
restaction game admin '{"`, `":"second-game"}'`];

<pre className="code-with-marks"><code>{extrasExample[0]}<mark>.name</mark>{extrasExample[1]}<mark>name</mark>{extrasExample[2]}</code></pre>


```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: []
{
  "company": "Sunny Feet",
  "name": "second-game",
  "pet": "cat"
}
```

Without extras, `restaction game` returns `my-game`: `//` gives `.name` a default. Snowplow also runs RESTActions in the background, without any extras, to keep its cache fresh, so give each value a default like this.

An extras key can't have the name of a stage, of an `errorKey` or `slice`. Snowplow refuses such a call with `400`, so that a caller can't replace the result of a stage. `restaction game admin '{"game":"x"}'` is refused, because `game` is the name of a stage.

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

When a call fails, snowplow records the error and goes on with the other stages, so a page can still show what the other calls returned. The error goes under the stage's `errorKey`, `error` if you don't set one. It holds the status the API returned, with its HTTP code, reason and message. Give each stage its own `errorKey`, so that the page can tell which call failed.

This RESTAction reads the games and a ConfigMap, `game-settings`, that doesn't exist:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: games-and-theme
  namespace: demo-system
spec:
  api:
  - name: games
    path: /apis/composition.krateo.io/v1-0-0/namespaces/demo-system/goldenpaths
    filter: '[.games.items[] | .metadata.name]'
  - name: settings
    path: /api/v1/namespaces/demo-system/configmaps/game-settings
    errorKey: settingsError
EOF
restaction games-and-theme
```

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: [{"name":"settings","ok":false,"reason":"NotFoundForRequester"}]
{
  "games": [
    "my-game",
    "second-game"
  ],
  "settingsError": [
    {
      "apiVersion": "v1",
      "code": 404,
      "details": {
        "kind": "configmaps",
        "name": "game-settings"
      },
      "kind": "Status",
      "message": "configmaps \"game-settings\" not found",
      "reason": "NotFound",
      "status": "Failure"
    }
  ]
}
```

The games are there, and the failed call is under `settingsError`.

{/* INTERNAL: provisional section. The name continueOnError is misleading (stages always continue; the flag marks a failure as tolerated), and https://github.com/krateo-platformops/snowplow/issues/2052 proposes a rename. Revisit this section when that is settled. */}

### continueOnError

A failed stage never stops the others, with or without `continueOnError`. What `continueOnError: true` says is that the RESTAction can do without this stage's result. It changes two things:

- **The status code of the answer, when the RESTAction has a `spec.filter`.** If `spec.filter` fails, or returns nothing, after a stage without `continueOnError` failed, snowplow takes the failed stage as the cause: the whole answer is that stage's error, such as `404`, instead of a result. With `continueOnError: true` on the stage, the stage isn't taken as the cause, and the answer is the filter's own outcome.
- **Write stages.** A write stage (`POST`, `PUT`, `PATCH` or `DELETE`) whose `dependsOn` stage failed isn't sent. With `continueOnError: true` on the write stage, it's sent anyway.

Without `spec.filter`, the answer is the stages' results and errors, as in the example above, and its status code is `200` whatever failed. There, `continueOnError` changes nothing for read stages.

This RESTAction's `spec.filter` fails when the ConfigMap is missing, since `ascii_upcase` can't read `null`:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: theme
  namespace: demo-system
spec:
  api:
  - name: settings
    path: /api/v1/namespaces/demo-system/configmaps/game-settings
    errorKey: settingsError
  filter: '.settings.data.theme | ascii_upcase'
EOF
restaction theme
```

```
HTTP/1.1 404 Not Found
X-Snowplow-Stage-Outcomes: [{"name":"settings","ok":false,"reason":"NotFound"}]
{
  "kind": "Status",
  "apiVersion": "v1",
  "status": "Failure",
  "message": "restaction demo-system/theme stage \"settings\" failed: configmaps \"game-settings\" not found",
  "reason": "NotFound",
  "code": 404
}
```

The whole answer is the failed stage's `404`. With `continueOnError: true` on the stage, the same call answers `500`: the filter failed, and no stage is taken as the cause. In short:

| | `spec.filter` returns a value | `spec.filter` returns nothing or fails |
|---|---|---|
| A stage **without** `continueOnError` failed | `200`, with the error under its `errorKey` | The failed stage's status, such as `404` or `403` |
| No such stage failed | `200` | `200` with `status: null` if nothing was returned; `500` if the filter failed |

So, in a RESTAction with a `spec.filter`, set `continueOnError: true` on the stages whose failure the page can handle, for example by showing an empty list, and leave it off where a failure should make the whole answer fail.

### The stage-outcome header

Every answer of a RESTAction carries the header `X-Snowplow-Stage-Outcomes`, which the script prints. It lists, as JSON, each stage that didn't succeed, with a reason. `[]` means every stage succeeded. Reasons include `Forbidden`, `NotFound`, `NotFoundForRequester` (an object that snowplow already knew doesn't exist), `Unauthorized`, `InvalidPath`, `Timeout`, `Error` and `Skipped` (a write not sent because its dependency failed). Check this header when you call a RESTAction from a script: the HTTP status is often `200` even when a stage failed.

## jq functions snowplow adds

Every jq expression in a RESTAction (filters, iterators and `${ }` templates) can use these, as can widget expressions:

- **`sha256`** turns a string into its SHA-256 hash, in hexadecimal.
- **The `health` module** turns the many ways services report health (`Healthy`, `running`, `GREEN`, `CrashLoopBackOff`, `true`) into four values: `OK`, `Warning`, `Critical` and `Unknown`. Load it with `include "health";` at the start of a filter. It has `normalize_health`, `worst_health`, `health_summary`, `health_rollup`, and `usage_pct`, `usage_health` and `usage_summary` for used against available capacity.
- **The `quantity` module** turns Kubernetes quantities such as `100m`, `4817987n` or `71192Ki` into numbers, so you can add, compare and chart them. Load it with `include "quantity";`. It has `quantity`, `millicores`, `bytes`, `sum_quantities`, `utilization_pct` and `provisioning_verdict`. A value it can't read becomes `null`, never `0`.

This RESTAction sums what the games' pods request, and reports the worst health among them:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: game-pods
  namespace: demo-system
spec:
  api:
  - name: pods
    path: /api/v1/namespaces/demo-system/pods?labelSelector=app.kubernetes.io/name=golden-path
    filter: >-
      include "quantity";
      include "health";
      {
        cpuMillicores: ([.pods.items[].spec.containers[].resources.requests.cpu // empty] | map(millicores) | add),
        memoryBytes: ([.pods.items[].spec.containers[].resources.requests.memory // empty] | map(bytes) | add),
        health: ([.pods.items[].status.phase | normalize_health] | worst_health)
      }
EOF
restaction game-pods
```

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: []
{
  "pods": {
    "cpuMillicores": 20,
    "health": "OK",
    "memoryBytes": 33554432
  }
}
```

Each game's pod requests `10m` of CPU and `16Mi` of memory, so two games make `20` millicores and `33554432` bytes. `normalize_health` turns each pod's phase, `Running`, into `OK`.

## Caching

Snowplow caches the answers of RESTActions, so that portal pages load fast. You don't need to manage the cache. Some answers are never cached, so each call runs the RESTAction again:

- **An answer that used an external API.** Snowplow can't know when another system's data changes.
- **An error answer.**

[httpbin.org](https://httpbin.org)'s `/uuid` returns a new random ID on each call, which shows that the answer isn't cached:

```sh
kubectl -n demo-system create secret generic httpbin-public --from-literal=server-url=https://httpbin.org
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: uuid
  namespace: demo-system
spec:
  api:
  - name: uuid
    path: /uuid
    endpointRef:
      name: httpbin-public
      namespace: demo-system
    filter: '.uuid.uuid'
EOF
restaction uuid
restaction uuid
```

Each call returns another ID, such as `"uuid": "3ec6dcbd-1751-4f64-9feb-e246e62030c9"` and then `"uuid": "3398ee9e-58be-4413-9ba9-ed36ddc0b205"`.

A widget can allow its external data to be cached for a short time, with the annotation `krateo.io/external-cache-ttl-seconds`. The value is a number of seconds, at most 120. It applies only when every external call of the widget's RESTAction used an endpoint with its own credentials, not `exportJwt`, so that the answer doesn't depend on the user making the call. Use it for data that changes slowly, such as a list of versions. This widget shows the ID from `uuid`, and keeps it for a minute:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Paragraph
metadata:
  name: uuid
  namespace: demo-system
  annotations:
    krateo.io/external-cache-ttl-seconds: "60"
spec:
  apiRef:
    name: uuid
    namespace: demo-system
  widgetData:
    text: ""
  widgetDataTemplate:
  - forPath: text
    expression: ${ .uuid }
EOF
restaction paragraphs/uuid
restaction paragraphs/uuid
```

Both calls return the same ID for a minute. The cache follows the RBAC binding that gives the caller access, as [Caching and identity](./useraccessfilter-access-and-identitycontext.md#caching-and-identity) explains, so `restaction paragraphs/uuid viewer` gets an ID of its own.

How the cache works is described in [How snowplow serves the portal](../../07-under-the-hood/how-snowplow-serves-the-portal.md).

## Next steps

- [Test a RESTAction](./test-a-restaction.md)
