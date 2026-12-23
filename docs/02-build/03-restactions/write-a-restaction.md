---
title: Write a RESTAction
description: Collect data from the Kubernetes API with a RESTAction, shape it with jq, chain calls, and run it as different people.
sidebar_position: 1
type: how-to
---

A **RESTAction** is a Krateo custom resource that describes HTTP calls and how to shape their results. The portal uses RESTActions to get the data its pages show, through **snowplow**, Krateo's backend.

Snowplow takes a RESTAction and a JWT that carries the identity of the person asking. By default it calls the Kubernetes API server as that person, with the permissions they would have with `kubectl`. It can also call any other HTTP API, as [Call an external API](./call-an-external-api.md) shows. It then processes the responses with the RESTAction's optional jq filters, and returns the result. Nothing is stored in the cluster.

This chapter builds RESTActions around the games ordered in the [Quickstart](../../01-get-started/quickstart.md).

## Before you start

The examples run on the Quickstart's cluster, with its port-forwards running: authn, Krateo's sign-in service, on `localhost:31001`, and snowplow on `localhost:31002`. They also need [jq](https://jqlang.org/).

Each example runs its RESTAction as two people: `admin`, who may do everything, and `viewer`, who may only read the RESTActions and widgets in `demo-system`. Comparing the two shows whose permissions each call uses.

Create the `viewer` user, with the password `viewer`:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Secret
metadata:
  name: viewer-password
  namespace: krateo-system
type: kubernetes.io/basic-auth
stringData:
  password: viewer
---
apiVersion: basic.authn.krateo.io/v1alpha1
kind: User
metadata:
  name: viewer
  namespace: krateo-system
spec:
  displayName: Viewer
  avatarURL: https://i.pravatar.cc/256?img=12
  groups:
  - viewers
  passwordRef:
    name: viewer-password
    namespace: krateo-system
    key: password
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: restaction-reader
  namespace: demo-system
rules:
- apiGroups: ["templates.krateo.io"]
  resources: ["restactions"]
  verbs: ["get"]
- apiGroups: ["widgets.templates.krateo.io"]
  resources: ["*"]
  verbs: ["get"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: restaction-reader
  namespace: demo-system
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: restaction-reader
subjects:
- apiGroup: rbac.authorization.k8s.io
  kind: Group
  name: viewers
EOF
```

Write the script that runs a RESTAction. It signs in as `admin` or `viewer`, asks snowplow to run the RESTAction, and prints the HTTP status, the stages that failed and the result:

```sh
cat > restaction.sh <<'EOF'
#!/bin/sh
# Runs a RESTAction or a widget of demo-system through snowplow, as admin or viewer, and prints the result.
# Usage: ./restaction.sh <name> [admin|viewer] [extras as JSON]
# <name> is the name of a RESTAction, or <plural>/<name> for a widget, such as paragraphs/my-settings.
case $1 in
  */*) api=widgets.templates.krateo.io/v1beta1 resource=${1%/*} name=${1#*/} ;;
  *) api=templates.krateo.io/v1 resource=restactions name=$1 ;;
esac
user=${2:-admin}
extras=${3:-'{}'}
password=$(kubectl -n krateo-system get secret "$user-password" -o jsonpath='{.data.password}' | base64 -d)
token=$(curl -s -u "$user:$password" http://localhost:31001/basic/login | jq -r .accessToken)
body=$(mktemp)
headers=$(mktemp)
curl -s -G -o "$body" -D "$headers" -H "Authorization: Bearer $token" http://localhost:31002/call \
  -d apiVersion=$api -d resource=$resource -d namespace=demo-system -d name="$name" \
  --data-urlencode "extras=$extras"
tr -d '\r' < "$headers" | grep -i -e '^HTTP/' -e '^x-snowplow-stage-outcomes'
jq 'if .kind == "Status" then . elif .kind == "RESTAction" then .status else .status.widgetData end' "$body"
rm -f "$body" "$headers"
EOF
chmod +x restaction.sh
```

Order a second game, so that lists have more than one item:

```sh
kubectl apply -f - <<'EOF'
apiVersion: composition.krateo.io/v1-0-0
kind: GoldenPath
metadata:
  name: second-game
  namespace: demo-system
spec: {}
EOF
kubectl -n demo-system wait goldenpath second-game --for=condition=Ready --timeout=5m
```

Everything this chapter creates is in the Quickstart's cluster. Deleting the cluster, as in the Quickstart's last step, removes it all.

## A first RESTAction

A RESTAction has a list of **stages** under `spec.api`. Each stage makes one HTTP call. By default the call goes to the Kubernetes API server of the cluster Krateo runs on, as a `GET`.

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

- `name` names the stage.
- `path` is the path of the call on the Kubernetes API server. This one lists the GoldenPath compositions in `demo-system`, the same list as `kubectl get goldenpaths -n demo-system`.
- `filter` is a [jq](https://jqlang.org/manual/) expression. Snowplow makes the call to `path` and saves the response under the stage's name, so the filter finds it at `.games`. The filter's output then replaces the response: here, one `{name, ready}` object per game.

Run it:

```sh
./restaction.sh games
```

Snowplow answers with the RESTAction, its `status` holding the result of each stage under the stage's name. The script prints only the `status`:

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: []
{
  "games": [
    {
      "name": "my-game",
      "ready": "True"
    },
    {
      "name": "second-game",
      "ready": "True"
    }
  ]
}
```

`X-Snowplow-Stage-Outcomes` lists the stages that failed: here, none.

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
| `resolve` | Runs the RESTAction that `path` points to, and returns its result. See [Call another RESTAction](#call-another-restaction). |
| `endpointRef` | Calls another API instead of the Kubernetes API server. See [Call an external API](./call-an-external-api.md). |
| `continueOnError`, `errorKey` | What happens when the call fails. See [Errors](./advanced/extras-pagination-errors-and-caching.md#errors). |
| `userAccessFilter`, `access` | Filter a list by the caller's permissions, or ask what the caller may do. See [userAccessFilter, access and identityContext](./advanced/useraccessfilter-access-and-identitycontext.md). |

`spec.filter`, next to `spec.api`, is a last jq expression over the results of all stages. When it's set, its output becomes the whole `status`.

## Use values from other stages

`path`, `payload` and each header can contain a jq expression between `${` and `}`. Snowplow evaluates it before it makes the call. The expression sees the results of the stages that ran before, each under its stage name. Text without `${ }` is used as it is.

When a stage has `dependsOn`, it runs after the stage it names. This RESTAction reads the golden-path blueprint first, then lists the blueprint's compositions at the API version the blueprint serves now, so it keeps working after the blueprint is upgraded:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: blueprint-games
  namespace: demo-system
spec:
  api:
  - name: blueprint
    path: /apis/core.krateo.io/v1alpha1/namespaces/demo-system/compositiondefinitions/golden-path
    filter: '.blueprint.status | {group: (.apiVersion | split("/")[0]), version: (.apiVersion | split("/")[1]), resource}'
  - name: games
    dependsOn:
      name: blueprint
    path: ${ "/apis/" + .blueprint.group + "/" + .blueprint.version + "/namespaces/demo-system/" + .blueprint.resource }
    filter: '[.games.items[] | .metadata.name]'
EOF
./restaction.sh blueprint-games
```

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: []
{
  "blueprint": {
    "group": "composition.krateo.io",
    "resource": "goldenpaths",
    "version": "v1-0-0"
  },
  "games": [
    "my-game",
    "second-game"
  ]
}
```

1. `blueprint` reads the CompositionDefinition. Its `status` says which API version and resource the blueprint serves. The filter splits the API version, `composition.krateo.io/v1-0-0`, into its group and version.
2. `games` runs after `blueprint`, and builds its `path` from the three values.

### Each value is one path segment

Snowplow adds every value that a `${ }` expression puts in the `path` as exactly one path segment, and escapes it. That's why the example splits the API version: `composition.krateo.io/v1-0-0` contains a `/`, so it can't be one segment.

A value that contains a `/`, or that is empty, isn't allowed. The stage then makes no call, and fails with the reason `InvalidPath`. So data can't change which resource a call reaches: a stage with `path: ${ "/api/v1/namespaces/demo-system/configmaps/" + .name }` reads one ConfigMap, and never lists them all because `.name` happens to be empty.

## Run a stage once per item

Add `iterator` to `dependsOn` to run the stage once for each item of a list. Inside the stage, `.` is the current item. This RESTAction finds each game's Deployment, and reports its ready replicas:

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
    path: /apis/composition.krateo.io/v1-0-0/namespaces/demo-system/goldenpaths
    filter: '[.games.items[] | {name: .metadata.name}]'
  - name: deployments
    dependsOn:
      name: games
      iterator: .games
    path: ${ "/apis/apps/v1/namespaces/demo-system/deployments?labelSelector=krateo.io/composition-name=" + .name }
    filter: '[.deployments.items[] | {game: .metadata.labels["krateo.io/composition-name"], readyReplicas: (.status.readyReplicas // 0)}]'
EOF
./restaction.sh game-deployments
```

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: []
{
  "deployments": [
    {
      "game": "my-game",
      "readyReplicas": 1
    },
    {
      "game": "second-game",
      "readyReplicas": 1
    }
  ],
  "games": [
    {
      "name": "my-game"
    },
    {
      "name": "second-game"
    }
  ]
}
```

1. `games` lists the games, and keeps only their names.
2. `deployments` runs once per item of `.games`. In its `path`, `.name` is the name of the current game. Krateo labels every object of a composition with `krateo.io/composition-name`, so the label selector finds that game's Deployment.
3. Each run's filter returns a list. Snowplow joins the lists of all runs into one list under `deployments`.

Give an iterator stage a filter that returns a list, as above, so that the results join into one flat list. An iterator with no items makes no call and leaves no result, so read the stage's result with `[]?` or `//` in a later filter.

A stage can depend on one other stage. To use several earlier results, chain the stages, or combine them in `spec.filter`.

## Call another RESTAction

A stage can run another RESTAction and use its result. Point the stage's `path` at the other RESTAction in the Kubernetes API, and set `resolve: true`. This RESTAction counts the games that the `games` RESTAction returns:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: game-summary
  namespace: demo-system
spec:
  api:
  - name: games
    path: /apis/templates.krateo.io/v1/namespaces/demo-system/restactions/games
    resolve: true
    filter: '.games.status.games'
  filter: '{total: (.games | length), ready: ([.games[]? | select(.ready == "True")] | length)}'
EOF
./restaction.sh game-summary
```

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: []
{
  "ready": 2,
  "total": 2
}
```

With `resolve: true`, snowplow doesn't return the stored RESTAction: it runs it, as the same person, and returns the RESTAction with its `status`, as `/call` would. So the stage's filter finds the result of the inner stage `games` at `.games.status.games`. Without `resolve`, the stage returns the RESTAction as it is stored, like `kubectl get`.

## Who the calls run as

By default, when a stage calls the Kubernetes API server, snowplow makes the call **as the person who asked**. Snowplow uses the Kubernetes identity Krateo gave that person when they signed in, so Kubernetes RBAC decides what each person gets. The same RESTAction returns different results to people with different permissions.

`viewer` may read the RESTAction, but not list games:

```sh
./restaction.sh games viewer
```

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: [{"name":"games","ok":false,"reason":"Forbidden"}]
{
  "error": [
    {
      "apiVersion": "v1",
      "code": 403,
      "details": {
        "group": "composition.krateo.io",
        "kind": "goldenpaths"
      },
      "kind": "Status",
      "message": "goldenpaths.composition.krateo.io is forbidden: user not authorized to list in the namespace \"demo-system\"",
      "reason": "Forbidden",
      "status": "Failure"
    }
  ]
}
```

The stage fails, and its error is in the result instead of the games. [Errors](./advanced/extras-pagination-errors-and-caching.md#errors) explains how to handle it.

A RESTAction that another one runs makes its calls as the same person. `game-summary` runs `games` as `viewer`, so `./restaction.sh game-summary viewer` counts no games: `{"ready": 0, "total": 0}`.

So a person who reads a RESTAction needs:

- `get` on the RESTAction itself;
- the permissions of each call it makes, such as `list` on `goldenpaths` in `demo-system`. [Test a RESTAction](./advanced/test-a-restaction.md#list-the-permissions-a-restaction-needs) shows how to list them.

## Show the result on a page

A widget reads a RESTAction through its `apiRef`, and picks values from its `status` with jq. [Show data in a table or list](../04-portal-pages/show-data-in-a-table-or-list.md) continues from here.

A blueprint can use a RESTAction too, to give its compositions a custom status. See [Custom status and health](../01-blueprints/advanced/custom-status-and-health.md).

## Next steps

- [Call an external API](./call-an-external-api.md)
- [userAccessFilter, access and identityContext](./advanced/useraccessfilter-access-and-identitycontext.md)
- [Test a RESTAction](./advanced/test-a-restaction.md)
