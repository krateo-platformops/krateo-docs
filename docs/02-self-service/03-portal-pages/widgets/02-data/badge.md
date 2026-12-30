---
title: Badge
description: Show a small count in a red pill, or a status dot with a text beside it.
sidebar_position: 6
type: how-to
---

A `Badge` has two forms: a dot with a text, for the status of something, or a small number in a red pill, for things that need attention. Use one form or the other, not both together. For a number with a title, use a [Statistic](./statistic.md).

![A small gray-blue dot with the text Deploying payments](./img/badge.png)

## Create it

With `status` and `text`, the badge is a dot with a text:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Badge
metadata:
  name: payments-deployment
  namespace: widget-demo
spec:
  widgetData:
    status: processing
    text: Deploying payments
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [badges]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: badges
        name: payments-deployment
        namespace: widget-demo
        verb: GET
'
```

The dot pulses, because the status is `processing`.

## Count objects in the cluster

With `count`, the badge is a number. This one counts the notices for the users of the platform. In this example, a notice is a ConfigMap with the label `demo=badge`:

```sh
kubectl create configmap badge-maintenance -n widget-demo --from-literal=text="Maintenance on Sunday"
kubectl create configmap badge-new-region -n widget-demo --from-literal=text="A second region is open"
kubectl label configmap badge-maintenance badge-new-region -n widget-demo demo=badge

kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: badge-notices
  namespace: widget-demo
spec:
  api:
    - name: notices
      path: /api/v1/namespaces/widget-demo/configmaps?labelSelector=demo%3Dbadge
      filter: "[.notices.items[].metadata.name]"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Badge
metadata:
  name: notice-count
  namespace: widget-demo
spec:
  apiRef:
    name: badge-notices
    namespace: widget-demo
  widgetData:
    count: 0
  widgetDataTemplate:
    - forPath: count
      expression: ${ .notices | length }
EOF
```

`.notices` is the list that the RESTAction returned, and `length` counts it. Put this badge on the page instead of the first one:

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [badges]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: badges
        name: notice-count
        namespace: widget-demo
        verb: GET
'
```

The page shows a red **2**:

![The number 2 in a red pill](./img/badge-count.png)

When there are no notices left, the count is 0 and the badge disappears. Set `showZero: true` to keep it.

## Fields

| Field | What it does |
|---|---|
| `status` | The color of the dot: `success` (green), `processing` (gray-blue, pulsing), `warning` (orange), `error` (red) or `default` (gray) |
| `text` | The text beside the dot |
| `count` | The number to show. Above 99 it reads **99+**. |
| `showZero` | `true` shows the badge when `count` is 0. By default, it's hidden. |
| `dot` | `true` shows a red dot instead of the number |
