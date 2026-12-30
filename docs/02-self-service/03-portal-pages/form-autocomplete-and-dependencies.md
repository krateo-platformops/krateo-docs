---
title: Form autocomplete and dependencies
description: Fill the choices of a form field with a RESTAction, and make the choices of one field depend on another.
sidebar_position: 5
type: how-to
---

An `enum` works for choices that never change. For choices that only the cluster knows, such as its namespaces, a field can ask a RESTAction.

The examples continue the notice board. To keep them short, they start from the form of [Add a form](./add-a-form.md), with the fields **Notice** and **From**. Each one replaces the whole form, and the marked lines are new.

## Fill a field with choices

A notice can be about a namespace. The RESTAction returns the names of the namespaces, and `autocomplete` offers them in the field **Namespace**:

```sh {22,26-30,54-59}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: namespace-names
  namespace: notice-board
spec:
  api:
    - name: namespaces
      path: /api/v1/namespaces
  filter: "[.namespaces.items[].metadata.name]"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: new-notice
  namespace: notice-board
spec:
  widgetData:
    schema:
      type: object
      required: [text, from, about]
      properties:
        text: {type: string, title: Notice}
        from: {type: string, title: From}
        about: {type: string, title: Namespace}
    autocomplete:
      - name: about
        resourceRefId: namespaces
        closed: true
    submitActionId: create
    actions:
      rest:
        - id: create
          type: rest
          headers: []
          resourceRefId: notice
          payload:
            metadata:
              labels: {notice: "true"}
          payloadToOverride:
            - name: metadata.name
              value: ${ "notice-" + (now | floor | tostring) }
            - name: data
              value: ${ .json }
          successMessage: The notice is on the board.
  resourcesRefs:
    items:
      - id: notice
        apiVersion: v1
        resource: configmaps
        namespace: notice-board
        verb: POST
      - id: namespaces
        apiVersion: templates.krateo.io/v1
        resource: restactions
        name: namespace-names
        namespace: notice-board
        verb: GET
EOF
```

Click **New notice** and open the list:

![The field Namespace with an open list of the namespaces in the cluster](./img/form-choices.png)

- `name` is the field, and `resourceRefId` leads to the RESTAction, through `resourcesRefs`.
- The RESTAction has a final filter, so that its result is a plain list. For a label that differs from the value, return objects, such as `{"label": "Europe", "value": "eu"}`.
- With `closed: true`, the user can only choose from the list. Without it, the list only suggests, and the user can type another value.

The RESTAction runs with the permissions of the user, so a user who may not list namespaces gets no choices. [Who sees what](../04-restactions/who-sees-what.md) shows how to list only what a user may see.

## Make the choices depend on another field

Often the choices of one field depend on another: the zones of a region, or the Deployments of a namespace. This version adds the field **Deployment**, which lists the Deployments of the chosen namespace:

```sh {22,27,32-38,68-73}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: deployment-names
  namespace: notice-board
spec:
  api:
    - name: deployments
      path: ${ "/apis/apps/v1/namespaces/" + (.namespace // "default") + "/deployments" }
  filter: "[.deployments.items[].metadata.name]"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: new-notice
  namespace: notice-board
spec:
  widgetData:
    schema:
      type: object
      required: [text, from, about, deployment]
      properties:
        text: {type: string, title: Notice}
        from: {type: string, title: From}
        about: {type: string, title: Namespace}
        deployment: {type: string, title: Deployment}
    autocomplete:
      - name: about
        resourceRefId: namespaces
        closed: true
    dependencies:
      - name: deployment
        dependsOn:
          name: about
        resourceRefId: deployments
        extra:
          key: namespace
    submitActionId: create
    actions:
      rest:
        - id: create
          type: rest
          headers: []
          resourceRefId: notice
          payload:
            metadata:
              labels: {notice: "true"}
          payloadToOverride:
            - name: metadata.name
              value: ${ "notice-" + (now | floor | tostring) }
            - name: data
              value: ${ .json }
          successMessage: The notice is on the board.
  resourcesRefs:
    items:
      - id: notice
        apiVersion: v1
        resource: configmaps
        namespace: notice-board
        verb: POST
      - id: namespaces
        apiVersion: templates.krateo.io/v1
        resource: restactions
        name: namespace-names
        namespace: notice-board
        verb: GET
      - id: deployments
        apiVersion: templates.krateo.io/v1
        resource: restactions
        name: deployment-names
        namespace: notice-board
        verb: GET
EOF
```

Choose `krateo-system` as the namespace, and open the list of **Deployment**:

![The form with the namespace krateo-system, and an open list of the Deployments in it](./img/form-dependent.png)

1. The field **Deployment** waits until **Namespace** has a value.
2. The form then runs the RESTAction `deployment-names`, and sends the value as the [extra](../04-restactions/pass-values-to-a-restaction.md) `namespace`. That's the name in `extra.key`.
3. When the user chooses another namespace, the form clears **Deployment** and gets the new list.

This list is closed, unless you set `closed: false`.

An extra can't be called `username`, `groups`, `displayName`, `email`, `sub` or `uid`. RESTActions read [the user's identity](../04-restactions/advanced/use-the-users-identity.md) under these names, so the form refuses them.

## When there are no choices

If the RESTAction fails, or doesn't answer within 15 seconds, the field says so, and the user can type the value instead.

If the RESTAction returns an empty list, the user can't fill in a closed field. To let the user type a value then too, add `fallback: manual` to the entry of the field, next to `closed`.

## Next steps

- [Add a button](./add-a-button.md)
