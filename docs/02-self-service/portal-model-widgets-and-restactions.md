---
title: 'Portal model: widgets and RESTActions'
description: How the portal draws its pages from Kubernetes resources, how data reaches them, and why two users can see different pages.
sidebar_position: 3
type: explanation
---

The portal has no pages built in. Its sidebar, tables, forms and buttons are Kubernetes resources, and the web application only draws what they describe. That's why you can change a page with `kubectl`, ship pages in a Helm chart, and keep them in Git like everything else.

## Two kinds of resource

**Widgets** describe what is on the screen. There are more than 50 kinds: `Table`, `Form`, `Button`, `LineChart`, `Markdown` and so on, all in the API group `widgets.templates.krateo.io`. Each has the same structure:

| Field in `spec` | What it's for |
|---|---|
| `widgetData` | How the widget looks and behaves: labels, columns, and actions such as opening a page or creating a resource |
| `resourcesRefs` | The resources it uses, such as the widgets inside it or the object a button creates |
| `apiRef` | The RESTAction that supplies its data |
| `widgetDataTemplate` | Which parts of `widgetData` to replace with the RESTAction's data |
| `resourcesRefsTemplate` | The same for `resourcesRefs`, for example one card for each item in a list |

The Kubernetes API server checks these fields when you apply a widget, so `kubectl` reports a misspelled field at once.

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

## How data reaches a widget

This `Statistic`, a widget that shows one number, counts the notices that a RESTAction finds:

```yaml
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: notices
  namespace: notice-board
spec:
  api:
    - name: notices
      path: /api/v1/namespaces/notice-board/configmaps?labelSelector=notice%3Dtrue
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Statistic
metadata:
  name: notice-count
  namespace: notice-board
spec:
  apiRef:
    name: notices
    namespace: notice-board
  widgetData:
    title: Notices
    value: 0
  widgetDataTemplate:
    - forPath: value
      expression: ${ .notices.items | length }
```

- `apiRef` names the RESTAction.
- The RESTAction makes one call, named `notices`. A widget reads the answer of a call under the call's name, so `.notices` is the list of ConfigMaps that the Kubernetes API returned.
- `expression` counts the items of that list, and `forPath` puts the result into `value`, in place of the `0`.

## What happens when you open a page

Nothing runs when you apply a widget or a RESTAction. They are only descriptions, and no controller acts on them. The work happens when a user opens the page:

1. The browser asks snowplow, the portal's back end, for the page's root widget.
2. snowplow reads the widget. If it has an `apiRef`, snowplow runs that RESTAction and puts the results into the widget's data.
3. The browser draws the widget, and asks for the widgets inside it in the same way.

Each widget is fetched on its own. If one fails, it shows an error in its place, and the rest of the page still works.

This is why `kubectl get table my-table -o yaml` shows the template and not the rows.

## Who sees what

snowplow works with the permissions of the user who is signed in. The Kubernetes API answers the portal exactly as it would answer that user's `kubectl`:

- **Data:** a RESTAction gets only what the user may read. If the Kubernetes API refuses the call, the widget has no data to show.
- **Widgets:** a widget that the user may not read is left out of the page.
- **Buttons and forms:** a click writes with the user's own permissions. If RBAC doesn't allow it, the portal refuses it too.
- **Pages:** the sidebar shows the pages in the namespaces where the user may list `Flex` resources. To offer a page only to some groups, put it into its own namespace and give those groups read access there.

So the portal has no permissions of its own to keep in step. RBAC decides.

## How a page gets into the sidebar

A `Flex` becomes a page through annotations. No central menu has to be edited, and removing the resource removes the entry:

| Annotation | Meaning |
|---|---|
| `krateo.io/nav-path` | The page's path in the portal. With `/notices`, the page opens at `http://localhost:31000/notices`. Required. |
| `krateo.io/nav-label` | The name in the sidebar. Without it, the page exists but has no entry, which suits detail pages. |
| `krateo.io/nav-icon` | A [Font Awesome](https://fontawesome.com/search?o=r&m=free) icon, such as `fa-bullhorn` |
| `krateo.io/nav-group` | The sidebar heading that the entry is listed under, such as `Operations` |
| `krateo.io/nav-order` | The entry's place under its heading, as a number in quotes: the lower the number, the higher the entry |

A path can contain parameters, in braces. With the path `/notices/{name}`, the same page opens at `/notices/welcome`, `/notices/lunch` and so on. The page's RESTActions receive the value as `name`, so that one page can show the details of any notice.

## How a page stays up to date

snowplow follows changes in the cluster. When something behind a widget changes, it tells the open pages which widget is out of date, and the browser asks for that widget again. The user doesn't have to reload the page.

It also keeps results in a cache, so that pages open quickly. The cache respects permissions: users with different rights don't share results.

## Next steps

- [Build a portal page](./03-portal-pages/build-a-portal-page.md): a page with a table and a form, step by step
- [Forms and actions](./03-portal-pages/forms-and-actions.md)
- [Write a RESTAction](./04-restactions/write-a-restaction.md)
- Every widget and its fields: [frontend](/components/self-service/frontend)
