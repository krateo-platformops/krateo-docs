---
title: Chain calls
description: Use the result of one call in the next, run a call once for each item of a list, and run another RESTAction.
sidebar_position: 2
type: how-to
---

A RESTAction can make several calls, and a call can use the result of another one.

The examples use the `run` command and the two games from [Write a RESTAction](./write-a-restaction.md#before-you-start).

## Use a result in the next call

The path to the games contains the version of their blueprint, `v1-2-0`. This RESTAction reads the version from the blueprint first, so that you don't have to change it after an upgrade:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: blueprint-games
  namespace: demo-system
spec:
  api:
    - name: version
      path: /apis/core.krateo.io/v1alpha1/namespaces/demo-system/compositiondefinitions/golden-path
      filter: '.version.status.apiVersion | split("/")[1]'
    - name: games
      dependsOn:
        name: version
      path: ${ "/apis/composition.krateo.io/" + .version + "/namespaces/demo-system/goldenpaths" }
      filter: "[.games.items[].metadata.name]"
EOF
run blueprint-games
```

```
{
  "games": [
    "my-game",
    "second-game"
  ],
  "version": "v1-2-0"
}
```

1. The call `version` reads the blueprint. Its `status.apiVersion` is `composition.krateo.io/v1-2-0`, and the filter keeps the part after the `/`.
2. `dependsOn` makes the call `games` wait for `version`.
3. In the `path` of `games`, the text between `${` and `}` is a jq expression. It sees the results of the calls before it, so `.version` is `v1-2-0`.

The expression has to be the whole value. Put fixed text inside it, in quotes, and join the parts with `+`. `payload` and each entry of `headers` take expressions in the same way, for example `${ "X-Version: " + .version }`.

## Run a call once for each item

With an `iterator`, a call runs once for each item of a list. This RESTAction finds the Deployment of each game, and reports how many of its replicas are ready:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: game-deployments
  namespace: demo-system
spec:
  api:
    - name: games
      path: /apis/composition.krateo.io/v1-2-0/namespaces/demo-system/goldenpaths
      filter: "[.games.items[].metadata.name]"
    - name: deployments
      dependsOn:
        name: games
        iterator: .games
      path: >-
        ${ "/apis/apps/v1/namespaces/demo-system/deployments"
        + "?labelSelector=krateo.io/composition-name=" + . }
      filter: >-
        [.deployments.items[] | {
          game: .metadata.labels["krateo.io/composition-name"],
          ready: .status.readyReplicas
        }]
EOF
run game-deployments
```

```
{
  "deployments": [
    {
      "game": "my-game",
      "ready": 1
    },
    {
      "game": "second-game",
      "ready": 1
    }
  ],
  "games": [
    "my-game",
    "second-game"
  ]
}
```

1. The call `games` returns the list of names.
2. The call `deployments` runs twice, once for each name. In its `path`, `.` is the current item. If the items are objects, use their fields, such as `.name`. Krateo puts the label `krateo.io/composition-name` on everything that belongs to a composition, so each call finds one game's Deployment.
3. The filter returns a list for each game, and snowplow joins these lists into one.

An empty list makes no call and leaves no result. In a final filter, write `(.deployments // [])` to get an empty list instead of nothing.

Every item is a call of its own, so a long list makes a slow page. When one call can return everything, as it could for these Deployments, use that instead.

A call can wait for only one other call. To combine the results of several, use the [final filter](./write-a-restaction.md#shape-the-whole-result).

## Run another RESTAction

A call can also run another RESTAction and use its result. Set `resolve: true`, and point the `path` at the other RESTAction:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: game-total
  namespace: demo-system
spec:
  api:
    - name: total
      path: /apis/templates.krateo.io/v1/namespaces/demo-system/restactions/games
      resolve: true
      filter: ".total.status.games | length"
EOF
run game-total
```

```
{
  "total": 2
}
```

Snowplow runs the RESTAction `games` as the same user, and puts its result under `status`. Without `resolve`, the call returns the RESTAction as it's stored, like `kubectl get`.

## Next steps

- [Call an external API](./call-an-external-api.md)
