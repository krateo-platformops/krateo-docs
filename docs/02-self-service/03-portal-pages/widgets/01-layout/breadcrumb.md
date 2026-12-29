---
title: Breadcrumb
description: A path of links that shows where a page belongs and leads back up.
sidebar_position: 10
type: how-to
---

A `Breadcrumb` is a line of links, such as **Teams / Payments / checkout**, that shows where a page belongs and leads back up. The portal already draws one on every page whose path has more than one part, such as `/widget-demo/checkout`, so check [the last section](#the-breadcrumb-that-the-portal-draws) first. Use the widget for links that don't follow from the page's path.

![The path Teams / Payments / checkout](./img/breadcrumb.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Breadcrumb
metadata:
  name: checkout-path
  namespace: widget-demo
spec:
  widgetData:
    items:
      - title: Teams
        href: /widget-demo
      - title: Payments
        href: /widget-demo
      - title: checkout
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [breadcrumbs]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: breadcrumbs
        name: checkout-path
        namespace: widget-demo
        verb: GET
'
```

**Teams** and **Payments** are links. Both lead back to the demo page here, because the example has no other pages. The last item is the page the user is on, so it has no `href`.

## The breadcrumb that the portal draws

Give a page a path below that of another page, and it gets a breadcrumb without a widget:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: checkout-page
  namespace: widget-demo
  annotations:
    krateo.io/nav-path: /widget-demo/checkout
spec:
  widgetData:
    allowedResources: []
    items: []
  resourcesRefs:
    items: []
EOF
```

Open `/widget-demo/checkout` in the portal. The page is empty, but it has the breadcrumb **WIDGET DEMO / checkout**. The first part has the name that `/widget-demo` has in the sidebar, and leads there.

## Fields

| Field | What it does |
|---|---|
| `items` | The parts of the path, from the top page down. Required. |
| `items[].title` | The text. Required. |
| `items[].href` | The page the text leads to, such as `/teams`. Without it, the text isn't a link. |
| `separator` | The text between two parts, `/` by default |
