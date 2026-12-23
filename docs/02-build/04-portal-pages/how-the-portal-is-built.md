---
title: How the portal is built
description: Every page of the Krateo portal is made of Kubernetes resources called widgets. How a page is put together, where its data comes from, and why each person sees only what they may see.
sidebar_position: 1
type: explanation
---

The Krateo portal has no pages of its own. Every page you see, the Blueprints page and the Compositions page included, is made of Kubernetes resources called **widgets**. To add a page, change one or take one away, you create, edit or delete those resources, with `kubectl`, a Helm chart or Git, as you do with anything else in Kubernetes.

This page explains the model. The next pages build a page step by step.

## Widgets are Kubernetes resources

Each kind of widget is a custom resource in the API group `widgets.templates.krateo.io/v1beta1`. There is one kind for each building block: `Table`, `Button`, `Form`, `Flex` (a container that stacks other widgets), `PageHeader`, `PieChart` and about fifty more. You can list them like any other resource:

```sh
kubectl get tables,buttons,forms -A
```

Every widget has the same parts in its `spec`:

| Field | What it holds |
|---|---|
| `widgetData` | What the widget shows: a table's columns, a button's label, a form's fields. Each kind has its own fields, and the API server checks them when you apply the widget. |
| `apiRef` | Optional. The RESTAction the widget gets its data from. |
| `widgetDataTemplate` | Optional. jq expressions that fill fields of `widgetData` from the RESTAction's data. |
| `resourcesRefs` | The other resources the widget points to: the child widgets it contains, and the objects its buttons and forms write to. |

The [list of all widgets](./all-widgets.md) says what each kind does.

## A page is a tree of widgets

A page starts at one widget, usually a `Flex`, called the page root. The page root lists the widgets it contains, and each of those can contain more. A container names its children twice:

- In `resourcesRefs`, each child gets an `id` and the coordinates of the resource: its API version, its plural resource name, its namespace and its name.
- In `widgetData.items`, the container lists the `id`s in the order it draws them.

```mermaid
flowchart LR
  root["Flex<br/>page-games"] --> header["PageHeader<br/>games-header"]
  root --> table["Table<br/>games-table"]
  table -- apiRef --> ra["RESTAction<br/>my-games"]
  ra --> api["Kubernetes API"]
```

The portal fetches each widget on its own. So a page with ten widgets makes ten requests, and a widget that fails shows an error in its own place without taking the rest of the page down.

## Data comes from RESTActions

A widget that shows live data, such as a table of compositions, names a **RESTAction** in its `apiRef`. A RESTAction is another custom resource (`templates.krateo.io/v1`). It calls the Kubernetes API, or any other HTTP API, and shapes the answer with jq. The [RESTActions chapter](../03-restactions/write-a-restaction.md) explains how to write one.

The widget then fills its own fields from that data with `widgetDataTemplate`. Each entry names a field of `widgetData` in `forPath`, and computes its value with a jq expression written as `${ ... }`:

```yaml
spec:
  apiRef:
    name: my-games
    namespace: games-portal
  widgetDataTemplate:
    - forPath: dataSource
      expression: ${ [ .games[] | ... ] }
```

The values in `widgetData` are the starting point, and the template replaces the fields it names. If the template fails, the widget falls back to what `widgetData` says.

All of this happens in **snowplow**, the portal's backend. When the browser asks for a widget, snowplow reads the widget, runs its RESTAction, applies the templates and sends back the finished widget. [How snowplow serves the portal](../07-under-the-hood/how-snowplow-serves-the-portal.md) describes what happens inside.

## The shell, the sidebar and the routes

The frame around every page, with the header and the sidebar, is a widget too: the `Layout` named `app-shell` in `krateo-system`. Its sidebar is the `Menu` named `sidebar-nav`.

You don't edit the sidebar to add a page. The sidebar is filled by a RESTAction that finds the page roots and reads their `krateo.io/nav-*` annotations: the path of the page, its label, its icon and its group. Each annotated page root becomes a route, and a sidebar entry if it has a label. A path can have parameters, such as `/games/{namespace}/{name}`. The portal passes their values to every widget of the page, so the same page shows a different object for each address. [Add a page to the portal](./add-a-page-to-the-portal.md) shows how.

## Each person sees what RBAC allows them

Snowplow reads every widget and runs every RESTAction with the identity of the person who is signed in, so Kubernetes RBAC decides what each person sees:

- To see a widget, a person needs `get` on it. A widget they can't read is left out of the page.
- The sidebar shows a page only to people who may `list` widgets in the page's namespace.
- For every entry in `resourcesRefs`, snowplow works out whether the person may use the verb the entry names, such as `DELETE` on a composition. The portal disables a button whose action the person may not run.
- A RESTAction that reads the Kubernetes API reads it as the person. A table of compositions shows only the compositions they may list.

So the portal never shows or does more than the same person could do with `kubectl`.

## Pages update by themselves

Snowplow keeps the data it serves in a cache, and watches the cluster for changes to the objects behind it. When one of them changes, snowplow refreshes the cached data and tells the browser, which fetches the widget again. A table of compositions shows a new composition, or a change to one, without a reload. You don't have to configure anything for this. [Filters, charts and live updates](./advanced/filters-charts-and-live-updates.md) covers the other ways a widget can follow changes.

## Next steps

- [Add a page to the portal](./add-a-page-to-the-portal.md)
- [Show data in a table or list](./show-data-in-a-table-or-list.md)
- [Add buttons and actions](./add-buttons-and-actions.md)
