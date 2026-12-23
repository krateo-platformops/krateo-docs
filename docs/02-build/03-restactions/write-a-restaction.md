---
title: Write a RESTAction
description: Collect data from the Kubernetes API with a RESTAction, shape it with jq, chain calls, and check the result.
sidebar_position: 1
type: how-to
---

A portal page shows data: a list of compositions, the pods of an app, the tickets of a team. Widgets don't fetch that data themselves. They read it from a **RESTAction**, a Kubernetes resource that says which HTTP calls to make and how to shape what they return.

Snowplow, the portal's backend, runs a RESTAction when someone asks for it. It makes the calls as the person who asked, runs the jq filters, and returns the result. Nothing is stored in the cluster: `kubectl get restaction` shows the resource exactly as you wrote it.

This page builds a RESTAction that lists the games ordered in the [Quickstart](../../01-get-started/quickstart.md), then extends it step by step.

## A first RESTAction

A RESTAction has a list of **stages** under `spec.api`. Each stage makes one HTTP call. With no other settings, the call goes to the Kubernetes API server of the cluster Krateo runs on, as a `GET`.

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
    path: /apis/composition.krateo.io/v1-0-0/namespaces/demo-system/goldenpaths
    filter: >-
      [.games.items[] | {
        name: .metadata.name,
        ready: ([.status.conditions[]? | select(.type == "Ready") | .status][0] // "Unknown")
      }]
EOF
```

- `name` names the stage. The stage's result is stored under this name, so here the response of the call is available as `.games`.
- `path` is the URL path of the call. This one lists the GoldenPath compositions in `demo-system`, the same list as `kubectl get goldenpaths -n demo-system`.
- `filter` is a [jq](https://jqlang.org/manual/) expression that shapes the response. It reads the response under the stage's name and replaces it with what it returns: here, one `{name, ready}` object per game.

When snowplow runs it, the answer is the RESTAction with a `status` that holds the result:

```json
{
  "status": {
    "games": [
      {"name": "my-game", "ready": "True"}
    ]
  }
}
```

To see it yourself, call snowplow as shown in [Test a RESTAction](./advanced/test-a-restaction.md). With the Quickstart's port-forwards running, that's:

```sh
TOKEN=$(curl -s -u admin:$(kubectl -n krateo-system get secret admin-password -o jsonpath='{.data.password}' | base64 -d) http://localhost:31001/basic/login | jq -r .accessToken)
curl -s -G -H "Authorization: Bearer $TOKEN" http://localhost:31002/call \
  -d apiVersion=templates.krateo.io/v1 -d resource=restactions -d namespace=demo-system -d name=games | jq .status
```

## What a stage can set

| Field | What it does |
|---|---|
| `name` | Names the stage. Its result is stored under this name. Required. |
| `path` | The URL path to call, with its query string. |
| `verb` | The HTTP method. Defaults to `GET`. |
| `headers` | Extra request headers, one `"Name: value"` string each. |
| `payload` | The request body, for `POST`, `PUT` and `PATCH`. |
| `filter` | A jq expression that reshapes the stage's response. |
| `dependsOn` | Runs this stage after another one, optionally once per item of a list. See below. |
| `endpointRef` | Calls another API instead of the Kubernetes API server. See [Call an external API](./call-an-external-api.md). |
| `continueOnError`, `errorKey` | What happens when the call fails. See [Errors](./advanced/extras-pagination-errors-and-caching.md#errors). |

`spec.filter`, next to `spec.api`, is a last jq expression over the results of all stages. When it's set, its output becomes the whole `status`.

## Use values from other stages

`path`, `payload` and each header can contain a jq expression between `${` and `}`. Snowplow evaluates it before it makes the call. The expression sees the results of the stages that ran before, each under its stage name:

```yaml
path: ${ "/api/v1/namespaces/" + .settings.namespace + "/configmaps" }
```

Text without `${ }` is used as it is.

Snowplow treats every value an expression adds to the `path` as exactly one path segment, and escapes it. A value that contains a `/`, or that leaves a segment empty, is refused and the stage makes no call. That stops data from changing which resource a call reaches. When a value really is several segments, such as an `apiVersion` like `apps/v1`, split it:

```yaml
path: ${ (.apiVersion | split("/")) as [$g, $v] | "/apis/" + $g + "/" + $v + "/deployments" }
```

## Chain stages with dependsOn

Stages without `dependsOn` run first, in the order you write them. A stage with `dependsOn` runs after the stage it names. Give `dependsOn` to every stage that reads another stage's result: that is what guarantees the result exists when it runs.

Add `iterator` to run the stage once for each item of a list. Inside the stage, `.` is the current item. This RESTAction finds each game's Deployment and counts its ready pods:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: games-with-pods
  namespace: demo-system
spec:
  api:
  - name: games
    path: /apis/composition.krateo.io/v1-0-0/namespaces/demo-system/goldenpaths
    filter: '[.games.items[] | {name: .metadata.name}]'
  - name: deployments
    dependsOn:
      name: games
      iterator: .games
    path: ${ "/apis/apps/v1/namespaces/demo-system/deployments?labelSelector=krateo.io/composition-name=" + .name }
    filter: >-
      [.deployments.items[] | {
        game: .metadata.labels["krateo.io/composition-name"],
        ready: (.status.readyReplicas // 0)
      }]
  filter: >-
    . as $all
    | [$all.games[] | .name as $n | {
        name: $n,
        readyPods: ([$all.deployments[]? | select(.game == $n) | .ready] | add // 0)
      }]
EOF
```

How it works:

1. `games` lists the games and keeps only their names.
2. `deployments` runs once per game. `.name` in its `path` is the name of the current game. Krateo labels everything a composition creates with `krateo.io/composition-name`, so the label selector finds that game's Deployment.
3. Each run's filter returns a list. Snowplow joins the lists of all runs into one list under `deployments`.
4. `spec.filter` combines both into one row per game:

```json
{"status": [{"name": "my-game", "readyPods": 1}]}
```

Give an iterator stage a filter that returns a list, as above. Snowplow then joins the results into one flat list, however many items the iterator had. An iterator that yields no items runs no call and leaves no result, so read it with `[]?` or `//` as the last filter does.

A stage can depend on one other stage. To use several earlier results, chain the stages, or combine them in `spec.filter`.

## Who the calls run as

A stage without `endpointRef` calls the Kubernetes API **as the person who asked**. Snowplow uses the Kubernetes identity Krateo gave that person when they signed in, so Kubernetes RBAC decides what each person gets. The same RESTAction returns different results to people with different permissions.

So a person who reads the RESTAction needs:

- `get` on the RESTAction itself;
- the permissions of each call it makes, such as `list` on `goldenpaths` and `deployments` in `demo-system`.

A list across all namespaces (a path without `/namespaces/<name>/`) needs a ClusterRole bound with a ClusterRoleBinding. RoleBindings in some namespaces don't allow it: the stage fails with `Forbidden`. To show each person everything they may see across namespaces, use a [userAccessFilter](./advanced/show-only-what-the-user-may-see.md).

This Role and RoleBinding let the members of a group `game-viewers` read the RESTAction above:

```sh
kubectl apply -f - <<'EOF'
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: games-viewer
  namespace: demo-system
rules:
- apiGroups: ["templates.krateo.io"]
  resources: ["restactions"]
  verbs: ["get"]
- apiGroups: ["composition.krateo.io"]
  resources: ["goldenpaths"]
  verbs: ["get", "list"]
- apiGroups: ["apps"]
  resources: ["deployments"]
  verbs: ["get", "list"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: games-viewer
  namespace: demo-system
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: games-viewer
subjects:
- apiGroup: rbac.authorization.k8s.io
  kind: Group
  name: game-viewers
EOF
```

## Read stages and write stages

A stage with `GET` reads. A stage with `POST`, `PUT`, `PATCH` or `DELETE` writes. Snowplow treats them differently:

- **Reads run whenever the data is needed.** Snowplow also runs them in the background, to keep its cache fresh and to have pages ready before people open them.
- **Writes run only when someone calls the RESTAction.** The background work never sends them. A RESTAction that has any write stage is never cached, so every call runs it again.

Keep the RESTActions that feed pages read-only. Put writes in a RESTAction of their own, called by a button or a form. Better still, let the button write the resource directly, as [Add buttons and actions](../04-portal-pages/add-buttons-and-actions.md) shows: a page that reads a RESTAction with a write stage would repeat the write each time it loads.

A write stage whose `dependsOn` stage failed isn't sent, so a chain such as "read, then update, then delete" stops at the first failure.

## Show the result on a page

A widget reads a RESTAction through its `apiRef`, and picks values from its `status` with jq. [Show data in a table or list](../04-portal-pages/show-data-in-a-table-or-list.md) continues from here.

A blueprint can use a RESTAction too, to give its compositions a custom status. See [Custom status and health](../01-blueprints/advanced/custom-status-and-health.md).

## Next steps

- [Call an external API](./call-an-external-api.md)
- [Show only what the user may see](./advanced/show-only-what-the-user-may-see.md)
- [Test a RESTAction](./advanced/test-a-restaction.md)
