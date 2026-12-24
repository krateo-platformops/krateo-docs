---
title: 'Portal model: widgets, RESTActions, live updates'
description: How the portal draws its pages from Kubernetes resources, why two people can see different pages, and how a page stays up to date.
sidebar_position: 5
type: explanation
---

The portal has no pages built in. Its sidebar, tables, forms and buttons are Kubernetes resources, and the web application only draws what they describe. That's why you can change a page with `kubectl`, ship pages in a Helm chart, and keep them in Git like everything else.

## Two kinds of resource

**Widgets** describe what is on the screen. There are more than 50 kinds: `Table`, `Form`, `Button`, `LineChart`, `Markdown` and so on, all in the API group `widgets.templates.krateo.io`. Each has the same structure:

| Field in `spec` | What it's for |
|---|---|
| `widgetData` | How the widget looks and behaves: labels, columns, actions |
| `resourcesRefs` | The resources it uses, such as the widgets inside it or the object a button creates |
| `apiRef` | The RESTAction that supplies its data |
| `widgetDataTemplate` | Which parts of `widgetData` to replace with that data |
| `resourcesRefsTemplate` | The same for `resourcesRefs`, for example one card for each item in a list |

**RESTActions** get the data. A RESTAction describes one or more API calls, to the Kubernetes API or to any other service, and reshapes the answers with [jq](https://jqlang.org/).

A page is a tree of these. The root is a `Flex`, which holds other widgets, and some of them get their data from a RESTAction:

```mermaid
flowchart TD
  page["Flex<br/>page-notices"] --> header[PageHeader]
  page --> table[Table]
  page --> button[Button]
  button --> form[Form]
  table --> ra["RESTAction<br/>notices"]
  ra --> api["Kubernetes API"]
```

## What happens when you open a page

Nothing runs when you apply a widget or a RESTAction. They are only descriptions, and no controller acts on them. The work happens when somebody opens the page:

1. The browser asks snowplow, the portal's back end, for the page's root widget.
2. snowplow reads the widget. If it has an `apiRef`, snowplow runs that RESTAction and puts the results into the widget's data.
3. The browser draws the widget, and asks for the widgets inside it in the same way.

This is why `kubectl get table my-table -o yaml` shows the template and not the rows.

## Who sees what

snowplow works with the permissions of the person who is signed in. The Kubernetes API answers the portal exactly as it would answer that person's `kubectl`:

- **Data:** a list contains only what the person may read.
- **Widgets:** a widget that the person may not read is left out of the page.
- **Buttons and forms:** a click writes with the person's own permissions. If RBAC refuses it, the portal can't do it either.
- **Pages:** the sidebar shows the pages in the namespaces where the person may list `Flex` resources. To offer a page only to some groups, put it into its own namespace and give those groups read access there.

So the portal has no permissions of its own to keep in step. RBAC decides.

## How a page gets into the sidebar

A `Flex` becomes a page through annotations. No central menu has to be edited, and removing the resource removes the entry:

| Annotation | Meaning |
|---|---|
| `krateo.io/nav-path` | The page's address, such as `/notices`. Required. |
| `krateo.io/nav-label` | The name in the sidebar. Without it, the page exists but has no entry, which suits detail pages. |
| `krateo.io/nav-icon` | A [Font Awesome](https://fontawesome.com/search?o=r&m=free) icon, such as `fa-bullhorn` |
| `krateo.io/nav-group` | The heading to put it under |
| `krateo.io/nav-order` | A number; lower comes first within the group |

An address can have parameters, such as `/notices/{name}`. The value reaches the page's RESTActions, so that one page can show any notice.

## How a page stays up to date

snowplow follows changes in the cluster. When something behind a widget changes, it tells the open pages which widget is out of date, and the browser asks for that widget again. Nobody has to press reload, and the pages don't keep asking.

It also keeps results in a cache, so that pages open quickly. The cache respects permissions: people with different rights don't share results. Data from services outside the cluster sends no such signal, so a page shows its changes the next time it asks.

## Next steps

- [Build a portal page](./build-a-portal-page.md): a page with a table and a form, step by step
- [Build forms, tables and actions](./build-forms-tables-and-actions.md)
- [Write RESTActions](./write-restactions.md)
- Every widget and its fields: [frontend](/components/self-service/frontend)
