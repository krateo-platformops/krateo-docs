---
title: QRCode
description: Show an address or a text as a QR code, to open it on a phone.
sidebar_position: 15
type: how-to
---

A `QRCode` shows an address or a text as a code that a phone can read with its camera. Use it for what the user opens on a phone, such as an app under test.

![A QR code in a thin frame](./img/qr-code.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: QRCode
metadata:
  name: app-address
  namespace: widget-demo
spec:
  widgetData:
    value: https://shop.example.com
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [qrcodes]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: qrcodes
        name: app-address
        namespace: widget-demo
        verb: GET
'
```

Point a phone's camera at the code: it offers to open `https://shop.example.com`.

## Fill it from the cluster

An Ingress gives an app its address. Create one, and let the widget read the address from it:

```sh {21-23,25-28}
kubectl create ingress shop -n widget-demo --rule="shop-test.example.com/*=shop:80"

kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: qrcode-ingress
  namespace: widget-demo
spec:
  api:
    - name: ingress
      path: /apis/networking.k8s.io/v1/namespaces/widget-demo/ingresses/shop
      filter: .ingress.spec.rules[0].host
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: QRCode
metadata:
  name: app-address
  namespace: widget-demo
spec:
  apiRef:
    name: qrcode-ingress
    namespace: widget-demo
  widgetData:
    value: ""
  widgetDataTemplate:
    - forPath: value
      expression: ${ "https://" + .ingress }
EOF
```

`.ingress` is what the RESTAction returned, here only the name of the host. The code now leads to `https://shop-test.example.com`.

## Fields

| Field | What it does |
|---|---|
| `value` | The address or the text in the code. Required. |
| `size` | The width and height in pixels, `160` by default. A long text needs a larger code. |
| `bordered` | `false` leaves out the frame |
