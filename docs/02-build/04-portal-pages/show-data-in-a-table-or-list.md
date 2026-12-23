---
title: Show data in a table or list
description: Feed a Table and a Listy from a RESTAction, open a page when someone clicks a row, and show the details of one object.
sidebar_position: 3
type: how-to
---

This page adds a table of GoldenPath games to the Games page, shows the same data as a list, and fills the page of one game with its details. A widget never calls an API itself: a RESTAction collects the data, and the widget turns it into rows.

## Before you begin

The Games pages from [Add a page to the portal](./add-a-page-to-the-portal.md), in the namespace `games-portal`, and at least one GoldenPath composition, such as `my-game` from the Quickstart.

## Collect the data with a RESTAction

This RESTAction lists the GoldenPath compositions in `demo-system` and keeps the fields the table needs:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: my-games
  namespace: games-portal
spec:
  api:
    - name: games
      path: /apis/composition.krateo.io/v1-0-0/namespaces/demo-system/goldenpaths
      filter: >
        [ .games.items[] | {
            name: .metadata.name,
            namespace: .metadata.namespace,
            company: (.spec.company.name // ""),
            pet: (.spec.office.pet // ""),
            ready: ([ (.status.conditions // [])[] | select(.type == "Ready") | .status ][0] // "Unknown")
          } ]
EOF
```

- `path` is a Kubernetes API path. With no other settings, snowplow calls it as the signed-in person, so each person gets only the games they may list.
- The answer is stored under the name of the step, `games`. `filter` is a jq expression that replaces it with a short list:

  ```json
  [{"name": "my-game", "namespace": "demo-system", "company": "Acme", "pet": "dog", "ready": "True"}]
  ```

The [RESTActions chapter](../03-restactions/write-a-restaction.md) covers steps, filters and calls to other APIs.

## Show it in a table

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Table
metadata:
  name: games-table
  namespace: games-portal
spec:
  apiRef:
    name: my-games
    namespace: games-portal
  widgetData:
    allowedResources: []
    columns:
      - valueKey: name
        title: Name
      - valueKey: company
        title: Company
      - valueKey: ready
        title: Ready
    dataSource: []
    emptyText: No games yet. Order one from the Blueprints page.
    rowNavigateTo: /games/{namespace}/{name}
  widgetDataTemplate:
    - forPath: dataSource
      expression: >
        ${ [ .games[] | [
          { valueKey: "name", kind: "jsonSchemaType", type: "string", stringValue: .name },
          { valueKey: "namespace", kind: "jsonSchemaType", type: "string", stringValue: .namespace },
          { valueKey: "company", kind: "jsonSchemaType", type: "string", stringValue: .company },
          { valueKey: "ready", kind: "tag", stringValue: .ready,
            color: (if .ready == "True" then "green" else "orange" end) }
        ] ] }
EOF
```

How the table is built:

- `apiRef` names the RESTAction. In the template, its data is `.games`, after the name of the step.
- `columns` gives each column a title and a `valueKey`.
- `dataSource` holds the rows. Each row is a list of cells, and each cell says which column it belongs to with `valueKey`. The template builds one row per game.
- A cell has a `kind`. `jsonSchemaType` shows a plain value of the given `type`. `tag` shows the value as a colored tag; `color` takes a name such as `green`, `orange`, `red` or `blue`.
- A row can hold cells that no column shows, such as `namespace` here. `rowNavigateTo` fills its `{namespace}` and `{name}` from the row's cells, so a click on a row opens the page of that game.
- `emptyText` is what the table says when there are no rows.

Now add the table to the page. Apply the page root again, with the table in `items` and `resourcesRefs`:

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
    allowedResources: [pageheaders, tables]
    vertical: true
    gap: middle
    items:
      - resourceRefId: games-header
      - resourceRefId: games-table
  resourcesRefs:
    items:
      - id: games-header
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: pageheaders
        name: games-header
        namespace: games-portal
        verb: GET
      - id: games-table
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: tables
        name: games-table
        namespace: games-portal
        verb: GET
EOF
```

Open **Games** in the portal. The table lists `my-game`, and a click on its row opens `/games/demo-system/my-game`.

## Show it as a list

A `Listy` shows the same data as a list of rows with a title and smaller text under it. Kubernetes reserves the kind name `List`, so the widget is called `Listy`. Each element of `dataSource` is one item, and `itemTemplate` places its fields, with `{field}` placeholders:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Listy
metadata:
  name: games-list
  namespace: games-portal
spec:
  apiRef:
    name: my-games
    namespace: games-portal
  widgetData:
    dataSource: []
    itemTemplate:
      primaryText: "{name}"
      subPrimaryText: "{company}"
      secondaryText: "{pet}"
      secondaryTextAsTag: true
      navigateTo: "/games/{namespace}/{name}"
  widgetDataTemplate:
    - forPath: dataSource
      expression: ${ .games }
EOF
```

To show it, add it to the page root as you did with the table, with `resource: listies`.

## Show the details of one object

The game page gets its parameters as extras: `.namespace` and `.name`. A RESTAction can use them in its path, to read exactly that game:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: game-detail
  namespace: games-portal
spec:
  api:
    - name: game
      path: ${ "/apis/composition.krateo.io/v1-0-0/namespaces/" + .namespace + "/goldenpaths/" + .name }
      filter: >
        .game | {
          company: (.spec.company.name // ""),
          pet: (.spec.office.pet // ""),
          time: (.spec.office.time // ""),
          release: (.status.releaseName // "")
        }
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Descriptions
metadata:
  name: game-details
  namespace: games-portal
spec:
  keyExtras: [namespace, name]
  apiRef:
    name: game-detail
    namespace: games-portal
  widgetData:
    items: []
  widgetDataTemplate:
    - forPath: items
      expression: >
        ${ [ { label: "Company", value: .game.company },
             { label: "Office pet", value: .game.pet },
             { label: "Time of day", value: .game.time },
             { label: "Helm release", value: .game.release } ] }
EOF
```

- A `path` written as `${ ... }` is a jq expression. Each value you put into it fills exactly one segment of the path, so a parameter can't add segments of its own.
- The `Descriptions` widget shows label and value pairs.
- `keyExtras` says that the content depends on `namespace` and `name`, so snowplow caches each game's details separately.

Add it to the game page:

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
    allowedResources: [pageheaders, descriptions]
    vertical: true
    gap: middle
    items:
      - resourceRefId: game-header
      - resourceRefId: game-details
  resourcesRefs:
    items:
      - id: game-header
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: pageheaders
        name: game-header
        namespace: games-portal
        verb: GET
      - id: game-details
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: descriptions
        name: game-details
        namespace: games-portal
        verb: GET
EOF
```

Open [http://localhost:31000/games/demo-system/my-game](http://localhost:31000/games/demo-system/my-game). Under the header you see the company, the office pet, the time of day and the name of the game's Helm release.

## When the data doesn't show

- **The table is empty:** the RESTAction returned nothing for you. Check that you may list the objects with `kubectl`, as the same user.
- **The widget shows an error:** the RESTAction failed, for example with `Forbidden`, or the finished widget doesn't match its kind's schema. The error names the cause.
- **The widget shows its static values:** the template failed, so the widget fell back to `widgetData`. A typo in a field name is the usual cause, because jq returns nothing for a field that doesn't exist.

[Test a RESTAction](../03-restactions/advanced/test-a-restaction.md) shows how to run a RESTAction and a jq expression on their own.

## Next steps

- [Add buttons and actions](./add-buttons-and-actions.md) adds buttons to the game page and actions to the table rows.
