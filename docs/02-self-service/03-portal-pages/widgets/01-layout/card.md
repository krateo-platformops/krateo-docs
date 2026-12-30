---
title: Card
description: Frame related widgets under a title, or make a tile that opens another page.
sidebar_position: 4
type: how-to
---

A `Card` draws a frame with a title around one or more widgets, so that a user sees that they belong together. It can also be a tile that opens another page with a click.

![A card named orders-db with a green Ready label, the owner and region of the database](./img/card.png)

## Create it

The card holds a [Descriptions](../02-data/descriptions.md) widget with the details of a database:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Descriptions
metadata:
  name: orders-db-details
  namespace: widget-demo
spec:
  widgetData:
    column: 1
    items:
      - {label: Owner, value: Payments team}
      - {label: Region, value: eu-west-1}
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Card
metadata:
  name: orders-db
  namespace: widget-demo
spec:
  widgetData:
    title: orders-db
    extra: Ready
    extraVariant: tag
    extraStatus: green
    items:
      - resourceRefId: details
  resourcesRefs:
    items:
      - id: details
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: descriptions
        name: orders-db-details
        namespace: widget-demo
        verb: GET
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [cards]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: cards
        name: orders-db
        namespace: widget-demo
        verb: GET
'
```

The page shows the title with a **Ready** label on the right, which comes from the `extra` fields, and the details below. A card is as wide as the place it's in. To put several next to each other, use a [Row](./row.md).

## Open a page with a click

Like a [Button](../05-actions/button.md), a card can carry an action. This one opens a page about the database. That page is a second `Flex` with a path of its own. It has no `krateo.io/nav-label`, so it isn't in the sidebar:

```sh {32-42,44}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: orders-db-page
  namespace: widget-demo
  annotations:
    krateo.io/nav-path: /widget-demo/orders-db
spec:
  widgetData:
    allowedResources: [descriptions]
    vertical: true
    items:
      - resourceRefId: details
  resourcesRefs:
    items:
      - id: details
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: descriptions
        name: orders-db-details
        namespace: widget-demo
        verb: GET
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Card
metadata:
  name: orders-db
  namespace: widget-demo
spec:
  widgetData:
    title: orders-db
    headerLeft: PostgreSQL database of the Payments team
    icon:
      name: fa-database
      color: violet
    items: []
    clickActionId: open
    widgetActions:
      navigate:
        - id: open
          type: navigate
          path: /widget-demo/orders-db
  resourcesRefs:
    items: []
EOF
```

![The card as a tile, with a description under the title and a database icon in the corner](./img/card-tile.png)

Click anywhere on the card: the page **orders-db** opens, with **Widget demo** above it as the way back. `clickActionId` is the `id` of the action that a click runs. The actions are listed in `widgetActions`; on a button, the same list is called `actions`.

## Fields

| Field | What it does |
|---|---|
| `items` | The widgets inside, from top to bottom. Each `resourceRefId` is an `id` from `resourcesRefs`. Required, but it can be empty. |
| `title` | The title in the top left corner |
| `headerLeft` | A line of text under the title |
| `extra` | A short text in the top right corner |
| `extraVariant`, `extraStatus` | `extraVariant: tag` draws `extra` as a colored label. `extraStatus` is its color: `green`, `gold`, `red`, `blue` or `violet`. |
| `extraRefId` | A widget in the top right corner, such as a [Button](../05-actions/button.md) |
| `icon` | An icon in the top right corner: a [Font Awesome](https://fontawesome.com/search?o=r&m=free) `name` and a `color`. It covers `extra`, so use one or the other. |
| `footer` | Widgets at the bottom of the card, such as buttons |
| `tooltip` | A question mark next to the title, which shows this text when the pointer is on it |
| `collapsedHeight` | Cuts longer content off at this height, at least 80 pixels, and adds a **Show all** button |
| `clickActionId`, `widgetActions` | The action that a click runs, and the list of actions: see [All actions](../../actions/index.md) |
| `hidden` | `true` leaves the card out of the page. Compute it with `widgetDataTemplate` to show the card only when it has something to say. |
