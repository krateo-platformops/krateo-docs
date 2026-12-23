---
title: Filters, charts and live updates
description: Filter a table in the browser or on the server, draw charts from a RESTAction, and keep a widget up to date as the cluster changes.
sidebar_position: 2
type: how-to
---

This page adds a filter and a chart to the Games page, and explains how widgets follow changes in the cluster.

## Before you begin

The Games pages and the `my-games` RESTAction from [Show data in a table or list](../show-data-in-a-table-or-list.md), in the namespace `games-portal`.

## Filter a table in the browser

A `Filters` widget draws filter fields, and narrows the rows of every `Table` or `Listy` on the page that shares its `prefix`. The filtering happens in the browser, on the rows the widget already has.

Each filter field is a control widget, such as an `Input` or a `Select`, whose `name` is the column it filters: a cell's `valueKey` in a `Table`, a field of the item in a `Listy`.

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Input
metadata:
  name: games-filter-name
  namespace: games-portal
spec:
  widgetData:
    name: name
    label: Name
    placeholder: Part of a name
    allowClear: true
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Filters
metadata:
  name: games-filters
  namespace: games-portal
spec:
  resourcesRefs:
    items:
      - id: games-filter-name
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: inputs
        name: games-filter-name
        namespace: games-portal
        verb: GET
  widgetData:
    prefix: games
    items:
      - resourceRefId: games-filter-name
EOF
```

Then:

1. Add `prefix: games` to the `widgetData` of `games-table`, and apply it again.
2. Add `games-filters` to the page root `page-games`, above the table, with `resource: filters`.

Typing part of a name in the filter now hides the rows that don't match.

## Filter on the server

Filtering in the browser works on the rows a widget has already received. For long lists, let the RESTAction filter instead, so that only the matching rows travel:

1. Give an `Input` or a `Select` a `queryParam`, such as `q`. It's then a search box of the page, not a field of a form: what the person types goes into the address as `?q=`.
2. The portal passes the query parameters of the address to every widget of the page as extras, so the RESTAction reads the text as `.q`.
3. List `q` in the `keyExtras` of the widgets that depend on it, so that snowplow caches each search separately.

```yaml
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Input
metadata:
  name: games-search
  namespace: games-portal
spec:
  widgetData:
    name: q
    queryParam: q
    placeholder: Search games
    commitWhileTyping: true
```

A step filter reads the request's extras under `.extras`, so the RESTAction can keep only the matching games:

```yaml
filter: >
  (.extras.q // "") as $q
  | [ .games.items[] | select(.metadata.name | contains($q)) | { name: .metadata.name } ]
```

## Draw a chart

`PieChart`, `BarChart` and `LineChart` draw records from a RESTAction. Each record is an object, and the chart says which fields to use. This chart counts the games by office pet:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: PieChart
metadata:
  name: games-by-pet
  namespace: games-portal
spec:
  apiRef:
    name: my-games
    namespace: games-portal
  widgetData:
    title: Games by office pet
    angleField: count
    colorField: pet
    innerRadius: 60
    data: []
  widgetDataTemplate:
    - forPath: data
      expression: '${ .games | group_by(.pet) | map({ pet: .[0].pet, count: length }) }'
EOF
```

- `data` holds the records, here `[{"pet": "dog", "count": 1}]`.
- `angleField` is the field with the size of each slice, and `colorField` the field that names it. `innerRadius` makes a ring instead of a full pie.
- `BarChart` and `LineChart` use `xField` and `yField` instead, and `colorField` for several series. With `xTimeUnit`, the x values are times in Unix seconds, shown in the viewer's time zone.
- `colorMap` gives each category a color by name, such as `{"Healthy": "green", "Failed": "red"}`.

Add the chart to the page root with `resource: piecharts`. `FlowChart` is a fourth kind of chart: it draws a graph of the resources of a composition, as on the composition page of the portal.

## Keep widgets up to date

Widgets follow changes in the cluster in three ways.

**Automatically.** Snowplow keeps the data of each widget in its cache, and watches the cluster for changes to the objects behind it. When one changes, snowplow refreshes that data and sends the browser a signal, and the page fetches the widget again. A new game appears in the games table without a reload. This works for every widget whose RESTAction reads the Kubernetes API, with nothing to configure.

**When a Kubernetes event arrives.** `Table`, `Listy`, `Paragraph`, `Statistic`, `Card`, `Tag`, `Timeline`, `Tree`, `Segmented` and the charts take a `watch` list. When an event arrives about a matching object, the widget fetches its data again:

```yaml
widgetData:
  watch:
    - apiVersion: composition.krateo.io/v1-0-0
      kind: GoldenPath
      namespace: demo-system
```

`apiVersion` and `kind` are required. `namespace` and `name` narrow the match to one namespace or one object. Events reach the portal through Krateo's event stream, which comes with Krateo's observability components.

**As a stream.** A `Listy` with `sseEndpoint` and `sseTopic` adds items as a server-sent event stream delivers them, and keeps at most `maxItems` of them (200 by default). Use it for a live feed, such as recent events.

## Next steps

- [All widgets](../all-widgets.md)
- [How snowplow serves the portal](../../07-under-the-hood/how-snowplow-serves-the-portal.md)
