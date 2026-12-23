---
title: Add buttons and actions
description: The six kinds of action a widget can run, from opening a page to changing a resource, with confirmations, messages, row actions and waiting for Krateo to finish.
sidebar_position: 4
type: how-to
---

A widget can do things as well as show them. Buttons, table rows, list rows, dropdown items and forms run **actions**: open a page, change a resource, open a drawer, copy a text. This page adds buttons to the page of one game, and actions to the rows of the games table.

## Before you begin

The Games pages and the RESTActions from [Show data in a table or list](./show-data-in-a-table-or-list.md), in the namespace `games-portal`.

## How actions work

A widget declares its actions in `widgetData.actions`, grouped by type. Each action has an `id`, and something fires it by that `id`:

- a `Button`, with `clickActionId`;
- a row of a `Table` or `Listy`, with `rowActions`;
- a `Form`, with `submitActionId`.

There are six types:

| Type | What it does |
|---|---|
| `navigate` | Opens another page of the portal. |
| `rest` | Sends a request to the Kubernetes API through snowplow: create, change or delete a resource. |
| `openDrawer` | Opens a widget in a panel on the side of the page. |
| `openModal` | Opens a widget in a dialog. |
| `copy` | Copies a text to the clipboard. |
| `service` | Sends a change to a service that isn't the Kubernetes API, with the person's token. An administrator has to allow the service first. |

An action that writes or opens something names an entry of the widget's `resourcesRefs` in `resourceRefId`. The entry says which resource it is and which verb the action uses, such as `PATCH`. Snowplow checks whether the signed-in person may use that verb on that resource, and the portal disables the button if they may not.

## Add buttons to a page

These five buttons go on the page of one game. Apply them, together with a `Flex` that puts them in a row:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: game-order-another
  namespace: games-portal
spec:
  widgetData:
    label: Order another game
    icon: fa-plus
    type: primary
    clickActionId: order
    actions:
      navigate:
        - id: order
          type: navigate
          path: /blueprints/demo-system/golden-path/new
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: game-daytime
  namespace: games-portal
spec:
  keyExtras: [namespace, name]
  resourcesRefsTemplate:
    - template:
        id: patch-game
        apiVersion: composition.krateo.io/v1-0-0
        resource: goldenpaths
        namespace: ${ .namespace }
        name: ${ .name }
        verb: PATCH
  widgetData:
    label: Switch to daytime
    icon: fa-sun
    clickActionId: daytime
    actions:
      rest:
        - id: daytime
          type: rest
          resourceRefId: patch-game
          headers:
            - "Content-Type: application/merge-patch+json"
          payload:
            spec:
              office:
                time: day
          confirmation:
            title: Switch to daytime?
            message: Krateo updates the game, and it restarts with daylight in the office.
            okLabel: Switch
          successMessage: The game is switching to daytime.
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: game-delete
  namespace: games-portal
spec:
  keyExtras: [namespace, name]
  resourcesRefsTemplate:
    - template:
        id: delete-game
        apiVersion: composition.krateo.io/v1-0-0
        resource: goldenpaths
        namespace: ${ .namespace }
        name: ${ .name }
        verb: DELETE
  widgetData:
    label: Delete
    icon: fa-trash
    danger: true
    clickActionId: delete
    actions:
      rest:
        - id: delete
          type: rest
          resourceRefId: delete-game
          headers:
            - "Accept: application/json"
          requireConfirmation: true
          successMessage: Game deleted
          onSuccessNavigateTo: /games
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: game-show-details
  namespace: games-portal
spec:
  resourcesRefs:
    items:
      - id: game-details
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: descriptions
        name: game-details
        namespace: games-portal
        verb: GET
  widgetData:
    label: Details
    icon: fa-circle-info
    clickActionId: details
    actions:
      openDrawer:
        - id: details
          type: openDrawer
          resourceRefId: game-details
          title: Game details
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: game-copy-command
  namespace: games-portal
spec:
  keyExtras: [namespace, name]
  widgetData:
    label: Copy kubectl command
    icon: fa-copy
    clickActionId: copy-command
    actions:
      copy:
        - id: copy-command
          type: copy
          text: ""
  widgetDataTemplate:
    - forPath: actions.copy[0].text
      expression: ${ "kubectl -n " + .namespace + " get goldenpath " + .name }
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: game-actions
  namespace: games-portal
spec:
  keyExtras: [namespace, name]
  widgetData:
    allowedResources: [buttons]
    gap: small
    wrap: true
    items:
      - resourceRefId: game-order-another
      - resourceRefId: game-daytime
      - resourceRefId: game-show-details
      - resourceRefId: game-copy-command
      - resourceRefId: game-delete
  resourcesRefs:
    items:
      - id: game-order-another
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: game-order-another
        namespace: games-portal
        verb: GET
      - id: game-daytime
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: game-daytime
        namespace: games-portal
        verb: GET
      - id: game-show-details
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: game-show-details
        namespace: games-portal
        verb: GET
      - id: game-copy-command
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: game-copy-command
        namespace: games-portal
        verb: GET
      - id: game-delete
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: game-delete
        namespace: games-portal
        verb: GET
EOF
```

Then add `game-actions` to the page root `page-game`, as you added `game-details` in [Show data in a table or list](./show-data-in-a-table-or-list.md): an entry in `widgetData.items`, an entry in `resourcesRefs` with `resource: flexes`, and `flexes` in `allowedResources`. Open the page of `my-game` and try the buttons.

What each button shows:

- **Order another game** is a `navigate` action. `path` is an address of the portal, here the order form of the GoldenPath blueprint.
- **Switch to daytime** is a `rest` action that patches the composition. Its target depends on the page, so the button builds its `resourcesRefs` entry with `resourcesRefsTemplate`, which reads the page's extras `.namespace` and `.name`. The `payload` is the body of the request. The `Content-Type` header makes it a merge patch, which changes only the fields it names.
- **Details** opens the `game-details` widget in a drawer. The widgets in a drawer receive the extras of the page, so the details are those of this game.
- **Copy kubectl command** copies a text. The template fills it from the page's extras.
- **Delete** deletes the composition, and with it everything Krateo installed for it. After it succeeds, `onSuccessNavigateTo` opens the Games page.

## Confirmations and messages

Every action that writes, that is every `POST`, `PUT`, `PATCH` or `DELETE`, opens a confirmation dialog before it sends anything. Without more settings the dialog shows the technical facts: the verb, the resource and the body it will send. `requireConfirmation: true` asks for a confirmation on actions that don't write, such as a `navigate`.

`confirmation` replaces the technical facts with words for the person deciding: a `title` that asks a question, a `message` that says what happens, and an `okLabel` for the button. The facts move under a collapsed **What will be sent** section.

After the request, the portal shows `successMessage` or `errorMessage` in a small notice. Without `errorMessage`, it shows the error the server returned.

## Actions on table rows

A `Table` or `Listy` runs actions on each row with `rowActions`. They appear in a menu at the end of the row. The action receives the row's values:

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
  resourcesRefs:
    items:
      - id: game-details
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: descriptions
        name: game-details
        namespace: games-portal
        verb: GET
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
    rowActions:
      - actionId: show-details
        label: Details
        icon: fa-circle-info
      - actionId: delete-game
        label: Delete
        icon: fa-trash
        danger: true
    actions:
      openDrawer:
        - id: show-details
          type: openDrawer
          resourceRefId: game-details
          title: Game details
          extras:
            namespace: namespace
            name: name
      rest:
        - id: delete-game
          type: rest
          headers:
            - "Accept: application/json"
          target:
            verb: DELETE
            apiVersion: composition.krateo.io/v1-0-0
            resource: goldenpaths
            namespace: ${namespace}
            name: ${name}
          requireConfirmation: true
          successMessage: Game deleted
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

- `extras` on the drawer action passes values of the row to the widgets in the drawer. Each key is the name the widgets read, and each value names a cell of the row. Here the drawer gets the row's `namespace` and `name`, so `game-details` shows the game of that row.
- `target` builds the object the action writes to from the row's cells, written as `${cell}`. One action then serves every row. A row where a placeholder has no value gets no action.

## Wait for Krateo before moving on

Creating a composition returns at once, but Krateo needs a moment to install it. `onEventNavigateTo` waits for a Kubernetes event about the object the action wrote, and opens a page when it arrives:

```yaml
onEventNavigateTo:
  eventReason: CompositionCreated
  url: /games
  timeout: 120
  loadingMessage: Krateo is installing the game…
```

- `eventReason` is the reason of the event to wait for. Krateo records `CompositionCreated` on a composition as soon as its Helm release is installed. The composition may still be getting ready at that moment.
- `timeout` is in seconds. The default is 50. If no event arrives in time, the portal says so.
- The portal receives events from Krateo's event stream, which comes with Krateo's observability components.

[Order forms for a blueprint](./advanced/order-forms-for-a-blueprint.md) uses it in a form that creates a game.

## Changes to other services

A `service` action sends a change to an HTTP service with the signed-in person's token, for services that aren't the Kubernetes API. The action names the service, never an address:

```yaml
actions:
  service:
    - id: delete-group
      type: service
      service: groups
      method: DELETE
      path: /groups/${id}
      confirmation:
        title: Delete ${id}?
        message: The group is removed for everyone in it.
        okLabel: Delete
```

An administrator lists the services the portal may send the token to, in the frontend's `SERVICE_ACTIONS` setting, each with the path prefix it lives under. A service that isn't listed can't be reached: the portal draws the action disabled and sends nothing. Each `${field}` takes its value from the row or the form the action is fired from, or else from the page's parameters, and fills exactly one segment of the path.

## More options

A `rest` action has more settings for special cases:

| Setting | What it does |
|---|---|
| `payloadToOverride` | Sets fields of the body from the values of a form or a row, with jq. See [Order forms for a blueprint](./advanced/order-forms-for-a-blueprint.md). |
| `loading` | `display: false` runs the action without a waiting indicator. |
| `onSuccessSetExtras`, `onErrorSetExtras` | Sets extras that other widgets of the page read, from the answer. |
| `verify` | A jq expression that checks the answer really contains the change. |
| `undo` | Adds an **Undo** button to the success notice. |
| `ops`, `fanOutPath` | Sends several writes as one action. |

Every field of every widget has a description in its CRD, which `kubectl explain` prints:

```sh
kubectl explain buttons.spec.widgetData.actions.rest --api-version=widgets.templates.krateo.io/v1beta1
```

## Next steps

- [Order forms for a blueprint](./advanced/order-forms-for-a-blueprint.md)
- [Filters, charts and live updates](./advanced/filters-charts-and-live-updates.md)
