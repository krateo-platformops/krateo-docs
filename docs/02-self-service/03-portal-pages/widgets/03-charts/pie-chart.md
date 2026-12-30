---
title: PieChart
description: Show how a total splits into a few parts, as a pie or a ring.
sidebar_position: 3
type: how-to
---

A `PieChart` shows how a total splits into parts, such as how many of your databases are ready and how many have failed. It works best with up to five parts. For more, use a [BarChart](./bar-chart.md).

![A ring chart of databases by state: half of it green for Ready, a quarter blue for Updating, a quarter red for Failed](./img/pie-chart.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: PieChart
metadata:
  name: databases-by-state
  namespace: widget-demo
spec:
  widgetData:
    data:
      - {state: Ready, databases: 4}
      - {state: Updating, databases: 1}
      - {state: Failed, databases: 1}
    angleField: databases
    colorField: state
EOF
```

`data` is a list of records, one for each slice. `angleField` names the field with the number, which sets the size of the slice. `colorField` names the field with the category, which sets the color and the name in the legend.

Put the chart on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [piecharts]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: piecharts
        name: databases-by-state
        namespace: widget-demo
        verb: GET
'
```

The page shows a full circle with three slices and a legend below it.

## Fill it from the cluster

In this example a ConfigMap stands for each database, and its label `state` says how the database is doing:

```sh
kubectl create configmap database-orders -n widget-demo
kubectl create configmap database-customers -n widget-demo
kubectl create configmap database-sessions -n widget-demo
kubectl create configmap database-reports -n widget-demo

kubectl label configmap database-orders -n widget-demo inventory=databases state=Ready
kubectl label configmap database-customers -n widget-demo inventory=databases state=Ready
kubectl label configmap database-sessions -n widget-demo inventory=databases state=Updating
kubectl label configmap database-reports -n widget-demo inventory=databases state=Failed
```

The RESTAction lists these ConfigMaps, groups them by state, and counts each group. The chart draws the groups, now as a ring:

```sh {22-24,26,29-33}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: piechart-databases
  namespace: widget-demo
spec:
  api:
    - name: databases
      path: /api/v1/namespaces/widget-demo/configmaps?labelSelector=inventory%3Ddatabases
      filter: >
        [.databases.items[].metadata.labels.state]
        | group_by(.)
        | map({state: .[0], databases: length})
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: PieChart
metadata:
  name: databases-by-state
  namespace: widget-demo
spec:
  apiRef:
    name: piechart-databases
    namespace: widget-demo
  widgetData:
    data: []
    angleField: databases
    colorField: state
    colorMap: {Ready: green, Updating: blue, Failed: red}
    innerRadius: 60
  widgetDataTemplate:
    - forPath: data
      expression: ${ .databases }
EOF
```

`.databases` is the list that the RESTAction returned, with one record for each state, such as `{state: Ready, databases: 2}`.

- `colorMap` gives each state a color of your choice, so that a failed database is always red.
- `innerRadius` cuts a hole into the circle. The value is a percentage of its radius.

Change the state of a database, and the chart changes without a reload:

```sh
kubectl label configmap database-reports -n widget-demo state=Ready --overwrite
```

The red part is gone. The legend still lists **Failed**, because `colorMap` names it.

## Fields

| Field | What it does |
|---|---|
| `data` | The records to draw, one for each slice. Required. |
| `angleField` | The field with the number that sets the size of the slice. Required. |
| `colorField` | The field with the category. Required. |
| `colorMap` | A color for each category. Categories you leave out get a color of their own. |
| `innerRadius` | The size of the hole, from 0 to 100 percent of the radius. Without it, the chart is a full pie. |
| `label` | A text on each slice. `{text: databases}` writes the value of the field `databases`. |
| `legend` | `false` hides the legend |
| `legendPosition` | `bottom` by default, or `top`, `left` or `right` |
| `title`, `height` | A title above the chart, and its height in pixels, 240 by default |
