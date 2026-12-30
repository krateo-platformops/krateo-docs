---
title: Descriptions
description: Show the details of one object as a list of labels and values, with links, tags and dates.
sidebar_position: 3
type: how-to
---

A `Descriptions` shows the details of one object as pairs of a label and a value. Use it at the top of a page about one service, one database or one request. For many objects with the same details, use a [Table](./table.md).

![A box titled Payments with the owner, the environments, a link to the repository and the age of the service](./img/descriptions.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Descriptions
metadata:
  name: payments-details
  namespace: widget-demo
spec:
  widgetData:
    title: Payments
    bordered: true
    column: 2
    items:
      - label: Owner
        value: Checkout team
      - label: Environments
        tags: [staging, production]
        tagColor: blue
      - label: Repository
        value: acme/payments
        href: https://example.com/acme/payments
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [descriptions]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: descriptions
        name: payments-details
        namespace: widget-demo
        verb: GET
'
```

The page shows a box with two pairs in each row. An item shows a plain text with `value`, a link with `value` and `href`, or a list of tags with `tags`.

## Fill it from the cluster

In this example, a ConfigMap describes the service. The RESTAction reads it and keeps what the widget needs:

```sh {26-28,33-43}
kubectl create configmap descriptions-payments -n widget-demo \
  --from-literal=owner="Checkout team" \
  --from-literal=environments=staging,production \
  --from-literal=repository=acme/payments

kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: descriptions-payments
  namespace: widget-demo
spec:
  api:
    - name: service
      path: /api/v1/namespaces/widget-demo/configmaps/descriptions-payments
      filter: >
        .service | {owner: .data.owner, repository: .data.repository,
          environments: (.data.environments | split(",")), created: .metadata.creationTimestamp}
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Descriptions
metadata:
  name: payments-details
  namespace: widget-demo
spec:
  apiRef:
    name: descriptions-payments
    namespace: widget-demo
  widgetData:
    title: Payments
    bordered: true
    column: 2
    items: []
  widgetDataTemplate:
    - forPath: items
      expression: >
        ${ [
          {label: "Owner", value: .service.owner},
          {label: "Environments", tags: .service.environments, tagColor: "blue"},
          {label: "Repository", value: .service.repository,
           href: ("https://example.com/" + .service.repository)},
          {label: "Created", value: .service.created, format: "ago"}
        ] }
EOF
```

`.service` is what the RESTAction returned: one object with the fields `owner`, `environments`, `repository` and `created`. The expression turns it into the list of items. `created` is a time such as `2026-01-31T10:00:00Z`, and `format: ago` shows it as "3 weeks ago". The full date appears when the pointer is over it.

This widget always shows the same service. [Open a page on a row click](./table.md#open-a-page-on-a-row-click) shows the details of the object that the user clicked in a table.

## Fields

| Field | What it does |
|---|---|
| `title` | The text above the list |
| `items` | The pairs to show, in order. Required. Each needs a `label`. |
| `items[].value` | The value, as text |
| `items[].href` | Makes the value a link. A page of the portal, such as `/widget-demo`, opens in the same tab, and any other address in a new one. |
| `items[].format` | For a `value` that is a time: `ago` shows "3 weeks ago", `date` shows "31 Jan", `moment` adds the hour |
| `items[].tags`, `items[].tagColor` | Shows a list of tags instead of `value`, and sets their color, by name, such as `green` or `blue` |
| `items[].lines` | Shows a list of lines instead of `value`. Each has a `text`, and can have a `note` under it. |
| `items[].note` | Smaller gray text under the value |
| `column` | The most pairs in a row, 3 by default. On a narrow screen there are fewer. |
| `bordered` | `true` draws a frame around every label and value |
| `labelColumn` | `true` aligns the labels in one column and the values in the next. Use it with `column: 1`. |
