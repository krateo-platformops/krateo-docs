---
title: Write a RESTAction
description: Collect data from the Kubernetes API with a RESTAction, shape it with jq, chain calls, and run it as different people.
sidebar_position: 1
type: how-to
---

A **RESTAction** is a Krateo custom resource that describes HTTP calls and how to shape their results. The portal uses RESTActions to get the data its pages show, through **snowplow**, Krateo's backend.

Snowplow takes a RESTAction and a JWT that carries the identity of the user making the call. By default it calls the Kubernetes API server as that user, with the permissions they would have with `kubectl`. It can also call any other HTTP API, as [Call an external API](./call-an-external-api.md) shows. It then processes the responses with the RESTAction's optional jq filters, and returns the result. Nothing is stored in the cluster.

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

To run the examples, define a helper function, `restaction`, in your terminal. It isn't part of Krateo: it signs in as `admin` or `viewer`, asks snowplow to run a RESTAction, and prints the HTTP status, the stages that failed and the result. It takes the name of a RESTAction in `demo-system` (or `<plural>/<name>` for a widget), the user (`admin` if left out), and optional extras as JSON:

```sh
restaction() {
  local api resource name
  case $1 in
    */*) api=widgets.templates.krateo.io/v1beta1 resource=${1%/*} name=${1#*/} ;;
    *) api=templates.krateo.io/v1 resource=restactions name=$1 ;;
  esac
  local user=${2:-admin}
  local extras=${3:-'{}'}
  local password=$(kubectl -n krateo-system get secret "$user-password" -o jsonpath='{.data.password}' | base64 -d)
  local token=$(curl -s -u "$user:$password" http://localhost:31001/basic/login | jq -r .accessToken)
  local body=$(mktemp) headers=$(mktemp)
  curl -s -G -o "$body" -D "$headers" -H "Authorization: Bearer $token" http://localhost:31002/call \
    -d apiVersion=$api -d resource=$resource -d namespace=demo-system -d name="$name" \
    --data-urlencode "extras=$extras"
  tr -d '\r' < "$headers" | grep -i -e '^HTTP/' -e '^x-snowplow-stage-outcomes'
  jq 'if .kind == "Status" then . elif .kind == "RESTAction" then .status else .status.widgetData end' "$body"
  rm -f "$body" "$headers"
}
```

The function lasts until you close the terminal. In a new terminal, paste it again.

Order a second game, so that the lists of GoldenPath compositions in the examples have more than one item:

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

Everything this chapter creates is in the cluster you created in the [Quickstart](../../01-get-started/quickstart.md#create-the-cluster). Deleting the cluster, as in the Quickstart's [last step](../../01-get-started/quickstart.md#clean-up), removes it all.

## A first RESTAction

A RESTAction has a list of **stages** under `spec.api`. A stage is one HTTP call, together with the jq filter that shapes its response. By default the call goes to the Kubernetes API server of the cluster Krateo runs on, as a `GET`.

This RESTAction has one stage, which lists the GoldenPath compositions in `demo-system` and returns the name and the `Ready` status of each:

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
restaction games
```

Snowplow answers with the RESTAction, its `status` holding the result of each stage under the stage's name. The function prints only the `status`:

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
| `userAccessFilter`, `access` | Filter a list by the caller's permissions, or ask what the caller may do. See [userAccessFilter, access, identityContext and exportJwt](./advanced/useraccessfilter-access-and-identitycontext.md). |

## Shape the whole result: spec.filter

A stage's `filter` sees only that stage's response. `spec.filter`, next to `spec.api`, runs once after every stage has finished, and sees the results of all of them, each under its stage name, as they are after the stages' own filters. Its output **replaces the whole `status`**: a stage's result that `spec.filter` doesn't return is no longer in the answer.

This RESTAction has the same stage as `games`, and a `spec.filter` that turns the list into a summary:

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
    filter: >-
      [.games.items[] | {
        name: .metadata.name,
        ready: ([.status.conditions[]? | select(.type == "Ready") | .status][0] // "Unknown")
      }]
  filter: '{total: (.games | length), ready: [.games[] | select(.ready == "True") | .name]}'
EOF
restaction games-overview
```

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: []
{
  "ready": [
    "my-game",
    "second-game"
  ],
  "total": 2
}
```

1. The stage's filter turns the API's response into the list of `{name, ready}` objects, as in `games`.
2. `spec.filter` reads that list at `.games`, and returns a new object. The `status` is that object: the list under `games` is gone from the answer.

Without `spec.filter`, the `status` holds every stage's result, as in the first example. Use `spec.filter` to combine the results of several stages into one, or to return only what a page needs.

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
restaction blueprint-games
```

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: []
{
  "blueprint": {
    "group": "composition.krateo.io",
    "resource": "goldenpaths",
    "version": "v1-2-0"
  },
  "games": [
    "my-game",
    "second-game"
  ]
}
```

1. `blueprint` reads the CompositionDefinition. Its `status` says which API version and resource the blueprint serves. The filter splits the API version, `composition.krateo.io/v1-2-0`, into its group and version.
2. `games` runs after `blueprint`, and builds its `path` from the three values.

### Each value is one path segment

A path is a list of segments separated by `/`. `/apis/composition.krateo.io/v1-2-0/namespaces/demo-system/goldenpaths` has six: `apis`, `composition.krateo.io`, `v1-2-0`, `namespaces`, `demo-system` and `goldenpaths`.

In a `${ }` expression, the text in quotes, such as `"/apis/"`, is used as it is. Each value that comes from data, such as `.blueprint.group` or an [extra](./advanced/extras-pagination-errors-and-caching.md#extras-the-inputs-of-a-restaction), must fill **exactly one segment**:

- It can't contain a `/`. That's why the example splits the API version: `composition.krateo.io/v1-2-0` is two segments, so the example takes `.blueprint.group` and `.blueprint.version` separately and writes the `/` between them as text.
- It can't be empty.

When a value breaks either rule, the stage makes no call, and fails with the reason `InvalidPath`.

The rule stops data from changing which resource a call reaches. Take a stage that reads one ConfigMap, named by the extra `name`:

```yaml
path: ${ "/api/v1/namespaces/demo-system/configmaps/" + .name }
```

If `name` were empty and the call went ahead, the path would be `/api/v1/namespaces/demo-system/configmaps/`, which lists every ConfigMap in the namespace. Snowplow refuses the call instead.

A `/` is refused for the same reason. If `name` were `x/../../secrets/admin-password`, the path would lead to `/api/v1/namespaces/demo-system/secrets/admin-password`, and the stage would read a Secret instead of a ConfigMap, with its own credentials when it has an `endpointRef`. Snowplow can't escape the `/` as `%2F` either: the Kubernetes API server and most HTTP servers turn `%2F` back into a `/`.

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
    path: /apis/composition.krateo.io/v1-2-0/namespaces/demo-system/goldenpaths
    filter: '[.games.items[] | {name: .metadata.name}]'
  - name: deployments
    dependsOn:
      name: games
      iterator: .games
    path: ${ "/apis/apps/v1/namespaces/demo-system/deployments?labelSelector=krateo.io/composition-name=" + .name }
    filter: '[.deployments.items[] | {game: .metadata.labels["krateo.io/composition-name"], readyReplicas: (.status.readyReplicas // 0)}]'
EOF
restaction game-deployments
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
restaction game-summary
```

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: []
{
  "ready": 2,
  "total": 2
}
```

With `resolve: true`, snowplow doesn't return the stored RESTAction: it runs it, as the same user, and returns the RESTAction with its `status`, as `/call` would. So the stage's filter finds the result of the inner stage `games` at `.games.status.games`. Without `resolve`, the stage returns the RESTAction as it is stored, like `kubectl get`.

## Who the calls run as

By default, when a stage calls the Kubernetes API server, snowplow makes the call **with the identity of the user making the call**. The portal sends the user's Krateo JWT with each request to snowplow. Snowplow reads the user from it and calls Kubernetes with the credentials Krateo issued for that user when they signed in, so Kubernetes RBAC decides what each user gets. The same RESTAction returns different results to users with different permissions.

`viewer` may read the RESTAction, but not list games:

```sh
restaction games viewer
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

A RESTAction that another one runs makes its calls as the same user. `game-summary` runs `games` as `viewer`, so `restaction game-summary viewer` counts no games: `{"ready": 0, "total": 0}`.

So a user who reads a RESTAction needs:

- `get` on the RESTAction itself;
- the permissions of each call it makes, such as `list` on `goldenpaths` in `demo-system`. [Test a RESTAction](./advanced/test-a-restaction.md#list-the-permissions-a-restaction-needs) shows how to list them.

## Show the result on a page

A widget reads a RESTAction through its `apiRef`, and picks values from its `status` with jq. [Build a portal page](../03-portal-pages/build-a-portal-page.md#2-fill-a-table-from-the-cluster) has an example.

A blueprint can use a RESTAction too, to give its compositions a custom status. See [Custom status and health](../01-blueprints/advanced/custom-status-and-health.md).

## Next steps

- [Call an external API](./call-an-external-api.md)
- [userAccessFilter, access, identityContext and exportJwt](./advanced/useraccessfilter-access-and-identitycontext.md)
- [Test a RESTAction](./advanced/test-a-restaction.md)
