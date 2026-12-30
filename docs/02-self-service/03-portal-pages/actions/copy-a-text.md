---
title: Copy a text
description: A button that puts a command, an address or any other text on the clipboard.
sidebar_position: 10
type: how-to
---

A `copy` action puts a text on the clipboard, such as a command or the address of a service.

The example uses the button on the [demo page](./index.md#set-up-the-demo-page). It copies a command:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  widgetData:
    label: Copy the command
    icon: fa-copy
    type: default
    clickActionId: copy
    actions:
      copy:
        - id: copy
          type: copy
          text: kubectl get configmaps -n action-demo
          successMessage: Paste it into a terminal.
EOF
```

Click **Copy the command**. The `text` is on the clipboard, and the portal shows the `successMessage`, or "Copied to the clipboard." if you leave it out:

![The button Copy the command, and the message Paste it into a terminal](./img/copy.png)
