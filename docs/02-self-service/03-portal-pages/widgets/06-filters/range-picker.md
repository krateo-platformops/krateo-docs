---
title: RangePicker
description: Limit a page to a period, with a first and a last day kept in the address in the browser.
sidebar_position: 3
type: how-to
---

A `RangePicker` limits a page to a period: the user picks a first and a last day, and the RESTAction returns only what falls between them. For a few fixed periods, such as the last 24 hours, a [Segmented](./segmented.md) is quicker to use. For one day in a form, use a [DatePicker](../04-forms/date-picker.md).

![A range picker with 10 to 20 January 2027, above a table with the one maintenance window in that period](./img/range-picker.png)

## Create it

The example lists planned maintenance windows. Each one is a ConfigMap with the name of a system and the time when the work starts:

```sh
kubectl create configmap window-database -n widget-demo \
  --from-literal=system=Database --from-literal=start=2027-01-05T21:00:00Z
kubectl create configmap window-network -n widget-demo \
  --from-literal=system=Network --from-literal=start=2027-01-14T22:00:00Z
kubectl create configmap window-storage -n widget-demo \
  --from-literal=system=Storage --from-literal=start=2027-01-26T21:00:00Z

kubectl label configmap window-database window-network window-storage \
  -n widget-demo list=range-picker-windows
```

The `RangePicker` writes the period into the address in the browser, as `from` and `to`. The portal passes each parameter of the address to the RESTActions of the page as an [**extra**](../../../04-restactions/pass-values-to-a-restaction.md): a value that a page sends along when it asks for data. The RESTAction keeps the windows between the two, and a table shows them:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: RangePicker
metadata:
  name: window-period
  namespace: widget-demo
spec:
  widgetData:
    placeholder: [First day, Last day]
---
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: range-picker-windows
  namespace: widget-demo
spec:
  api:
    - name: windows
      path: /api/v1/namespaces/widget-demo/configmaps?labelSelector=list%3Drange-picker-windows
      filter: >
        ((.extras.from // "0") | tonumber) as $from
        | ((.extras.to // "9999999999") | tonumber) as $to
        | [ .windows.items[].data
            | (.start | fromdate) as $start
            | select($start >= $from and $start <= $to) ]
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Table
metadata:
  name: maintenance-windows
  namespace: widget-demo
spec:
  keyExtras: [from, to]
  apiRef:
    name: range-picker-windows
    namespace: widget-demo
  widgetData:
    allowedResources: []
    emptyText: No maintenance in this period.
    columns:
      - valueKey: system
        title: System
      - valueKey: start
        title: Start
    dataSource: []
  widgetDataTemplate:
    - forPath: dataSource
      expression: >
        ${ [ .windows[] | [
          {valueKey: "system", kind: "jsonSchemaType", type: "string", stringValue: .system},
          {valueKey: "start", kind: "jsonSchemaType", type: "string",
           stringValue: .start, format: "moment"}
        ] ] }
EOF
```

Put both on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [rangepickers, tables]
    items:
      - resourceRefId: period
      - resourceRefId: windows
  resourcesRefs:
    items:
      - id: period
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: rangepickers
        name: window-period
        namespace: widget-demo
        verb: GET
      - id: windows
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: tables
        name: maintenance-windows
        namespace: widget-demo
        verb: GET
'
```

Choose the days from 10 to 20 January 2027: the address ends with `?range=custom&from=…&to=…`, and the table shows only **Network**. The button that clears the period brings the other windows back.

`from` is the start of the first day and `to` the end of the last day, in the user's time zone. Both are Unix times, the number of seconds since 1 January 1970. They arrive as text, so the filter turns them into numbers with `tonumber`, and `fromdate` turns the `start` of each window into the same kind of number. Without a period in the address, the filter uses `0` and a time far in the future, so it keeps every window. In the table, `.windows` is the list that the RESTAction returned.

The table receives only the extras that it lists in `keyExtras`. The picker also writes `range=custom`, which says that the user picked the days themselves. This example doesn't need it.

## Fields

| Field | What it does |
|---|---|
| `placeholder` | Two texts, shown while the first and the last day are empty |
| `format` | How the picker writes the days, such as `DD/MM/YYYY`. It doesn't change the address. |
| `allowClear` | `false` removes the button that clears the period |
| `queryParamFrom`, `queryParamTo` | Other names for the two parameters, such as `start` and `end`. Set both. The address then holds times such as `2027-01-10T00:00:00+01:00`, and no `range`. |
| `size` | The height of the picker: `small`, `middle` or `large` |
| `disabled` | `true` shows the period but doesn't let the user change it |
