---
title: Filters
description: Narrow the rows of a table or list with a small form, or let the RESTAction search for them.
sidebar_position: 1
type: how-to
---

A `Filters` widget is a small form whose values narrow the rows of the [Table](../02-data/table.md) or [Listy](../02-data/listy.md) on the same page. The browser does the filtering, on the rows it already has. For long lists, [search in the RESTAction](#search-in-the-restaction) instead.

![Two filter fields, Service and Team, above a table that shows only the services of the team payments](./img/filters.png)

## Create it

The example lists services. Each one is a ConfigMap with the name of the service and of its team:

```sh
kubectl create configmap service-checkout -n widget-demo \
  --from-literal=service=checkout --from-literal=team=payments
kubectl create configmap service-invoices -n widget-demo \
  --from-literal=service=invoices --from-literal=team=payments
kubectl create configmap service-login -n widget-demo \
  --from-literal=service=login --from-literal=team=identity
kubectl create configmap service-search -n widget-demo \
  --from-literal=service=search --from-literal=team=catalog

kubectl label configmap service-checkout service-invoices service-login service-search \
  -n widget-demo list=filters-services
```

A RESTAction returns them, and a table shows one row for each:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: filters-services
  namespace: widget-demo
spec:
  api:
    - name: services
      path: /api/v1/namespaces/widget-demo/configmaps?labelSelector=list%3Dfilters-services
      filter: "[.services.items[].data]"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Table
metadata:
  name: service-list
  namespace: widget-demo
spec:
  apiRef:
    name: filters-services
    namespace: widget-demo
  widgetData:
    prefix: services
    allowedResources: []
    columns:
      - valueKey: service
        title: Service
      - valueKey: team
        title: Team
    dataSource: []
  widgetDataTemplate:
    - forPath: dataSource
      expression: >
        ${ [ .services[] | [
          {valueKey: "service", kind: "jsonSchemaType", type: "string", stringValue: .service},
          {valueKey: "team", kind: "jsonSchemaType", type: "string", stringValue: .team}
        ] ] }
EOF
```

The fields of the filter are input widgets, here an [Input](../04-forms/input.md) and a [Select](../04-forms/select.md). The `name` of each one is the column it filters:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Input
metadata:
  name: service-filter
  namespace: widget-demo
spec:
  widgetData:
    name: service
    label: Service
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Select
metadata:
  name: team-filter
  namespace: widget-demo
spec:
  widgetData:
    name: team
    label: Team
    options:
      - value: catalog
      - value: identity
      - value: payments
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Filters
metadata:
  name: service-filters
  namespace: widget-demo
spec:
  widgetData:
    prefix: services
    items:
      - resourceRefId: service
      - resourceRefId: team
  resourcesRefs:
    items:
      - id: service
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: inputs
        name: service-filter
        namespace: widget-demo
        verb: GET
      - id: team
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: selects
        name: team-filter
        namespace: widget-demo
        verb: GET
EOF
```

The `prefix` connects the two: a `Filters` widget filters every table and list on the page with the same `prefix`. Put both on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [filters, tables]
    items:
      - resourceRefId: filters
      - resourceRefId: services
  resourcesRefs:
    items:
      - id: filters
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: filters
        name: service-filters
        namespace: widget-demo
        verb: GET
      - id: services
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: tables
        name: service-list
        namespace: widget-demo
        verb: GET
'
```

Type `ch` in **Service** and click **Apply**: the table keeps **checkout** and **search**, because both contain `ch`. Click **Reset**, choose **payments** in **Team** and click **Apply**: the table keeps the two services of that team. With several filters set, a row must match all of them.

How a value is compared depends on the input widget:

| Input widget | A row stays when its value |
|---|---|
| `Input`, `Radio`, or a `Select` with one choice | contains the text, in upper or lower case |
| `InputNumber`, `Slider` | is the same number |
| `Switch` | is `true` when the switch is on, and `false` when the user turned it off again |
| `DatePicker` | contains that day, written like `2027-01-15` |
| `Checkbox` group, or a `Select` with `mode: multiple` | contains at least one of the chosen values. With nothing chosen, every row stays |

In a `Listy`, `name` is a field of the item instead of a column.

## Search in the RESTAction

A table that shows only a part of a long list needs a search over the whole list. The RESTAction does it, and the search text gets there in three steps:

1. An [Input](../04-forms/input.md) with a `queryParam` is a search box outside any form. It writes the text into the address in the browser, here as `?q=`.
2. The portal passes each parameter of the address to the RESTActions of the page as an [**extra**](../../../04-restactions/pass-values-to-a-restaction.md): a value that a page sends along when it asks for data. The `filter` of an API call reads it as `.extras.q`.
3. The table lists `q` in `keyExtras`. A widget receives only the extras that it lists there.

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: filters-search
  namespace: widget-demo
spec:
  api:
    - name: services
      path: /api/v1/namespaces/widget-demo/configmaps?labelSelector=list%3Dfilters-services
      filter: >
        (.extras.q // "") as $q
        | [.services.items[].data | select(.service | contains($q))]
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Input
metadata:
  name: service-search
  namespace: widget-demo
spec:
  widgetData:
    name: q
    queryParam: q
    placeholder: Search services
    commitWhileTyping: true
    allowClear: true
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Table
metadata:
  name: service-results
  namespace: widget-demo
spec:
  keyExtras: [q]
  apiRef:
    name: filters-search
    namespace: widget-demo
  widgetData:
    allowedResources: []
    emptyText: No service matches.
    columns:
      - valueKey: service
        title: Service
      - valueKey: team
        title: Team
    dataSource: []
  widgetDataTemplate:
    - forPath: dataSource
      expression: >
        ${ [ .services[] | [
          {valueKey: "service", kind: "jsonSchemaType", type: "string", stringValue: .service},
          {valueKey: "team", kind: "jsonSchemaType", type: "string", stringValue: .team}
        ] ] }
EOF

kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [inputs, tables]
    items:
      - resourceRefId: search
      - resourceRefId: services
  resourcesRefs:
    items:
      - id: search
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: inputs
        name: service-search
        namespace: widget-demo
        verb: GET
      - id: services
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: tables
        name: service-results
        namespace: widget-demo
        verb: GET
'
```

Type `in`: the address ends with `?q=in`, and the table shows **invoices** and **login**. In the `filter`, `.extras.q // ""` is the search text, or an empty text when the address has none. `.services.items[].data` is the data of each ConfigMap, and `select` keeps those whose `service` contains the text.

A user can bookmark or share the address, and it opens with the same search. A `Select` with a `queryParam`, a [Segmented](./segmented.md) and a [RangePicker](./range-picker.md) write into the address in the same way.

## Fields

| Field | What it does |
|---|---|
| `prefix` | The word that connects the filters with the tables and lists they narrow. Required. |
| `items` | The input widgets to show as filter fields, in this order. Required. |
| `items[].resourceRefId` | The `id` of the input widget in `resourcesRefs`. Required. |

The labels, options and other details of the filter fields are in the input widgets themselves.
