---
title: userAccessFilter, access, identityContext and exportJwt
description: List across namespaces and keep only what each person may see, ask what the caller may do, use the caller's name and groups safely, and forward the caller's token.
sidebar_position: 1
type: how-to
---

A RESTAction's calls to Kubernetes run with the identity of the user making the call, so RBAC already decides what each user gets. Three situations need more than that:

- a list across namespaces, for people who have access to only some of them: `userAccessFilter`;
- a page that should disable a button the person isn't allowed to use: `access`;
- data that belongs to one person, such as their own settings: `identityContext`;
- a call to snowplow at an address other than its own, which needs the caller's token: `exportJwt`.

The examples use the `restaction` helper function from [Write a RESTAction](../write-a-restaction.md#before-you-start). They need games in a second namespace, `team-a`, that `viewer` may read:

```sh
kubectl create namespace team-a
kubectl apply -f - <<'EOF'
apiVersion: composition.krateo.io/v1-0-0
kind: GoldenPath
metadata:
  name: team-a-game
  namespace: team-a
spec: {}
EOF
kubectl -n team-a create role game-reader --verb=get,list --resource=goldenpaths.composition.krateo.io
kubectl -n team-a create rolebinding game-reader --role=game-reader --group=viewers
```

## List across namespaces with userAccessFilter

Kubernetes allows a list across all namespaces only to someone with a ClusterRoleBinding. `viewer` may read the games of `team-a`, through a RoleBinding, but gets `Forbidden` for this RESTAction:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: all-games
  namespace: demo-system
spec:
  api:
  - name: games
    path: /apis/composition.krateo.io/v1-0-0/goldenpaths
    filter: '[.games.items[] | {namespace: .metadata.namespace, name: .metadata.name}]'
EOF
restaction all-games viewer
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
      "message": "goldenpaths.composition.krateo.io is forbidden: user not authorized to list at the cluster scope",
      "reason": "Forbidden",
      "status": "Failure"
    }
  ]
}
```

Add a `userAccessFilter`. Snowplow then makes the list with its own account, which may read everything, and checks each item against the caller's RBAC. It keeps only the items the caller may access:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: all-my-games
  namespace: demo-system
spec:
  api:
  - name: games
    path: /apis/composition.krateo.io/v1-0-0/goldenpaths
    userAccessFilter:
      verb: get
      group: composition.krateo.io
      resource: goldenpaths
    filter: '[.games.items[] | {namespace: .metadata.namespace, name: .metadata.name}]'
EOF
restaction all-my-games viewer
```

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: []
{
  "games": [
    {
      "name": "team-a-game",
      "namespace": "team-a"
    }
  ]
}
```

`restaction all-my-games` returns all three games to `admin`: `my-game` and `second-game` in `demo-system`, and `team-a-game`.

| Field | What it does |
|---|---|
| `verb` | The RBAC verb to check for each item, such as `get` or `list`. |
| `group` | The API group of the checked resource. `""` is the core group. |
| `resource` | The plural resource name to check. |
| `resourcesFrom` | Instead of `resource`: a jq expression that returns a list of plurals. An item is kept if the caller may act on any of them. |
| `namespaceFrom` | A jq expression, run on each item, that gives the namespace to check. Defaults to `.metadata.namespace`. |
| `nameFrom` | A jq expression, run on each item, that gives the name to check. Defaults to `.metadata.name`. Use it when RBAC grants access to single objects by name. |

The check runs on the items as the API returned them, before your stage `filter`, so the filter can drop `metadata`.

A `userAccessFilter` works only on stages that read (`GET`). Snowplow checks RBAC rules itself and doesn't ask other authorizers, such as webhooks. Use it for lists the caller can't make themselves. When the caller can make the list, a plain stage is simpler.

## Ask what the caller may do with access

A stage with `access` makes no call. It answers a question about the caller: may they do this verb on this resource? Use the answer to disable the buttons a person isn't allowed to use, instead of letting them click and fail.

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: game-permissions
  namespace: demo-system
spec:
  api:
  - name: canList
    access:
      verb: list
      group: composition.krateo.io
      resource: goldenpaths
      namespace: team-a
    filter: '.canList[0].allowed'
  - name: canDelete
    access:
      verb: delete
      group: composition.krateo.io
      resource: goldenpaths
      namespace: team-a
      name: team-a-game
    filter: '.canDelete[0].allowed'
EOF
restaction game-permissions viewer
```

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: []
{
  "canDelete": false,
  "canList": true
}
```

`viewer` may list the games of `team-a`, but not delete `team-a-game`. For `admin`, both are `true`.

Without a filter, an `access` stage returns a list of `{verb, group, resource, namespace, name, allowed}`. Every field can be a `${ }` template, and with an iterator the stage asks one question per item: for example, whether the caller may delete each row of a table.

Some details:

- Leaving out `namespace` asks about the whole cluster. Only a ClusterRoleBinding answers `true` there.
- `name` asks about one object, so permissions granted for single objects by name count.
- `"*"` means the RBAC wildcard. `verb: "*"` is `true` only when a rule grants `"*"`, not when the rules list each verb.
- Like `userAccessFilter`, it reads only RBAC rules.

The answer helps the page, but it isn't the protection: Kubernetes still checks the action itself when the person clicks.

## Use the caller's name and groups with identityContext

Some data belongs to one person, such as their settings. To find it, the RESTAction needs the identity of the user making the call.

A widget gets the caller's identity by declaring `identityContext: [username]`, `[groups]` or both. Snowplow then gives the widget's RESTAction `.username` and `.groups`, taken from the caller's sign-in token. Values that the browser sends under those names are replaced, so a person can't pass someone else's name through the page.

This example keeps each person's theme in a ConfigMap named after them, and shows it in a Paragraph widget. Create `admin`'s settings:

```sh
kubectl -n demo-system create configmap settings-admin --from-literal=theme=dark
```

Create the RESTAction, which reads the caller's ConfigMap, and the widget, which declares the identity it needs:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: my-settings
  namespace: demo-system
spec:
  api:
  - name: settings
    path: ${ "/api/v1/namespaces/demo-system/configmaps/settings-" + .username }
    continueOnError: true
    errorKey: settingsError
  filter: '{username, groups, theme: (.settings.data.theme // "light")}'
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Paragraph
metadata:
  name: my-settings
  namespace: demo-system
spec:
  identityContext: [username, groups]
  apiRef:
    name: my-settings
    namespace: demo-system
  widgetData:
    text: ""
  widgetDataTemplate:
  - forPath: text
    expression: ${ "Signed in as " + .username + " (" + (.groups | join(", ")) + "), theme " + .theme }
EOF
```

Run the widget as each person:

```sh
restaction paragraphs/my-settings
restaction paragraphs/my-settings viewer
```

```
HTTP/1.1 200 OK
{
  "text": "Signed in as admin (admins, krateo:principal:human), theme dark"
}
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: [{"name":"settings","ok":false,"reason":"Forbidden"}]
{
  "text": "Signed in as viewer (viewers, krateo:principal:human), theme light"
}
```

`viewer` has no ConfigMap and may not read ConfigMaps, so the stage fails, and the filter falls back to the theme `light`. `krateo:principal:human` is a group Krateo gives every person who signs in.

Use the name only to find data, never to decide what someone may see. Someone who calls the RESTAction directly, without the widget, can send any name as [extras](./extras-pagination-errors-and-caching.md#extras-the-inputs-of-a-restaction):

```sh
restaction my-settings viewer '{"username":"admin"}'
```

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: [{"name":"settings","ok":false,"reason":"Forbidden"}]
{
  "groups": null,
  "theme": "light",
  "username": "admin"
}
```

What keeps the data safe is that the stage runs as the caller, so Kubernetes refuses to return `admin`'s ConfigMap to `viewer`.

So don't use this pattern in a stage with an `endpointRef` or a `userAccessFilter`. Those stages don't run as the caller, so nothing would stop `viewer` from reading `admin`'s data by sending `admin` as the name.

A username isn't always a valid object name: an email address, for example, isn't. Turn it into one with `sha256`, a jq function snowplow adds, such as `"settings-" + (.username | sha256 | .[0:16])`.

## Forward the caller's token with exportJwt

A stage with an `endpointRef` sends the endpoint's credentials. Set `exportJwt: true` to send the Krateo JWT of the user making the call instead, as `Authorization: Bearer <token>`. It replaces the Secret's `token`, if the Secret has one.

It exists for one case: running another RESTAction through snowplow's `/call` when snowplow is reached at an address other than its own in-cluster Service. This example reaches snowplow at the Service's IP address:

```sh
kubectl -n demo-system create secret generic snowplow-by-ip \
  --from-literal=server-url=http://$(kubectl -n krateo-system get service snowplow -o jsonpath='{.spec.clusterIP}'):8081
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: games-by-ip
  namespace: demo-system
spec:
  api:
  - name: games
    path: /call?apiVersion=templates.krateo.io/v1&resource=restactions&namespace=demo-system&name=games
    endpointRef:
      name: snowplow-by-ip
      namespace: demo-system
    exportJwt: true
    filter: '.games.status.games'
EOF
restaction games-by-ip
```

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

Snowplow runs `games` as `admin`, the user making the call, and the stage's filter takes the result from the RESTAction that `/call` returns. Without `exportJwt`, the call reaches snowplow with no token, and fails with `401`.

**This does exactly what a stage with [`resolve: true`](../write-a-restaction.md#call-another-restaction) does**: it runs `games` with the identity of the user making the call, and returns its result. For a RESTAction in the same cluster, use `resolve: true`, which needs no endpoint. When `server-url` is snowplow's own in-cluster address, such as `http://snowplow.krateo-system.svc.cluster.local:8081`, snowplow also sends the caller's token by itself, without `exportJwt`.

Send the token only to services you trust with it. Snowplow never caches the answer of such a call, because it depends on the user making the call.

## Caching and identity

Snowplow caches answers by the RBAC binding that gives the caller access, so people who get access through the same binding, such as members of one group, share a cached answer. A change to someone's bindings gives them a fresh one. RESTActions with a `userAccessFilter`, and widgets that declare `identityContext`, are cached per person instead.

## Next steps

- [Extras, pagination, errors and caching](./extras-pagination-errors-and-caching.md)
- [Add buttons and actions](../../04-portal-pages/add-buttons-and-actions.md)
