---
title: Open a page after a change
description: Lead the user to another page as soon as a request succeeds, or when a new composition is installed.
sidebar_position: 5
type: how-to
---

After a request, the user stays on the page with the button. A `rest` action can also open another page, for example the one that shows the new resource.

The examples order the game from the [Quickstart](../../../01-get-started/quickstart.md), with the button on the [demo page](./index.md#set-up-the-demo-page).

## Open it at once: onSuccessNavigateTo

This button orders a game, and then opens **Compositions**, the page that lists all orders:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  widgetData:
    label: Order a game
    icon: fa-gamepad
    clickActionId: order
    actions:
      rest:
        - id: order
          type: rest
          headers: []
          resourceRefId: game
          payload:
            metadata:
              name: third-game
          successMessage: Your game is on its way.
          onSuccessNavigateTo: /compositions
  resourcesRefs:
    items:
      - id: game
        apiVersion: composition.krateo.io/v1-2-0
        resource: goldenpaths
        namespace: demo-system
        verb: POST
EOF
```

Click **Order a game** and confirm. The Kubernetes API accepts the order, and the portal opens **Compositions** right away. If the request fails, the user stays on the page and sees the error.

The path can contain a value from the answer of the Kubernetes API, which is `.response` in an expression. If the portal has a page `/games/{name}`, this value opens the page of the new game: `${ "/games/" + .response.metadata.name }`.

## Wait until a composition is installed: onEventNavigateTo

The request returns at once, but Krateo still has to install the game. With `onEventNavigateTo`, the portal shows a message, waits for a Kubernetes event about the new resource, and then opens the page:

```sh {20-26}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  widgetData:
    label: Order a game
    icon: fa-gamepad
    clickActionId: order
    actions:
      rest:
        - id: order
          type: rest
          headers: []
          resourceRefId: game
          payload:
            metadata:
              name: fourth-game
          successMessage: Your game is installed.
          onEventNavigateTo:
            eventReason: CompositionCreated
            url: /compositions
            timeout: 120
            loadingMessage: Krateo is installing the game…
  resourcesRefs:
    items:
      - id: game
        apiVersion: composition.krateo.io/v1-2-0
        resource: goldenpaths
        namespace: demo-system
        verb: POST
EOF
```

- `eventReason` is the event to wait for. Krateo records `CompositionCreated` when the Helm release of the composition is installed. The application itself may still be starting then.
- `timeout` is in seconds, 50 by default. If no event arrives in time, the portal says so.
- The events reach the portal through Krateo's observability components, so these must be installed.

An action can have `onSuccessNavigateTo` or `onEventNavigateTo`, not both.

[Write your own order form](../advanced/write-your-own-order-form.md) uses `onEventNavigateTo` in a form.

## Clean up

```sh
kubectl delete goldenpath third-game fourth-game -n demo-system
```
