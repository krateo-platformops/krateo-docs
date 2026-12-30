---
title: Close a drawer or a dialog
description: A button inside a drawer or a dialog that closes it.
sidebar_position: 9
type: how-to
---

Every drawer and dialog has a cross in its corner that closes it. A `dismiss` action does the same from a button of your own inside it.

The example uses the button on the [demo page](./index.md#set-up-the-demo-page). It opens a dialog that shows a text with a second button below it:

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
  name: understood
  namespace: action-demo
spec:
  widgetData:
    label: Understood
    clickActionId: close
    actions:
      dismiss:
        - id: close
          type: dismiss
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: rules-with-button
  namespace: action-demo
spec:
  widgetData:
    allowedResources: [markdowns, buttons]
    vertical: true
    gap: middle
    items:
      - resourceRefId: rules
      - resourceRefId: understood
  resourcesRefs:
    items:
      - id: rules
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: markdowns
        name: rules
        namespace: action-demo
        verb: GET
      - id: understood
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: understood
        namespace: action-demo
        verb: GET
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
        resource: flexes
        name: rules-with-button
        namespace: action-demo
        verb: GET
EOF
```

Click **Rules for production**, and then **Understood**:

![A window with the rules for production and a button Understood below the text](./img/dismiss.png)

The `dismiss` action needs no other fields: it closes the drawer or the dialog that the button is in. The `Flex` has no `krateo.io/nav-…` annotations, so it's only the content of the dialog, not a page.

A `Form` in a drawer needs no `dismiss` action: it closes the drawer after the user submits it.
