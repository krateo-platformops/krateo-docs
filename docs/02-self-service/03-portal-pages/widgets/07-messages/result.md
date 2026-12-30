---
title: Result
description: Show how an operation ended, or that there's nothing here yet, with a large icon.
sidebar_position: 2
type: how-to
---

A `Result` is a large icon with a title and a line of text. Use it when it's all that a page or card has to say: an operation worked or failed, or there's nothing here yet. For a message beside other widgets, use an [Alert](./alert.md#alert-result-or-notice).

![A large red cross with the title The backup failed and the text The disk is full](./img/result.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Result
metadata:
  name: backup-result
  namespace: widget-demo
spec:
  widgetData:
    status: info
    title: No backup yet
    subTitle: The first backup of the orders database starts at 01:00.
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [results]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: results
        name: backup-result
        namespace: widget-demo
        verb: GET
'
```

The page shows a gray exclamation mark, with the title and the text below it.

## Fill it from the cluster

The backup tool writes how it went into a ConfigMap. The widget shows it:

```sh {28-30,34-41}
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: orders-backup
  namespace: widget-demo
data:
  outcome: failed
  message: The disk is full.
---
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: result-backup
  namespace: widget-demo
spec:
  api:
    - name: backup
      path: /api/v1/namespaces/widget-demo/configmaps/orders-backup
      filter: .backup.data
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Result
metadata:
  name: backup-result
  namespace: widget-demo
spec:
  apiRef:
    name: result-backup
    namespace: widget-demo
  widgetData:
    status: info
    title: No backup yet
  widgetDataTemplate:
    - forPath: status
      expression: ${ if .backup.outcome == "ok" then "success" else "error" end }
    - forPath: title
      expression: >
        ${ if .backup.outcome == "ok" then "The backup is complete" else "The backup failed" end }
    - forPath: subTitle
      expression: ${ .backup.message }
EOF
```

`.backup` is the data of the ConfigMap, which the RESTAction returned. When the next backup works, the cross turns into a green tick:

```sh
kubectl patch configmap orders-backup -n widget-demo --type merge \
  -p '{"data": {"outcome": "ok", "message": "4.2 GB in 4 minutes."}}'
```

## Fields

| Field | What it does |
|---|---|
| `status` | The icon and its color: `success` (green tick), `error` (red cross), `warning` (yellow triangle) or `info` (gray exclamation mark). `info` by default. |
| `title` | What happened, in a few words |
| `subTitle` | The rest of the message, in a smaller, gray text below the title |
