---
title: Test a RESTAction
description: Call snowplow directly to run a RESTAction, try a draft before you apply it, test a jq expression, and list the permissions a RESTAction needs.
sidebar_position: 3
type: how-to
---

The portal runs RESTActions through snowplow, Krateo's portal backend. You can call snowplow yourself, with `curl`, to see exactly what a RESTAction returns, and to try changes before anyone sees them.

The commands on this page use `curl` and [jq](https://jqlang.org/). The `restaction` helper function from [Write a RESTAction](../write-a-restaction.md#before-you-start) signs in and runs a RESTAction for you. This page shows the calls it makes, and the others snowplow offers.

## Reach snowplow and sign in

Snowplow accepts the same token the portal uses: the one Krateo's sign-in service, authn, gives you when you sign in.

If you followed the [Quickstart](../../../01-get-started/quickstart.md), authn is forwarded to `localhost:31001` and snowplow to `localhost:31002`. In another installation, use the addresses your portal is configured with.

Sign in as `admin` and keep the token:

```sh
PASSWORD=$(kubectl -n krateo-system get secret admin-password -o jsonpath='{.data.password}' | base64 -d)
TOKEN=$(curl -s -u admin:$PASSWORD http://localhost:31001/basic/login | jq -r .accessToken)
```

The token expires after a while. When snowplow answers `401`, run the second command again.

To test what another person sees, sign in as that person, such as `viewer`. Snowplow runs the RESTAction with their permissions.

## Run a RESTAction

`GET /call` runs a stored RESTAction, exactly as a portal page would:

```sh
curl -s -G -H "Authorization: Bearer $TOKEN" http://localhost:31002/call \
  -d apiVersion=templates.krateo.io/v1 -d resource=restactions \
  -d namespace=demo-system -d name=games | jq .status
```

Add these to the same command when you need them:

- `--data-urlencode 'extras={"namespace":"team-a"}'` passes [extras](./extras-pagination-errors-and-caching.md#extras-the-inputs-of-a-restaction).
- `-d page=1 -d perPage=10` asks for one [page](./extras-pagination-errors-and-caching.md#pagination).
- `-D -` prints the response headers, among them `X-Snowplow-Stage-Outcomes`, which lists the stages that failed.

## Try a draft without applying it

`POST /call/read` runs a RESTAction that you send in the request, instead of the stored one. Nothing is saved, and nobody else sees it. Use it to try a change before you apply it.

Write the draft, turn it into JSON with `kubectl`, and send it:

```sh
cat > draft.yaml <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: games-draft
  namespace: demo-system
spec:
  api:
  - name: games
    path: /apis/composition.krateo.io/v1-2-0/namespaces/demo-system/goldenpaths
    filter: '[.games.items[] | .metadata.name]'
EOF
kubectl create --dry-run=client -o json -f draft.yaml | jq '{object: .}' > draft.json
curl -s -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  "http://localhost:31002/call/read?apiVersion=templates.krateo.io/v1&resource=restactions&namespace=demo-system&name=games-draft" \
  --data @draft.json | jq .status
```

To pass extras, add them next to `object`: `jq '{object: ., extras: {namespace: "team-a"}}'`.

A draft runs differently from a stored RESTAction in three ways:

- **Write stages aren't sent.** Each one reports `StageNotExecuted` under its `errorKey`.
- **Endpoint Secrets are read as you.** You need `get` on the Secret that an `endpointRef` names.
- **A `userAccessFilter` stage lists as you**, not with snowplow's account. If you can't make the list yourself, the stage fails with `Forbidden`.

## Test a jq expression

`POST /jq` runs a jq expression on data you send. It has the jq functions snowplow adds, such as `sha256` and the `health` and `quantity` modules. That way you can try a filter on a saved API response:

```sh
curl -s -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  http://localhost:31002/jq \
  --data '{"query": "include \"quantity\"; .cpu | millicores", "data": {"cpu": "1500m"}}'
```

It answers `1500`.

Remember that a stage's filter finds the response under the stage's name. To test the filter of a stage called `games`, wrap the saved response: `{"data": {"games": <response>}}`.

## List the permissions a RESTAction needs

`GET /rbac` reads a RESTAction and lists each Kubernetes call it would make, as group, version, resource, namespace and verb. It makes none of the calls. Use the list to write the Role for the people who will read the RESTAction:

```sh
curl -s -G -H "Authorization: Bearer $TOKEN" http://localhost:31002/rbac \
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

It answers `200` when it could list every call. It answers `422` when it couldn't work out some of them, for example because a path depends on the result of another call, as the path of `deployments` does here. The answer then names those stages under `unresolved`, and the list is incomplete: `deployments` also needs `list` on `deployments`. The caller also needs `get` on the RESTAction itself, which the list doesn't include.

## Browse the API

Snowplow describes all its endpoints at `/swagger/`. With the Quickstart's port-forward, open [http://localhost:31002/swagger/index.html](http://localhost:31002/swagger/index.html).
