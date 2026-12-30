---
title: Make several changes
description: Send several requests in order after a single confirmation, or the same request for each value of a list.
sidebar_position: 4
type: how-to
---

One click can send several requests, one after the other, after a single confirmation.

The examples use the button on the [demo page](./index.md#set-up-the-demo-page).

## Send different requests: ops

This button creates an announcement and, in a second ConfigMap, a record of it:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  widgetData:
    label: Announce and record
    icon: fa-list-check
    clickActionId: announce
    actions:
      rest:
        - id: announce
          type: rest
          headers: []
          resourceRefId: configmap
          successMessage: The announcement is online and recorded.
          ops:
            - resourceRefId: configmap
              payload:
                apiVersion: v1
                kind: ConfigMap
                metadata:
                  name: upgrade
                data:
                  text: The cluster gets an upgrade on Sunday.
            - resourceRefId: configmap
              payload:
                apiVersion: v1
                kind: ConfigMap
                metadata:
                  name: upgrade-record
                data:
                  announced: "true"
  resourcesRefs:
    items:
      - id: configmap
        apiVersion: v1
        resource: configmaps
        namespace: action-demo
        verb: POST
EOF
```

Click **Announce and record**. The dialog lists the requests in their order:

![A dialog that lists two resources to create, in order](./img/several.png)

Click **Confirm 2 writes**, and both are there:

```sh
kubectl get configmaps upgrade upgrade-record -n action-demo
```

```
NAME             DATA   AGE
upgrade          1      3s
upgrade-record   1      3s
```

`ops` is the list of requests. Each entry has its own `resourceRefId` and `payload`, so the requests can go to different kinds of resources. Here both create a ConfigMap, and share one entry in `resourcesRefs`.

If one request fails, the portal doesn't send the ones after it, and says which one failed. It doesn't take back the earlier ones, so put the request that the others depend on first.

## Repeat a request for each value of a list: fanOutPath

In this form, the user chooses the teams that get an announcement. Its action creates one ConfigMap for each of them:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: announce-to-teams
  namespace: action-demo
spec:
  widgetData:
    schema:
      type: object
      required: [teams, text]
      properties:
        teams:
          type: array
          title: Teams
          items: {type: string, enum: [shop, payments, support]}
        text: {type: string, title: Announcement}
    submitActionId: announce
    actions:
      rest:
        - id: announce
          type: rest
          headers: []
          resourceRefId: announcement
          fanOutPath: teams
          payloadToOverride:
            - name: metadata.name
              value: ${ "announcement-" + .json.teams }
            - name: data.text
              value: ${ .json.text }
          successMessage: The teams have the announcement.
  resourcesRefs:
    items:
      - id: announcement
        apiVersion: v1
        resource: configmaps
        namespace: action-demo
        verb: POST
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  widgetData:
    label: Announce to teams
    icon: fa-bullhorn
    clickActionId: open
    actions:
      openDrawer:
        - id: open
          type: openDrawer
          title: Announce to teams
          resourceRefId: form
  resourcesRefs:
    items:
      - id: form
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: forms
        name: announce-to-teams
        namespace: action-demo
        verb: GET
EOF
```

Click **Announce to teams**, choose two teams and write a text:

![The form Announce to teams, with the teams shop and payments, and the text of the announcement](./img/several-form.png)

Click **Submit** and confirm:

```sh
kubectl get configmaps announcement-shop announcement-payments -n action-demo
```

```
NAME                    DATA   AGE
announcement-shop       1      3s
announcement-payments   1      3s
```

`fanOutPath` is the name of the form field that holds the list. The portal sends the request once for each value in it, and in each request `.json.teams` is that one value, such as `shop`.
