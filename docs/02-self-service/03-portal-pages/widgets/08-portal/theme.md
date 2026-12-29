---
title: Theme
description: The colors and the font of the whole portal.
sidebar_position: 3
type: how-to
---

A `Theme` sets the colors and the font of the portal, for every user. It draws nothing itself. The portal reads one object, named `app-theme` in the namespace `krateo-system`. The portal's **Settings** page has a form that writes the same object.

![The portal with a dark blue sidebar and a green button](./img/theme.png)

## Create it

Check first whether your portal has a theme already. If it does, the example below replaces it:

```sh
kubectl get theme app-theme -n krateo-system --ignore-not-found
```

This theme makes the buttons green and the sidebar dark blue:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Theme
metadata:
  name: app-theme
  namespace: krateo-system
spec:
  widgetData:
    token:
      colorPrimary: "#0f8a5f"
    custom:
      sidebar:
        bgGradientStart: "#12304a"
        bgGradientEnd: "#0b1f30"
EOF
```

Reload the portal to see it. When you change the theme later, the open portal follows by itself. To go back to Krateo's own look, delete the theme:

```sh
kubectl delete theme app-theme -n krateo-system
```

## Fields

| Field | What it does |
|---|---|
| `token.colorPrimary` | The color of buttons, links and selected items |
| `token.colorBgLayout`, `token.colorBgContainer` | The background of the page, and of the cards and tables on it |
| `token.colorText`, `token.colorBorder` | The color of the text, and of the lines around cards and tables |
| `token.fontFamily`, `token.fontSize` | The font, and its size in pixels |
| `custom.sidebar.bgGradientStart`, `custom.sidebar.bgGradientEnd` | The background of the sidebar, from the top color to the bottom color |
| `custom.menu.itemColor`, `custom.menu.itemHoverColor` | The color of the sidebar's entries, and of the entry under the pointer |
| `custom.menu.itemSelectedBg`, `custom.menu.itemSelectedColor` | The background and the text color of the selected entry |
| `mode` | `light` or `dark` for every user, instead of each user's own choice |
| `logo.url`, `logo.alt` | The logo on the sign-in page, and its description for screen readers |
