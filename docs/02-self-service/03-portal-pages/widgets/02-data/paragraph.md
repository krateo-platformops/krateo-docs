---
title: Paragraph
description: Show a line or a block of text, with links and times that stay up to date.
sidebar_position: 11
type: how-to
---

A `Paragraph` is a text in one style, such as an explanation above a table. For a text with headings, lists or commands, use [Markdown](./markdown.md). For a message the user must not miss, use an [Alert](../07-messages/alert.md).

![A gray line of text: The payments team runs the orders database. Settings last changed 4 weeks ago.](./img/paragraph.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Paragraph
metadata:
  name: database-note
  namespace: widget-demo
spec:
  widgetData:
    text: >-
      The payments team runs the orders database.
      How to get access is at https://wiki.example.com/orders.
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [paragraphs]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: paragraphs
        name: database-note
        namespace: widget-demo
        verb: GET
'
```

The address in the text is a link, which opens in a new tab. An address without `https://` stays plain text.

## Fill it from the cluster

This time, the text comes from a ConfigMap, together with a time:

```sh {28-30,32-38}
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: orders-database
  namespace: widget-demo
data:
  team: payments
  changed: "2026-12-01T10:00:00Z"
---
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: paragraph-database
  namespace: widget-demo
spec:
  api:
    - name: database
      path: /api/v1/namespaces/widget-demo/configmaps/orders-database
      filter: .database.data
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Paragraph
metadata:
  name: database-note
  namespace: widget-demo
spec:
  apiRef:
    name: paragraph-database
    namespace: widget-demo
  widgetData:
    text: ""
    type: secondary
  widgetDataTemplate:
    - forPath: text
      expression: >
        ${ "The " + .database.team + " team runs the orders database. "
           + "Settings last changed {ago:" + .database.changed + "}." }
EOF
```

`.database` is the data of the ConfigMap, which the RESTAction returned. The browser replaces `{ago:2026-12-01T10:00:00Z}` with how long ago that was, and the full date shows when the pointer is over it. The other forms are `{age:…}` ("4 weeks"), `{moment:…}` ("1 Dec, 11:00") and `{date:…}` ("1 Dec"), all in the user's own time zone.

## Fields

| Field | What it does |
|---|---|
| `text` | The text. Line breaks are kept. Required. |
| `type` | The color of the text: `secondary` (gray and smaller), `success`, `warning` or `danger` |
| `level` | Makes the text a heading, from `1` (large) to `5` (small) |
| `variant` | `eyebrow` shows the text in small capitals, as a label above a table |
| `size` | `small` for a footnote or a hint |
| `strong`, `italic`, `underline`, `delete`, `mark`, `code` | `true` shows the text in bold, in italics, underlined, struck through, highlighted, or as code |
| `copyable` | `true` adds a button that copies the text |
| `detailsItems`, `detailsLabel` | A list under the text that the user can open. Each item has a `text` and, if it's a link, an `href`. The label is **Details** by default. |
| `hideWhenEmpty` | `true` leaves no gap on the page while the text is empty |
