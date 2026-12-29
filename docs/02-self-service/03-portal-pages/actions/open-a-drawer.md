---
title: Open a drawer
description: A button that shows a widget in a panel at the side of the page.
sidebar_position: 6
type: how-to
---

An `openDrawer` action shows a widget in a panel at the side of the page. The user keeps the page in view, so a drawer is a good place for a form or for details. This one shows a [Markdown](../widgets/02-data/markdown.md) text:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Markdown
metadata:
  name: checklist
  namespace: action-demo
spec:
  widgetData:
    markdown: |
      1. Tell the teams that use the databases.
      2. Check that the last backup is complete.
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  widgetData:
    label: Checklist
    icon: fa-list-check
    clickActionId: show
    actions:
      openDrawer:
        - id: show
          type: openDrawer
          title: Before the maintenance
          resourceRefId: checklist
  resourcesRefs:
    items:
      - id: checklist
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: markdowns
        name: checklist
        namespace: action-demo
        verb: GET
EOF
```

`resourceRefId` names the widget to show, by the `id` of its entry in `resourcesRefs`. Any widget works, also a `Flex` with several widgets in it.

Click **Checklist** on the [demo page](./index.md#set-up-the-demo-page):

![A panel at the right side of the page, with the title Before the maintenance and a list with two steps](./img/drawer.png)

`size: large` makes the drawer wider. [Build a portal page](../build-a-portal-page.md#3-add-a-form) opens a form in a drawer.
