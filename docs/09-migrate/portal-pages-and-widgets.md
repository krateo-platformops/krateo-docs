---
title: Portal pages and widgets
description: Find out which of your Krateo 3 widgets still work, and rewrite the others for the new portal.
sidebar_position: 5
type: how-to
---

You need this page only if you wrote portal pages of your own. The pages that Krateo brings are already there in the new version.

The portal has a new set of widgets. In our test, the cluster accepted the buttons, rows and RESTActions of a Krateo 3 portal unchanged. Pages, navigation and tables have to be rewritten.

## 1. Let the new cluster check your widgets

Set `OLD` and `NEW` to the contexts of the two clusters, and create `clean.jq` as shown in [Compositions and CompositionDefinitions](./compositions-and-compositiondefinitions.md#before-you-start). Export the widgets and RESTActions from the namespace with your pages:

```sh
NAMESPACE=<namespace of your pages>
KINDS=$(kubectl --context $OLD api-resources --api-group=widgets.templates.krateo.io -o name | paste -sd, -)
kubectl --context $OLD get $KINDS,restactions.templates.krateo.io -n $NAMESPACE -o json |
  jq -f clean.jq > widgets.json
```

Then ask the new cluster about each one. Nothing is created:

```sh
kubectl create namespace $NAMESPACE --dry-run=client -o yaml | kubectl --context $NEW apply -f -
jq -c '.items[]' widgets.json | while read -r WIDGET; do
  echo "$WIDGET" | kubectl --context $NEW apply --dry-run=server -f - 2>&1 | grep -v '^ensure CRDs'
done
```

- **`created (server dry run)`:** the object is valid. Still read [what the check doesn't find](#3-look-for-what-the-check-doesnt-find).
- **`no matches for kind`:** the widget is gone. The first table below names its successor.
- **`unknown field`:** the widget is still there, but with other fields. See the second table.

Check with `kubectl`, not with a Helm installation: Helm lets unknown fields pass, and the cluster drops them without a word.

## 2. Rewrite the widgets

| Gone | Use instead |
|---|---|
| `Page` | `Flex` with the annotations `krateo.io/nav-path`, `nav-label` and `nav-icon` |
| `NavMenu`, `NavMenuItem`, `Route`, `RoutesLoader` | Nothing. The portal builds the sidebar and the addresses from these annotations |
| `Panel` | `Card`. `actions` is now `widgetActions`, `headerRight` is `extra` |
| `Column` | `Col` inside a `Row`, or a `Flex` with `vertical: true` if it only stacked things |
| `TabList` | `Tabs`. `tabPosition` is now `tabPlacement`, with `start` and `end` instead of `left` and `right` |
| `DataGrid` | `Listy`, with `grid` for tiles |
| `EventList` | `Listy` for a live list, `Timeline` for a fixed sequence |

| Still there | What changed |
|---|---|
| `Table` | `data` is now `dataSource`, `pageSize` is `pagination.pageSize`. Each row is a list of cells with `valueKey` and `kind` |
| `PieChart` | `series` is now `data`, with `angleField` and `colorField` |
| `BarChart`, `LineChart` | `data`, with `xField` and `yField` |
| `Filters` | `fields` is now `items`. Each item refers to an input widget of its own, such as `Input` or `Select` |
| `Button` | `backgroundColor` is now `color` together with `variant` |
| `Row` | `alignment: center` is now `middle` |

### Example: a page with its menu entry

In Krateo 3, a page needed two objects:

```yaml
kind: Page
apiVersion: widgets.templates.krateo.io/v1beta1
metadata:
  name: simple-guide-page
  namespace: krateo-system
spec:
  widgetData:
    allowedResources: [buttons]
    items:
      - resourceRefId: simple-button-id
  resourcesRefs:
    items:
      - id: simple-button-id
        apiVersion: widgets.templates.krateo.io/v1beta1
        name: simple-guide-button
        namespace: krateo-system
        resource: buttons
        verb: GET
---
kind: NavMenuItem
apiVersion: widgets.templates.krateo.io/v1beta1
metadata:
  name: simple-guide-nav-menu-item
  namespace: krateo-system
spec:
  widgetData:
    allowedResources: [pages]
    resourceRefId: page-id
    label: Simple guide
    icon: fa-sun
    path: /simple-guide
  resourcesRefs:
    items:
      - id: page-id
        apiVersion: widgets.templates.krateo.io/v1beta1
        name: simple-guide-page
        namespace: krateo-system
        resource: pages
        verb: GET
```

Now one `Flex` does both. The `spec` of the page stays, and the menu entry becomes three annotations:

```sh
kubectl --context $NEW apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: simple-guide-page
  namespace: krateo-system
  annotations:
    krateo.io/nav-path: /simple-guide
    krateo.io/nav-label: Simple guide
    krateo.io/nav-icon: fa-sun
spec:
  widgetData:
    allowedResources: [buttons]
    vertical: true
    items:
      - resourceRefId: simple-button-id
  resourcesRefs:
    items:
      - id: simple-button-id
        apiVersion: widgets.templates.krateo.io/v1beta1
        name: simple-guide-button
        namespace: krateo-system
        resource: buttons
        verb: GET
EOF
```

The button on this page is still a `Button`, and the new cluster accepts the old one. But it also refers to a `pages` object, and these are gone. The button's action has a `path` of its own and doesn't need this reference, so remove it:

```sh
kubectl --context $NEW patch button.widgets.templates.krateo.io simple-guide-button -n krateo-system \
  --type merge -p '{"spec":{"resourcesRefs":{"items":[]}}}'
```

[Build a portal page](../02-self-service/03-portal-pages/build-a-portal-page.md) shows a complete page with a table in the new version, and [Add a form](../02-self-service/03-portal-pages/add-a-form.md) adds a form to it.

## 3. Look for what the check doesn't find

Some fields hold free text, so the cluster accepts the old values. Search your files for them:

- **`widgetDataTemplate[].forPath`** with an old field name, such as `data` or `pageSize`. The widget then stays empty. This is easy to miss.
- **`resourcesRefs.items[].resource`** and **`allowedResources`** with the plural of a widget that is gone, such as `pages`, `panels` or `datagrids`. Before frontend 1.8.243, one such reference can replace the whole page with an error. From that version on, the other widgets on the page are still shown. The new plurals are `flexes`, `cards`, `cols`, `tabs` and `listies`.
- **A `Flex` without `krateo.io/nav-path`** is accepted, but appears nowhere as a page.
- **`payloadKey`** in an action is gone. The values are now sent without this extra level, so check what your API expects.

Actions that change something now always ask for a confirmation.

## 4. Check your pages

Open each page in the new portal, once as an administrator and once with the account of an ordinary user. A page appears in the sidebar only for people who may list `Flex` objects in its namespace. They also need the right to read the widgets on it: if a button is missing for an ordinary user, that's usually why.

## Next steps

- [Portal model: widgets and RESTActions](../02-self-service/portal-model-widgets-and-restactions.md)
- [Component upgrade notes](./component-upgrade-notes.md)
