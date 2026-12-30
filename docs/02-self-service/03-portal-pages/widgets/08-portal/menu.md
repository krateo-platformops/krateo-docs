---
title: Menu
description: The sidebar of the portal. How a page gets its entry, its heading, its place and a counter.
sidebar_position: 2
type: how-to
---

The `Menu` is the sidebar of the portal. The portal has exactly one, named `sidebar-nav` in the namespace `krateo-system`, and you never edit it: it fills itself with the pages it finds in the cluster. Each page describes its own entry in annotations. Don't put a second `Menu` on a page, because it stops the sidebar from working.

![The sidebar with the heading Support, and under it the entry Widget gallery with a counter of 3](./img/menu.png)

## Give a page its entry

The [demo page](../index.md#set-up-the-demo-page) has an entry without a heading. This gives it a new label, puts it under the heading **Support**, and shows a counter:

```sh
kubectl annotate flex demo-page -n widget-demo --overwrite \
  krateo.io/nav-label="Widget gallery" \
  krateo.io/nav-group=Support \
  krateo.io/nav-order=10 \
  krateo.io/nav-badge=3
```

The sidebar changes by itself. To set the demo page back, change the label again and remove the other annotations with a `-` after their name:

```sh
kubectl annotate flex demo-page -n widget-demo --overwrite \
  krateo.io/nav-label="Widget demo" \
  krateo.io/nav-group- \
  krateo.io/nav-order- \
  krateo.io/nav-badge-
```

## Annotations

They go on the `Flex` that is the page. Every value is text, so put numbers and `true` in quotes when you write them in YAML.

| Annotation | What it does |
|---|---|
| `krateo.io/nav-path` | The page's path in the portal, such as `/widget-demo`. Required: without it, the `Flex` isn't a page. |
| `krateo.io/nav-label` | The text of the entry. Without it, the page has a path but no entry. |
| `krateo.io/nav-icon` | A [Font Awesome](https://fontawesome.com/search?o=r&m=free) icon, such as `fa-shapes` |
| `krateo.io/nav-group` | The heading that the entry is listed under. Krateo's own headings come first, in this order: `Operations`, `Observability`, `Builders`, `Administration`, `Support`. A new name adds a heading after them. |
| `krateo.io/nav-order` | The entry's place under its heading: the lower the number, the higher the entry. `100` by default. |
| `krateo.io/nav-badge` | A number next to the entry, such as `"3"` |
| `krateo.io/nav-home` | `true` makes this the page that opens at `/` |
| `krateo.io/nav-alias` | More paths that open the same page, separated by commas without spaces, such as `/gallery,/widgets` |

## Who sees an entry

The menu looks for pages with the permissions of the signed-in user, in every namespace where that user may list `Flex` resources. To show a page only to some groups, put it into a namespace of its own and let only those groups list and get the widgets there. [Portal model: widgets and RESTActions](../../../portal-model-widgets-and-restactions.md#who-sees-what) has the details.
