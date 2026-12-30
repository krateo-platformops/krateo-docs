---
title: PageHeader
description: The title of a page, with a subtitle, a count, status labels and the page's buttons.
sidebar_position: 9
type: how-to
---

A `PageHeader` is the title of a page. It can add a line of text, a count and a status, and it keeps the buttons of the page together on the right. Put one at the top of every page, as the first item of its `Flex`.

![A header with the title Databases, a green Backups on label, a subtitle and a button Get help on the right](./img/page-header.png)

## Create it

The header has a [Button](../05-actions/button.md) that opens a text in a drawer, a panel at the side of the window:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Paragraph
metadata:
  name: databases-help-text
  namespace: widget-demo
spec:
  widgetData:
    text: Ask in the channel of the database team. Somebody answers within an hour on working days.
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: databases-help
  namespace: widget-demo
spec:
  widgetData:
    label: Get help
    clickActionId: open
    actions:
      openDrawer:
        - id: open
          type: openDrawer
          resourceRefId: text
          title: Get help
  resourcesRefs:
    items:
      - id: text
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: paragraphs
        name: databases-help-text
        namespace: widget-demo
        verb: GET
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: PageHeader
metadata:
  name: databases-header
  namespace: widget-demo
spec:
  widgetData:
    title: Databases
    subtitle: The PostgreSQL databases of all teams
    tags:
      - label: Backups on
        color: green
    items:
      - resourceRefId: help
  resourcesRefs:
    items:
      - id: help
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: databases-help
        namespace: widget-demo
        verb: GET
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [pageheaders]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: pageheaders
        name: databases-header
        namespace: widget-demo
        verb: GET
'
```

The label is next to the title, and the button is at the right edge. Click **Get help** to open the drawer.

## Show how many there are

A page that lists objects can say in its title how many it found. Create two ConfigMaps that stand for databases:

```sh
kubectl create configmap header-orders -n widget-demo
kubectl create configmap header-catalog -n widget-demo
kubectl label configmap header-orders header-catalog -n widget-demo type=database
```

The RESTAction lists them, and `counter` shows how many there are. This header leaves out the label and the button, to keep the example short:

```sh {19-21,25-27,29}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: pageheader-databases
  namespace: widget-demo
spec:
  api:
    - name: databases
      path: /api/v1/namespaces/widget-demo/configmaps?labelSelector=type%3Ddatabase
      filter: "[.databases.items[].metadata.name]"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: PageHeader
metadata:
  name: databases-header
  namespace: widget-demo
spec:
  apiRef:
    name: pageheader-databases
    namespace: widget-demo
  widgetData:
    title: Databases
    subtitle: The PostgreSQL databases of all teams
  widgetDataTemplate:
    - forPath: counter
      expression: ${ .databases | length }
  resourcesRefs:
    items: []
EOF
```

![The title Databases, followed by the number 2 in brackets](./img/page-header-counter.png)

`.databases` is the list of names that the RESTAction returned, and `length` counts them. The number changes without a reload when a ConfigMap with this label is created or deleted.

## Fields

| Field | What it does |
|---|---|
| `title` | The title. Required. |
| `subtitle` | A line of gray text below the title |
| `counter` | A number in brackets after the title |
| `counterLabel` | A word after the number, inside the brackets: `(2 ready)` |
| `tags` | Status labels, each with a `label` and a `color` such as `green`, `orange`, `red` or `gray` |
| `tagsPlacement` | Where the labels are: next to the title (`title`, the default) or below the subtitle (`below`) |
| `items` | The widgets on the right, usually buttons. Each `resourceRefId` is an `id` from `resourcesRefs`. |
| `note` | A gray text after the labels. `text` is the note, and `tooltip` a longer explanation that shows when the pointer is on it. |
| `subtitleLinks` | Links inside the subtitle. `{docs}` in the text becomes the link whose `token` is `docs`, with its `label` and `href`. |
