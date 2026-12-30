---
title: Test a RESTAction
description: Try a draft without applying it, test a jq expression, and list the permissions that a RESTAction needs.
sidebar_position: 2
type: how-to
---

`run` shows what a RESTAction in the cluster returns. Snowplow can also run one that isn't in the cluster yet, test a single jq expression, and list the permissions that a RESTAction needs.

The examples use `TOKEN` and the RESTActions from [Write a RESTAction](../write-a-restaction.md#before-you-start) and [Chain calls](../chain-calls.md#run-a-call-once-for-each-item).

## Try a draft without applying it

Write the RESTAction to a file, turn it into JSON, and send it to `/call/read`. Snowplow runs it and stores nothing:

```sh
cat > draft.yaml <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: draft
  namespace: demo-system
spec:
  api:
    - name: games
      path: /apis/composition.krateo.io/v1-2-0/namespaces/demo-system/goldenpaths
      filter: "[.games.items[].spec.team]"
EOF
kubectl create --dry-run=client -o json -f draft.yaml | jq '{object: .}' > draft.json
curl -s -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  "http://localhost:31002/call/read?apiVersion=templates.krateo.io/v1&resource=restactions&namespace=demo-system&name=draft" \
  --data @draft.json | jq .status
```

```
{
  "games": [
    "Team Aurora",
    "Team Aurora"
  ]
}
```

To send [extras](../pass-values-to-a-restaction.md), add them next to `object`: `jq '{object: ., extras: {name: "my-game"}}'`.

A draft has fewer rights than a RESTAction in the cluster:

- Calls that write aren't sent.
- To use an endpoint, you need `get` on its Secret.
- A call with a `userAccessFilter` makes its list as you, so it fails if you may not make that list yourself.

## Test a jq expression

`/jq` runs an expression on data that you send. It knows the [functions that snowplow adds](./jq-functions.md):

```sh
curl -s -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  http://localhost:31002/jq \
  --data '{"query": "include \"quantity\"; .cpu | millicores", "data": {"cpu": "1500m"}}'
```

It answers `1500`.

The filter of a call finds the answer under the call's name. To test the filter of a call named `games`, put the answer under that name too: `"data": {"games": …}`.

## List the permissions it needs

`/rbac` lists the calls that a RESTAction makes to the Kubernetes API, without making them. Use the list to write the role for its users:

```sh
curl -s -G http://localhost:31002/rbac -H "Authorization: Bearer $TOKEN" \
  -d apiRefName=game-deployments -d apiRefNamespace=demo-system | jq
```

```json
{
  "restaction": {
    "name": "game-deployments",
    "namespace": "demo-system"
  },
  "readSet": [
    {
      "group": "composition.krateo.io",
      "version": "v1-2-0",
      "resource": "goldenpaths",
      "namespace": "demo-system",
      "verb": "list"
    }
  ],
  "unresolved": [
    {
      "stage": "deployments",
      "reason": "noRequestPath",
      "message": "stage produced no request path"
    }
  ]
}
```

- `readSet` has the permissions: here, `list` on `goldenpaths`.
- `unresolved` has the calls that snowplow can't work out, because their path depends on the result of another call. Add their permissions yourself: here, `list` on `deployments`.

The users also need `get` on the RESTAction itself, which isn't in the list.

## See all of snowplow's endpoints

On the Quickstart's cluster, with its port-forwards running, open [http://localhost:31002/swagger/index.html](http://localhost:31002/swagger/index.html).

In any other installation, replace `http://localhost:31002` with the address of snowplow, for example `https://snowplow.example.com/swagger/index.html`. [Install for production](../../../01-get-started/install-for-production.md) shows how this address is set.
