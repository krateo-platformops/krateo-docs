---
title: LineChart
description: Show how one or more numbers change over time.
sidebar_position: 2
type: how-to
---

A `LineChart` draws numbers as a line, usually over time, such as the size of a backup from day to day. To compare categories that have no order, use a [BarChart](./bar-chart.md).

![A line chart with the backup size of the orders and customers databases over five days](./img/line-chart.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: LineChart
metadata:
  name: backup-size
  namespace: widget-demo
spec:
  widgetData:
    data:
      - {day: Mon, gigabytes: 41}
      - {day: Tue, gigabytes: 42}
      - {day: Wed, gigabytes: 42}
      - {day: Thu, gigabytes: 47}
      - {day: Fri, gigabytes: 48}
    xField: day
    yField: gigabytes
    height: 260
EOF
```

`data` is a list of records, one for each point. `xField` names the field that places the point from left to right, and `yField` names the field with the number. You choose the names of the fields, here `day` and `gigabytes`.

Put the chart on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [linecharts]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: linecharts
        name: backup-size
        namespace: widget-demo
        verb: GET
'
```

The page shows one line with five points. The days are plain text here, so the chart puts them side by side in the order of the records.

## Fill it from the cluster

Suppose that a nightly job writes the size of each database backup to a ConfigMap, one entry for each day:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: backups-orders
  namespace: widget-demo
  labels: {backups: "true", database: orders}
data:
  2026-12-14: "41"
  2026-12-15: "42"
  2026-12-16: "42"
  2026-12-17: "47"
  2026-12-18: "48"
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: backups-customers
  namespace: widget-demo
  labels: {backups: "true", database: customers}
data:
  2026-12-14: "28"
  2026-12-15: "28"
  2026-12-18: "31"
EOF
```

The RESTAction turns every entry into a record with a time, a database and a number:

```sh {27-29,31-33,35-36,38-40}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: linechart-backups
  namespace: widget-demo
spec:
  api:
    - name: backups
      path: /api/v1/namespaces/widget-demo/configmaps?labelSelector=backups%3Dtrue
      filter: >
        [ .backups.items[]
          | .metadata.labels.database as $database
          | .data | to_entries[]
          | {
              time: (.key + "T12:00:00Z" | fromdateiso8601),
              database: $database,
              gigabytes: (.value | tonumber)
            } ]
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: LineChart
metadata:
  name: backup-size
  namespace: widget-demo
spec:
  apiRef:
    name: linechart-backups
    namespace: widget-demo
  widgetData:
    data: []
    xField: time
    xTimeUnit: day
    yField: gigabytes
    colorField: database
    point: true
    height: 260
  widgetDataTemplate:
    - forPath: data
      expression: ${ .backups }
EOF
```

`.backups` is the list that the RESTAction returned.

- `xTimeUnit: day` says that the values of `xField` are times, and that the labels under the chart are days. A time is a number: the seconds since 1 January 1970 in UTC. The jq function `fromdateiso8601` turns a date into that number.
- `colorField` names the field that splits the records into lines, here one line for each database.
- `point: true` marks each record with a dot.

The chart places a point by its time, so the two days without a backup of `customers` leave a gap between the dots. It shows times in the user's time zone. The filter sets each time to noon in UTC, so that a point falls on the right day in most time zones.

Add the next day, and the line for `orders` gets longer without a reload:

```sh
kubectl patch configmap backups-orders -n widget-demo --type merge -p '{"data": {"2026-12-19": "52"}}'
```

## Fields

| Field | What it does |
|---|---|
| `data` | The records to draw, one for each point. Required. |
| `xField` | The field that places the point from left to right. Required. |
| `yField` | The field with the number. Required. |
| `xTimeUnit` | `hour` or `day` when `xField` holds times. With `hour`, the labels are times such as `14:00`, and the date where a new day starts. |
| `colorField` | The field that splits the records into lines. A legend under the chart lists its values. |
| `colorMap` | A color for each line, such as `{orders: blue, customers: gray}` |
| `point`, `area` | `true` draws a dot at each record, or fills the space under the line |
| `valueFormat` | How the number reads when the user points at the line, such as `"{value} GB"` |
| `title`, `height` | A title above the chart, and its height in pixels, 300 by default |
| `legend` | `false` hides the legend |
| `axis` | Settings for the axes. `{y: {title: GB}}` writes a title beside the numbers. |
| `scale` | The range of the axes. `{y: {domainMin: 0}}` makes the numbers start at 0. |
