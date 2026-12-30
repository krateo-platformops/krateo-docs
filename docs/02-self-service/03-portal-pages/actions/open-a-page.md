---
title: Open a page
description: A button that opens another page of the portal, or another site.
sidebar_position: 6
type: how-to
---

A `navigate` action opens another page.

The examples use the button on the [demo page](./index.md#set-up-the-demo-page).

## Open a page of the portal

This example has a second page and the button that leads to it:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: action-demo-plan
  namespace: action-demo
  annotations:
    krateo.io/nav-path: /action-demo/plan
spec:
  widgetData:
    allowedResources: [pageheaders]
    items:
      - resourceRefId: header
  resourcesRefs:
    items:
      - id: header
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: pageheaders
        name: plan-header
        namespace: action-demo
        verb: GET
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: PageHeader
metadata:
  name: plan-header
  namespace: action-demo
spec:
  widgetData:
    title: Maintenance plan
    subtitle: The databases restart tonight at 22:00.
  resourcesRefs:
    items: []
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  widgetData:
    label: Show the plan
    icon: fa-arrow-right
    clickActionId: open
    actions:
      navigate:
        - id: open
          type: navigate
          path: /action-demo/plan
EOF
```

Reload the portal, so that it finds the new page, and click **Show the plan**:

![The page Maintenance plan, opened by the button](./img/page.png)

`path` is the path of the page, from its annotation `krateo.io/nav-path`. The new page isn't in the sidebar, because it has no `krateo.io/nav-label`.

To open the page of a row in a table, use `rowNavigateTo`: see [Give each row its own page](../give-each-row-its-own-page.md).

## Open another site

A `path` that starts with `https://` opens in a new browser tab:

```sh {9-10,16}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  widgetData:
    label: Kubernetes docs
    type: link
    clickActionId: open
    actions:
      navigate:
        - id: open
          type: navigate
          path: https://kubernetes.io/docs/
EOF
```
