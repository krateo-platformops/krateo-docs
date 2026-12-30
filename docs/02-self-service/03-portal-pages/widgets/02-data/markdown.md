---
title: Markdown
description: Show a formatted text, such as a runbook with headings, lists and commands to copy.
sidebar_position: 12
type: how-to
---

A `Markdown` widget shows a text written in Markdown: headings, lists, tables, links and code. Use it for instructions. For a single line of text, a [Paragraph](./paragraph.md) is enough.

![A runbook with the heading Orders is slow, two numbered steps, and a command with a copy button](./img/markdown.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Markdown
metadata:
  name: orders-runbook
  namespace: widget-demo
spec:
  widgetData:
    markdown: |
      ## Orders is slow

      1. Look for errors in the [logs](https://logs.example.com/orders).
      2. Restart the service:

         ```sh
         kubectl rollout restart deployment orders
         ```
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [markdowns]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: markdowns
        name: orders-runbook
        namespace: widget-demo
        verb: GET
'
```

Move the pointer over the command: a button appears that copies it. Every block of code has one.

## Fill it from the cluster

This ConfigMap holds the runbook, so that the team can change it without knowing about widgets:

```sh {33-35,37-40}
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: orders-docs
  namespace: widget-demo
data:
  runbook: |
    ## Orders is slow

    | Sign | What to do |
    |---|---|
    | Many errors in the logs | Restart the service |
    | Slow queries | Call the **database team** |
---
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: markdown-runbook
  namespace: widget-demo
spec:
  api:
    - name: docs
      path: /api/v1/namespaces/widget-demo/configmaps/orders-docs
      filter: .docs.data
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Markdown
metadata:
  name: orders-runbook
  namespace: widget-demo
spec:
  apiRef:
    name: markdown-runbook
    namespace: widget-demo
  widgetData:
    markdown: ""
  widgetDataTemplate:
    - forPath: markdown
      expression: ${ .docs.runbook }
EOF
```

The page shows the text from the ConfigMap, now with a table. `.docs` is the data of the ConfigMap, which the RESTAction returned, and `runbook` is the key with the text.

## Fields

| Field | What it does |
|---|---|
| `markdown` | The text. Tables, task lists and struck-through text work too, as on GitHub. HTML is shown as plain text, except for links. Required. |
| `allowCopy` | `true` adds a button that copies the whole text |
| `allowDownload` | `true` adds a button that saves the text as a file |
| `downloadFileExtension` | The ending of that file, such as `md`. `txt` by default. |
| `align` | `left`, `center` or `right` |
| `tone` | `secondary` shows the text smaller and in gray |
| `plain` | `true` shows the text exactly as it is, with the Markdown characters |

A picture in the text shows only if the portal itself serves it, such as `![logo](/favicon.png)`. For a picture from another address, the text has a link instead. To show it, use an [Image](./image.md).
