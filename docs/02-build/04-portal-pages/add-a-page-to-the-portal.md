---
title: Add a page to the portal
description: Create a page from widgets, give it a sidebar entry with krateo.io/nav-* annotations, add a page that takes parameters from its address, and let a group of users see it.
sidebar_position: 2
type: how-to
---

This page adds a **Games** page to the portal, with an entry in the sidebar, and a second page that shows one game. It uses the GoldenPath blueprint and the `my-game` composition from the [Quickstart](../../01-get-started/quickstart.md). Later pages fill these pages with data and buttons.

## Before you begin

- A cluster with Krateo, the portal open at [http://localhost:31000](http://localhost:31000) and you signed in as `admin`, as in the Quickstart.
- `kubectl` pointed at that cluster.

## Create a namespace for your pages

Widgets can live in any namespace. Give each set of pages a namespace of its own, as Krateo does for its own pages (`krateo-compositions`, `krateo-blueprints` and so on). The namespace is then also where you decide who may see the pages.

```sh
kubectl create namespace games-portal
```

## Create the page

A page is a page root, here a `Flex` that stacks its children, plus the widgets it contains. This one holds only a header:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: page-games
  namespace: games-portal
  annotations:
    krateo.io/nav-path: /games
    krateo.io/nav-label: Games
    krateo.io/nav-icon: fa-gamepad
    krateo.io/nav-group: Operations
    krateo.io/nav-order: "50"
spec:
  widgetData:
    allowedResources: [pageheaders]
    vertical: true
    gap: middle
    items:
      - resourceRefId: games-header
  resourcesRefs:
    items:
      - id: games-header
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: pageheaders
        name: games-header
        namespace: games-portal
        verb: GET
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: PageHeader
metadata:
  name: games-header
  namespace: games-portal
spec:
  resourcesRefs:
    items: []
  widgetData:
    title: Games
    subtitle: The games your teams have ordered.
EOF
```

Reload the portal. **Games** appears in the sidebar, in the **Operations** group. Select it to open the page at `/games`.

What the two widgets say:

- The `Flex` lists its child in `resourcesRefs`, with an `id` and the address of the `PageHeader`, and draws it by that `id` in `widgetData.items`. `vertical: true` stacks the children from top to bottom.
- The `PageHeader` has nothing to contain, so its `resourcesRefs` is empty. Some kinds, such as `Flex` and `PageHeader`, require the field even when it's empty.

## How the sidebar finds the page

You don't edit the sidebar. It lists every `Flex` that has a `krateo.io/nav-path` annotation, in every namespace where the signed-in person may list `flexes`, and builds each entry from the annotations:

| Annotation | What it does |
|---|---|
| `krateo.io/nav-path` | The address of the page, such as `/games`. Required: a `Flex` without it is not a page root. |
| `krateo.io/nav-label` | The text of the sidebar entry. Without a label, the page has a route but no entry. |
| `krateo.io/nav-icon` | A [Font Awesome](https://fontawesome.com/icons) solid icon, such as `fa-gamepad`. |
| `krateo.io/nav-group` | The group the entry is listed under. Krateo's groups are `Operations`, `Observability`, `Builders`, `Administration` and `Support`, in that order. A new group name is listed after them. |
| `krateo.io/nav-order` | The position inside the group, as a number in quotes. Lower numbers come first. The default is `100`. |
| `krateo.io/nav-home` | `"true"` makes the page the one the portal opens at `/`. |
| `krateo.io/nav-alias` | More addresses for the same page, separated by commas. |
| `krateo.io/nav-badge` | A number to show next to the entry. |
| `krateo.io/nav-badge-ref` | A RESTAction, as `<namespace>/<name>`, whose answer `{"count": <number>}` is shown next to the entry. |

## Add a page that takes parameters

A page can show one object, picked by its address. Write the parameters in the path in braces. This page shows one game at `/games/<namespace>/<name>`:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: page-game
  namespace: games-portal
  annotations:
    krateo.io/nav-path: /games/{namespace}/{name}
spec:
  keyExtras: [namespace, name]
  widgetData:
    allowedResources: [pageheaders]
    vertical: true
    gap: middle
    items:
      - resourceRefId: game-header
  resourcesRefs:
    items:
      - id: game-header
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: pageheaders
        name: game-header
        namespace: games-portal
        verb: GET
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: PageHeader
metadata:
  name: game-header
  namespace: games-portal
spec:
  keyExtras: [namespace, name]
  resourcesRefs:
    items: []
  widgetData:
    title: Game
  widgetDataTemplate:
    - forPath: title
      expression: ${ .name }
    - forPath: subtitle
      expression: ${ "A game in the namespace " + .namespace }
EOF
```

Open [http://localhost:31000/games/demo-system/my-game](http://localhost:31000/games/demo-system/my-game). The header says `my-game`.

- The page root has no `krateo.io/nav-label`, so it has no sidebar entry. People reach it from links on other pages, such as the rows of a table.
- The portal passes the parameters to every widget of the page as **extras**: here `namespace` and `name`. A widget reads them in its templates as `.namespace` and `.name`, and passes them on to its RESTAction.
- `keyExtras` lists the extras the widget's content depends on. Snowplow caches one copy of the widget for each value of those keys. A widget that receives extras it doesn't list still works, but snowplow doesn't cache it, so it's slower on every visit.

## Let others see the pages

You can see the pages because `admin` may do anything in the cluster. Other people need three things:

- `get` and `list` on widgets in `games-portal`, to see the pages and their sidebar entries.
- `get` on RESTActions in `games-portal`, for the widgets that use them.
- Permission to read the data the RESTActions read, such as the GoldenPath compositions in `demo-system`. RESTActions read it as the signed-in person.

This Role and RoleBinding give the first two to everyone in the group `devs`:

```sh
kubectl apply -f - <<'EOF'
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: read-game-pages
  namespace: games-portal
rules:
  - apiGroups: [widgets.templates.krateo.io]
    resources: ["*"]
    verbs: [get, list]
  - apiGroups: [templates.krateo.io]
    resources: [restactions]
    verbs: [get]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: devs-read-game-pages
  namespace: games-portal
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: read-game-pages
subjects:
  - apiGroup: rbac.authorization.k8s.io
    kind: Group
    name: devs
EOF
```

Someone without these permissions doesn't see the sidebar entry. If they open the address directly, the page shows that they may not see it.

## Ship pages as a chart

Pages you apply by hand are fine to try things out. To keep them, put the widgets and RESTActions in a Helm chart and publish it as a [blueprint](../01-blueprints/publish-a-blueprint.md). Krateo then installs the pages as a composition and puts them back if someone changes or deletes them. Krateo installs its own portal pages this way.

To remove the pages you made here, delete their namespace:

```sh
kubectl delete namespace games-portal
```

## Next steps

- [Show data in a table or list](./show-data-in-a-table-or-list.md) adds a table of games to the Games page.
