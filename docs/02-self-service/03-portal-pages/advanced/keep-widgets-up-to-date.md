---
title: Keep widgets up to date
description: What makes a widget update without a reload, when it doesn't, and how a list shows a stream of events.
sidebar_position: 3
type: how-to
---

Widgets follow changes in the cluster by themselves. This page covers the one case where they don't, and a list that shows events as they happen.

## When a widget doesn't update

The portal's back end, snowplow, watches the objects behind each widget. When one changes, the page fetches the widget again. There's nothing to configure.

One kind of call is an exception: a `path` with a `fieldSelector` on a field other than the name or the namespace. This one gets the Pods that run, and its widget changes only after a reload:

```yaml
api:
  - name: pods
    path: /api/v1/namespaces/demo-system/pods?fieldSelector=status.phase%3DRunning
```

Get all the Pods instead, and pick the right ones in the filter:

```yaml
api:
  - name: pods
    path: /api/v1/namespaces/demo-system/pods
    filter: '[.pods.items[] | select(.status.phase == "Running")]'
```

## Show events as they happen

A `Listy` can take its items from a stream instead of a RESTAction. This page shows the Kubernetes events of the cluster, the newest first:

```sh
kubectl create namespace event-feed

kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: page-event-feed
  namespace: event-feed
  annotations:
    krateo.io/nav-path: /event-feed
    krateo.io/nav-label: Event feed
    krateo.io/nav-icon: fa-bolt
spec:
  widgetData:
    allowedResources: [listies]
    items:
      - resourceRefId: feed
  resourcesRefs:
    items:
      - id: feed
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: listies
        name: event-feed
        namespace: event-feed
        verb: GET
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Listy
metadata:
  name: event-feed
  namespace: event-feed
spec:
  widgetData:
    dataSource: []
    sseEndpoint: /notifications
    sseTopic: krateo
    maxItems: 50
    itemTemplate:
      primaryText: "{reason}"
      subPrimaryText: "{message}"
EOF
```

- `sseEndpoint` and `sseTopic` name Krateo's event stream, which comes with its observability components.
- Each event becomes an item, and `itemTemplate` reads the fields of the [Event](https://kubernetes.io/docs/reference/kubernetes-api/cluster-resources/event-v1/).
- The list starts empty, and keeps at most `maxItems` items, 200 by default.

Reload the portal and open **Event feed**. To remove the page, delete its namespace:

```sh
kubectl delete namespace event-feed
```

## Next steps

- [All widgets](../widgets/index.md)
- [How snowplow serves the portal](../../05-under-the-hood/how-snowplow-serves-the-portal.md)
