---
title: Write a RESTAction
description: Get data from the Kubernetes API with a RESTAction, run it from the terminal, and shape the result with jq.
sidebar_position: 1
type: how-to
---

A **RESTAction** gets the data that a portal page shows. It's a Krateo custom resource with a list of HTTP calls, to the Kubernetes API or to any other HTTP API, and expressions in [jq](https://jqlang.org/), a small language for reshaping JSON, that turn the answers into what the page needs.

Applying a RESTAction doesn't run it. When a page needs its data, **snowplow**, the portal's back end, makes the calls and returns the result. Calls to the Kubernetes API use the permissions of the user who opened the page.

In this chapter you run RESTActions from the terminal, to see exactly what each one returns.

## Before you start

You need `curl`, [jq](https://jqlang.org/) and the cluster from the [Quickstart](../../01-get-started/quickstart.md), with its port-forwards running and the game `my-game`. If you deleted the game, [order it again](../../01-get-started/quickstart.md#order-a-game).

Order a second game, so that the examples have a list to work with:

```sh
kubectl apply -f - <<'EOF'
apiVersion: composition.krateo.io/v1-2-0
kind: GoldenPath
metadata:
  name: second-game
  namespace: demo-system
spec: {}
EOF
kubectl -n demo-system wait goldenpath second-game --for=condition=Ready --timeout=5m
```

Sign in as `admin`, and define the command `run`:

```sh
PASSWORD=$(kubectl -n krateo-system get secret admin-password -o jsonpath='{.data.password}' | base64 -d)
TOKEN=$(curl -s -u "admin:$PASSWORD" http://localhost:31001/basic/login | jq -r .accessToken)

run() {
  curl -s -G http://localhost:31002/call -H "Authorization: Bearer $TOKEN" \
    -d apiVersion=templates.krateo.io/v1 -d resource=restactions \
    -d namespace=demo-system -d name="$1" | jq .status
}
```

`run <name>` asks snowplow for the RESTAction with that name in `demo-system`, as the portal does, and prints the result.

The token is valid for a day, and `run` lasts until you close the terminal. In a new terminal, paste the block again. If `run` prints `"Failure"`, snowplow couldn't run the RESTAction: check its name, or sign in again.

## Your first RESTAction

This RESTAction makes one call, which lists the games in `demo-system`, and keeps only their names:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: games
  namespace: demo-system
spec:
  api:
    - name: games
      path: /apis/composition.krateo.io/v1-2-0/namespaces/demo-system/goldenpaths
      filter: "[.games.items[].metadata.name]"
EOF
run games
```

```
{
  "games": [
    "my-game",
    "second-game"
  ]
}
```

- `name` names the call. Its result gets the same name.
- `path` is a path of the Kubernetes API. This one returns the same list as `kubectl get goldenpaths -n demo-system`. To find the path of any other resource, add `-v=6` to a `kubectl get` command: it then prints the address it calls.
- `filter` is a jq expression that turns the answer into the result. It finds the answer under the call's name, so `.games.items` is the list of games, with everything Kubernetes knows about them. The filter keeps the name of each.

Keep only what the page shows: the less a result contains, the faster the page is.

## Shape the whole result

A second `filter`, next to `api`, runs once, after all the calls. It sees the result of every call, and what it returns **replaces the whole result**:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: games-overview
  namespace: demo-system
spec:
  api:
    - name: games
      path: /apis/composition.krateo.io/v1-2-0/namespaces/demo-system/goldenpaths
      filter: "[.games.items[] | {name: .metadata.name, pet: .spec.office.pet}]"
  filter: "{total: (.games | length), pets: [.games[].pet]}"
EOF
run games-overview
```

```
{
  "pets": [
    "robot",
    "cat"
  ],
  "total": 2
}
```

1. The call's filter turns each game into an object with its name and its office pet.
2. The final filter counts the games and collects the pets. The list `games` is gone, because the final filter doesn't return it.

Use the final filter to combine the results of several calls, or to return exactly what a widget needs.

## Show the result on a page

A widget names its RESTAction in `apiRef`, and picks values from the result with jq. [Build a portal page](../03-portal-pages/build-a-portal-page.md#2-fill-a-table-from-the-cluster) has an example.

A blueprint can use a RESTAction too, to give its compositions a [custom status](../01-blueprints/advanced/custom-status-and-health.md).

## Next steps

- [Chain calls](./chain-calls.md): use the result of one call in the next
- [Fields of a RESTAction](./restaction-fields.md): everything you can set
