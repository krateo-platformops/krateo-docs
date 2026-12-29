---
title: Make several changes
description: A button that sends several requests in order after a single confirmation.
sidebar_position: 4
type: how-to
---

`ops` is a list of requests that a `rest` action sends one after the other, after a single confirmation. This button creates an announcement and, in a second ConfigMap, a record of it:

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

Each entry of `ops` has its own `resourceRefId` and `payload`, so the requests can go to different kinds of resources. Here both create a ConfigMap, and share one entry in `resourcesRefs`.

Click **Announce and record** on the [demo page](./index.md#set-up-the-demo-page). The dialog lists the requests in their order:

![A dialog that lists two resources to create, in order](./img/several.png)

If one request fails, the portal doesn't send the ones after it, and says which one failed. It doesn't take back the earlier ones, so put the request that the others depend on first.

To send the same request once for each value of a list, such as one Role for each selected namespace, use `fanOutPath` with the name of the form field that holds the list.
