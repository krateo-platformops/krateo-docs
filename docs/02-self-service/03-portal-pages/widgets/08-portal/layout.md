---
title: Layout
description: The frame around every page of the portal, with its sidebar, header and content, and how to change what it shows.
sidebar_position: 1
type: how-to
---

The `Layout` is the frame around every page of the portal. It divides the screen into regions, and each region shows one widget. The portal has one, which comes with Krateo. For columns on a page of your own, use a [Row](../01-layout/row.md) or a [Splitter](../01-layout/splitter.md) instead.

![The portal: the sidebar on the left with the logo at the top, the header across the top, and the page below it](./img/layout.png)

## Look at the frame

The portal's frame is the `Layout` named `app-shell`:

```sh
kubectl get layout app-shell -n krateo-system -o yaml
```

Its `widgetData` names the widget of each region, by the `id` that the widget has in `resourcesRefs`:

```yaml
widgetData:
  hasSider: true
  headerContext: header-context
  sider:
    resourceRefId: sider-content
    header: brand
    collapsedHeader: brand-glyph
    width: 236
  effects:
    - app-theme
```

The sider is the column on the left. It shows the logo (`brand`), and under it `sider-content`, a `Flex` that holds the [Menu](./menu.md). The page that the user opens fills the rest of the screen.

## Change what it shows

The Krateo installation manages `app-shell` and undoes changes to it. Change the widgets it shows instead:

| To change | Do this |
|---|---|
| The entries of the sidebar | Annotate the pages: see [Menu](./menu.md) |
| The colors and the font | Create a [Theme](./theme.md) |
| The page a user sees first | Add `krateo.io/nav-home: "true"` to a page: see [Menu](./menu.md#annotations) |

## Fields

| Field | What it does |
|---|---|
| `sider.resourceRefId` | The widget in the column on the left |
| `sider.header`, `sider.collapsedHeader` | The widget at the top of that column, and the one to show when the column is reduced to icons |
| `sider.width` | The width of the column, in pixels |
| `headerContext` | The widget at the left end of the header |
| `effects` | Widgets that change the whole portal and draw nothing, such as a `Theme` |
| `header`, `content`, `footer` | The widgets of the other regions |
