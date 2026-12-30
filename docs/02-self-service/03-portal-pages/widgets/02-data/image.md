---
title: Image
description: Show a picture from the web, from the portal or from the cluster.
sidebar_position: 14
type: how-to
---

An `Image` shows a picture, such as a logo or a diagram. A click opens it in full size.

![A diagram with three boxes, web, orders and database, joined by arrows](./img/image.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Image
metadata:
  name: orders-diagram
  namespace: widget-demo
spec:
  widgetData:
    src: https://raw.githubusercontent.com/krateoplatformops/krateo/main/docs/media/logo.svg
    alt: The Krateo logo
    width: 300
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [images]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: images
        name: orders-diagram
        namespace: widget-demo
        verb: GET
'
```

The browser loads the picture from the address in `src`, so the user's computer must be able to reach it.

## Show a picture from the cluster

A picture can also travel with the page. This ConfigMap holds a diagram as SVG, a picture format made of text:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: orders-pictures
  namespace: widget-demo
data:
  diagram: |
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 80" font-family="sans-serif" text-anchor="middle">
      <g fill="#fff" stroke="#555">
        <rect x="10" y="20" width="100" height="40" rx="6"/>
        <rect x="160" y="20" width="100" height="40" rx="6"/>
        <rect x="310" y="20" width="100" height="40" rx="6"/>
        <path d="M110 40h44m-6 -5l6 5l-6 5M260 40h44m-6 -5l6 5l-6 5" fill="none"/>
      </g>
      <text x="60" y="45">web</text>
      <text x="210" y="45">orders</text>
      <text x="360" y="45">database</text>
    </svg>
EOF
```

`src` also takes the picture itself, as a `data:` address. The widget builds one from the ConfigMap:

```sh {19-21,23-28}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: image-diagram
  namespace: widget-demo
spec:
  api:
    - name: pictures
      path: /api/v1/namespaces/widget-demo/configmaps/orders-pictures
      filter: .pictures.data
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Image
metadata:
  name: orders-diagram
  namespace: widget-demo
spec:
  apiRef:
    name: image-diagram
    namespace: widget-demo
  widgetData:
    src: ""
    alt: The web service calls orders, which uses a database
    width: 600
  widgetDataTemplate:
    - forPath: src
      expression: ${ "data:image/svg+xml;base64," + (.pictures.diagram | @base64) }
EOF
```

`.pictures` is the data of the ConfigMap, which the RESTAction returned, and `diagram` is the key with the picture. `@base64` encodes it, so that it can be part of an address.

## Fields

| Field | What it does |
|---|---|
| `src` | The address of the picture: a full `https://` address, a path of the portal such as `/favicon.svg`, or a `data:` address. Required. |
| `alt` | A description of the picture, for screen readers and for when it doesn't load |
| `width`, `height` | The size, in pixels (`300`) or as a text such as `50%`. With only one of them, the picture keeps its proportions. |
| `preview` | `false` turns off the full-size view on a click, for example for a logo |
| `fallback` | The address of another picture, to show if the first doesn't load |
| `title` | A text to show when the pointer is over the picture |
