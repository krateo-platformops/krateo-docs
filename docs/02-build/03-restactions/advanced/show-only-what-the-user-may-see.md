---
title: Show only what the user may see
description: List across namespaces and keep only what each person may see, ask what the caller may do, and use the caller's name safely.
sidebar_position: 1
type: how-to
---

A RESTAction's calls to Kubernetes run as the person who asked, so RBAC already decides what each person gets. Three situations need more than that:

- a list across namespaces, for people who have access to only some of them;
- a page that should disable a button the person isn't allowed to use;
- data that belongs to one person, such as their own settings.

## List across namespaces with userAccessFilter

Kubernetes allows a list across all namespaces only to someone with a ClusterRoleBinding. A person who may read GoldenPaths in `team-a` and `team-b`, through RoleBindings, gets `Forbidden` for this stage:

```yaml
- name: games
  path: /apis/composition.krateo.io/v1-0-0/goldenpaths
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
```

The person in the example gets the games of `team-a` and `team-b`, and an administrator gets all of them.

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
  - name: canOrder
    access:
      verb: create
      group: composition.krateo.io
      resource: goldenpaths
      namespace: demo-system
    filter: '.canOrder[0].allowed'
  - name: canDelete
    access:
      verb: delete
      group: composition.krateo.io
      resource: goldenpaths
      namespace: demo-system
      name: my-game
    filter: '.canDelete[0].allowed'
EOF
```

The result is `{"status": {"canOrder": true, "canDelete": false}}` for a person who may create games but not delete `my-game`.

Without a filter, an `access` stage returns a list of `{verb, group, resource, namespace, name, allowed}`. Every field can be a `${ }` template, and with an iterator the stage asks one question per item: for example, whether the caller may delete each row of a table.

Some details:

- Leaving out `namespace` asks about the whole cluster. Only a ClusterRoleBinding answers `true` there.
- `name` asks about one object, so permissions granted for single objects by name count.
- `"*"` means the RBAC wildcard. `verb: "*"` is `true` only when a rule grants `"*"`, not when the rules list each verb.
- Like `userAccessFilter`, it reads only RBAC rules.

The answer helps the page, but it isn't the protection: Kubernetes still checks the action itself when the person clicks.

## Use the caller's name and groups

Some data belongs to one person, such as their saved layout. To find it, the RESTAction needs to know who's asking.

A widget gets the caller's identity by declaring `identityContext: [username]`, `[groups]` or both. Snowplow then gives the widget's RESTAction `.username` and `.groups`, taken from the caller's sign-in token. Values that the browser sends under those names are replaced, so a person can't pass someone else's name through the page.

```yaml
# The widget declares the identity it needs, and points at the RESTAction.
spec:
  identityContext: [username]
  apiRef:
    name: my-layout
    namespace: demo-system
```

```yaml
# The RESTAction reads the caller's own ConfigMap, named after a hash of the username.
spec:
  api:
  - name: layout
    path: ${ "/api/v1/namespaces/user-layouts/configmaps/layout-\(.username | sha256 | .[0:16])" }
    continueOnError: true
    errorKey: layoutError
```

`sha256` is a jq function snowplow adds: it turns a username into a safe object name.

Use the name only to find data, never to decide what someone may see. Someone who calls the RESTAction directly, without the widget, can send any name. What keeps the data safe is that the stage runs as the caller, so Kubernetes refuses to return another person's ConfigMap. Don't use this pattern in a stage with an `endpointRef` or a `userAccessFilter`: those don't run as the caller.

## Caching and identity

Snowplow caches answers by the RBAC binding that gives the caller access, so people who get access through the same binding, such as members of one group, share a cached answer. A change to someone's bindings gives them a fresh one. RESTActions with a `userAccessFilter`, and widgets that declare `identityContext`, are cached per person instead.

## Next steps

- [Extras, pagination, errors and caching](./extras-pagination-errors-and-caching.md)
- [Add buttons and actions](../../04-portal-pages/add-buttons-and-actions.md)
