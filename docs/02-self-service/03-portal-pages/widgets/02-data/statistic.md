---
title: Statistic
description: Show one number with a title, computed from the cluster.
sidebar_position: 4
type: how-to
---

A `Statistic` shows one number with a title, such as how many databases are running. Use it at the top of a page, for the figures that users look for first.

![A statistic with the title ConfigMaps and the value 2 of 20](./img/statistic.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Statistic
metadata:
  name: configmap-count
  namespace: widget-demo
spec:
  widgetData:
    title: ConfigMaps
    value: 0
    suffix: of 20
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [statistics]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: statistics
        name: configmap-count
        namespace: widget-demo
        verb: GET
'
```

The page shows **0 of 20**: so far, the number is the fixed `value` from the manifest.

## Fill it from the cluster

This RESTAction lists the ConfigMaps in the namespace, and the widget counts them:

```sh {19-21,26-28}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: statistic-configmaps
  namespace: widget-demo
spec:
  api:
    - name: configmaps
      path: /api/v1/namespaces/widget-demo/configmaps
      filter: "[.configmaps.items[].metadata.name]"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Statistic
metadata:
  name: configmap-count
  namespace: widget-demo
spec:
  apiRef:
    name: statistic-configmaps
    namespace: widget-demo
  widgetData:
    title: ConfigMaps
    value: 0
    suffix: of 20
  widgetDataTemplate:
    - forPath: value
      expression: ${ .configmaps | length }
EOF
```

`.configmaps` is the list that the RESTAction returned, and `length` counts it. Create another ConfigMap, and the number goes up without a reload:

```sh
kubectl create configmap one-more -n widget-demo
```

## Fields

| Field | What it does |
|---|---|
| `title` | The text above the number |
| `value` | The number, or a text. For a number with decimals, use `numberValue`. |
| `precision` | How many decimals to show |
| `prefix`, `suffix` | Text before and after the number, such as `€` or `%` |
| `valueStyle` | The look of the number, such as `{color: red}` |
| `format` | When `value` is a time (`2026-01-31T10:00:00Z`): `ago` shows "3 weeks ago", `date` shows "31 Jan" |
| `countdownTo` | A time to count down to. The page updates the time left every second. |
