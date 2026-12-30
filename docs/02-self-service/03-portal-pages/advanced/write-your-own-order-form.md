---
title: Write your own order form
description: Order a blueprint with a short form of your own, on any page of the portal.
sidebar_position: 2
type: how-to
---

The order form of a blueprint shows every value of its chart. If your users need only a few of them, write a shorter form.

The example orders the game from the [Quickstart](../../../01-get-started/quickstart.md). It builds on [Add a form](../add-a-form.md).

## Create a short form

This page has a form with three fields:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: page-quick-order
  namespace: demo-system
  annotations:
    krateo.io/nav-path: /quick-order
    krateo.io/nav-label: Order a game
    krateo.io/nav-icon: fa-gamepad
spec:
  widgetData:
    allowedResources: [forms]
    items:
      - resourceRefId: form
  resourcesRefs:
    items:
      - id: form
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: forms
        name: quick-order
        namespace: demo-system
        verb: GET
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: quick-order
  namespace: demo-system
spec:
  widgetData:
    title: Order a game
    schema:
      type: object
      required: [name, company, pet]
      properties:
        name: {type: string, title: Name, pattern: "^[a-z0-9]([-a-z0-9]*[a-z0-9])?$"}
        company: {type: string, title: Company}
        pet: {type: string, title: Office pet, enum: [cat, dog, robot, none], default: cat}
    submitActionId: order
    actions:
      rest:
        - id: order
          type: rest
          headers: []
          resourceRefId: game
          payloadToOverride:
            - name: metadata.name
              value: ${ .json.name }
            - name: spec.company.name
              value: ${ .json.company }
            - name: spec.office.pet
              value: ${ .json.pet }
          successMessage: Your game is on its way.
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

Reload the portal and open **Order a game**:

![The form Order a game with the fields Name, Company and Office pet](../img/quick-order.png)

Order a game with the name `third-game`. It's a composition like the others:

```sh
kubectl get goldenpath third-game -n demo-system -o yaml
```

- The entry `game` of `resourcesRefs` says what the form creates: a `GoldenPath`, the kind of the blueprint. Its API version contains the version of the chart, so change it when you publish a new one.
- The names in `payloadToOverride` lead to the values of the chart. `spec.office.pet` is the chart's value `office.pet`. The values that the form leaves out get their defaults.
- `onEventNavigateTo` waits until Krateo has installed the game, and then opens **Compositions**. [Open a page after a change](../actions/open-a-page-after-a-change.md#wait-until-a-composition-is-installed-oneventnavigateto) explains its fields.

## Clean up

```sh
kubectl delete goldenpath third-game -n demo-system
kubectl delete flex page-quick-order -n demo-system
kubectl delete form quick-order -n demo-system
```

## Next steps

- [Form autocomplete and dependencies](../form-autocomplete-and-dependencies.md)
- [Form](../widgets/04-forms/form.md): every field of the widget
