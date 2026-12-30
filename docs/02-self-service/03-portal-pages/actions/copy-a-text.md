---
title: Copy a text
description: A button that puts a command, an address or any other text on the clipboard.
sidebar_position: 9
type: how-to
---

A `copy` action puts `text` on the clipboard, such as a command or the address of a service:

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

Click **Copy the command** on the [demo page](./index.md#set-up-the-demo-page). The portal shows the `successMessage`, or "Copied to the clipboard." if you leave it out:

![The button Copy the command, and the message Paste it into a terminal](./img/copy.png)
