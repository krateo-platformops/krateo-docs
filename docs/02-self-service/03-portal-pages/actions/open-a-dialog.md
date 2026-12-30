---
title: Open a dialog
description: A button that shows a widget in a window in the middle of the page.
sidebar_position: 8
type: how-to
---

An `openModal` action shows a widget in a window in the middle of the page, and dims everything behind it. Use it for something short that the user should read before going on.

The example uses the button on the [demo page](./index.md#set-up-the-demo-page). Its dialog shows a [Markdown](../widgets/02-data/markdown.md) text:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Markdown
metadata:
  name: rules
  namespace: action-demo
spec:
  widgetData:
    markdown: |
      Changes to production need the approval of a second user.
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  widgetData:
    label: Rules for production
    icon: fa-circle-info
    clickActionId: show
    actions:
      openModal:
        - id: show
          type: openModal
          title: Rules for production
          resourceRefId: rules
  resourcesRefs:
    items:
      - id: rules
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: markdowns
        name: rules
        namespace: action-demo
        verb: GET
EOF
```

Click **Rules for production**:

![A window in the middle of the page with the rules for production](./img/dialog.png)

`resourceRefId` names the widget to show, by the `id` of its entry in `resourcesRefs`.

`size` is `default` (520 pixels wide), `large` (80% of the screen), `fullscreen`, or `custom` with a width in `customWidth`, such as `700px`.
