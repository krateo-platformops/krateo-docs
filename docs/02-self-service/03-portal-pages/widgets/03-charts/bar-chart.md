---
title: BarChart
description: Compare numbers between categories, with one bar for each record.
sidebar_position: 1
type: how-to
---

A `BarChart` draws vertical bars to compare numbers between categories, such as how many services each team runs. To show how a number changes over time, a [LineChart](./line-chart.md) is usually easier to read.

![A bar chart of services per team, with one bar for production and one for staging](./img/bar-chart.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: BarChart
metadata:
  name: services-per-team
  namespace: widget-demo
spec:
  widgetData:
    data:
      - {team: checkout, services: 1}
      - {team: payments, services: 3}
      - {team: search, services: 2}
    xField: team
    yField: services
    height: 260
EOF
```

`data` is a list of records, and you choose the names of their fields. `xField` names the field with the category, here `team`, and `yField` names the field with the number, here `services`.

Put the chart on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [barcharts]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: barcharts
        name: services-per-team
        namespace: widget-demo
        verb: GET
'
```

The page shows three bars in one color.

## Fill it from the cluster

In this example a ConfigMap stands for each service. Its labels say which team owns the service and where it runs:

```sh
kubectl create configmap service-invoices -n widget-demo
kubectl create configmap service-refunds -n widget-demo
kubectl create configmap service-refunds-next -n widget-demo
kubectl create configmap service-query -n widget-demo
kubectl create configmap service-indexer -n widget-demo
kubectl create configmap service-cart -n widget-demo

kubectl label configmap service-invoices -n widget-demo inventory=services team=payments env=production
kubectl label configmap service-refunds -n widget-demo inventory=services team=payments env=production
kubectl label configmap service-refunds-next -n widget-demo inventory=services team=payments env=staging
kubectl label configmap service-query -n widget-demo inventory=services team=search env=production
kubectl label configmap service-indexer -n widget-demo inventory=services team=search env=staging
kubectl label configmap service-cart -n widget-demo inventory=services team=checkout env=production
```

The RESTAction lists these ConfigMaps, groups them by team and environment, and counts each group. The chart draws the groups:

```sh {22-24,26,29-30,32-34}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: barchart-services
  namespace: widget-demo
spec:
  api:
    - name: services
      path: /api/v1/namespaces/widget-demo/configmaps?labelSelector=inventory%3Dservices
      filter: >
        [.services.items[].metadata.labels]
        | group_by([.team, .env])
        | map({team: .[0].team, env: .[0].env, services: length})
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: BarChart
metadata:
  name: services-per-team
  namespace: widget-demo
spec:
  apiRef:
    name: barchart-services
    namespace: widget-demo
  widgetData:
    data: []
    xField: team
    yField: services
    colorField: env
    group: true
    height: 260
  widgetDataTemplate:
    - forPath: data
      expression: ${ .services }
EOF
```

`.services` is the list that the RESTAction returned. Each record in it has the same form as before, with one more field, such as `{team: payments, env: production, services: 2}`.

`colorField` names the field that decides the color, so a team now has one bar for each environment. `group: true` puts these bars side by side. With `stack: true` instead, they stand on top of each other. Set one of the two: without them, the bars of a team cover each other.

Add a staging service for the `checkout` team, and its bar appears without a reload:

```sh
kubectl create configmap service-checkout -n widget-demo
kubectl label configmap service-checkout -n widget-demo inventory=services team=checkout env=staging
```

## Fields

| Field | What it does |
|---|---|
| `data` | The records to draw. Required. |
| `xField` | The field with the category under each bar. Required. |
| `yField` | The field with the number that sets the height of the bar. Required. |
| `colorField` | The field that decides the color of a bar. A legend above the chart lists its values. |
| `group`, `stack` | `true` puts the bars of one category side by side, or on top of each other |
| `colorMap` | A color for each value of `colorField`, such as `{production: blue, staging: gray}`. Values you leave out get a color of their own. |
| `legend` | `false` hides the legend |
| `title` | A title above the chart |
| `height` | The height in pixels, 480 by default |
| `axis` | Settings for the axes. `{y: {title: services}}` writes a title beside the numbers. |
| `scale` | The range of the axes. `{y: {domainMax: 10}}` makes the numbers run up to 10. |
| `xTimeUnit` | `hour` or `day` when the categories are times: see [LineChart](./line-chart.md) |
