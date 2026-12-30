---
title: 'Portal model: widgets and RESTActions'
description: What a portal page is made of, how data gets onto it, and why two users can see different things on the same page.
sidebar_position: 3
type: explanation
---

The pages of the portal are Kubernetes resources. You can add a page with `kubectl`, ship it in a Helm chart, or keep it in Git. A page is made of two kinds of resource:

- **Widgets** are what you see: a page, a number, a table, a form, a button.
- **RESTActions** get the data that the widgets show.

This page shows how they work together, with one small example. To build a page step by step, continue with [Build a portal page](./03-portal-pages/build-a-portal-page.md).

## A page with one number

This page counts the games in `demo-system`, the namespace from the [Quickstart](../01-get-started/quickstart.md):

![The portal with the entry My games in the sidebar, and a page that shows the number of games, 1](./img/portal-model-page.png)

It takes three resources:

| Resource | What it does |
|---|---|
| `Flex` | The page. It has an address and an entry in the sidebar, and it holds the other widgets. |
| `Statistic` | The number with its title |
| `RESTAction` | Gets the games from the Kubernetes API |

## How the number gets onto the page

These are the RESTAction and the `Statistic`:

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
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Statistic
metadata:
  name: game-count
  namespace: demo-system
spec:
  apiRef:
    name: games
    namespace: demo-system
  widgetData:
    title: Games
    value: 0
  widgetDataTemplate:
    - forPath: value
      expression: ${ .games | length }
EOF
```

Applying them doesn't run anything. The work happens when a user opens the page:

1. `apiRef` names the RESTAction `games`, so the portal runs it.
2. The RESTAction asks the Kubernetes API for the games, and keeps their names. The result is the list `games`, with one name in it: `my-game`.
3. `expression` counts the names in the list, and `forPath` puts the result into `value`, in place of the `0`. In the cluster, the `Statistic` keeps its `0`.

When somebody orders another game, the number on the open page changes to 2 by itself.

Every widget that shows data from the cluster works like this. Only `widgetData` differs: a `Statistic` has a title and a number, a `Table` has columns and rows.

<details>
<summary>Try it: put the number on a page</summary>

Apply the manifest above, and then the page:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: page-games
  namespace: demo-system
  annotations:
    krateo.io/nav-path: /my-games
    krateo.io/nav-label: My games
    krateo.io/nav-icon: fa-gamepad
spec:
  widgetData:
    allowedResources: [statistics]
    items:
      - resourceRefId: count
  resourcesRefs:
    items:
      - id: count
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: statistics
        name: game-count
        namespace: demo-system
        verb: GET
EOF
```

Reload the portal, and open **My games** in the sidebar. To remove the page again:

```sh
kubectl -n demo-system delete flex/page-games statistic/game-count restaction/games
```

</details>

## Who sees what

The portal has no permission system of its own. It reads and writes as the user who is signed in, and Kubernetes RBAC decides, as it does for that user's `kubectl`. So the same page can look different to two users:

| A user who may not… | sees |
|---|---|
| list the `Flex` resources in `demo-system` | no entry **My games** in the sidebar |
| read the `Statistic` | the page without the number |
| read the RESTAction | **Not available to you** in place of the number. The rest of the page still works. |
| list the games | the number **0**, because the RESTAction gets no games. [Handle failed calls](./04-restactions/handle-failed-calls.md) explains how to display the error instead. |

Buttons and forms follow the same rule. If a user may not create a resource, the click shows **Action not permitted** and sends nothing.

To offer a page only to some groups, put it into a namespace of its own, and let only those groups read the resources there.

## Next steps

- [Build a portal page](./03-portal-pages/build-a-portal-page.md)
- [Write a RESTAction](./04-restactions/write-a-restaction.md)
