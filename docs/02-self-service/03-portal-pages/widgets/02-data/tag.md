---
title: Tag
description: Show one word, such as the state of a service, in a colored pill.
sidebar_position: 5
type: how-to
---

A `Tag` shows a word or two in a colored pill, such as the state of a service or the name of an environment. For a tag in each row of a table, use the `tag` cells of a [Table](./table.md). For tags beside the title of a page, use the `tags` field of the [PageHeader](../01-layout/page-header.md).

![A green tag with a check mark and the word Ready](./img/tag.png)

## Create it

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Tag
metadata:
  name: payments-state
  namespace: widget-demo
spec:
  widgetData:
    label: Ready
    color: green
    style:
      alignSelf: start
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [tags]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: tags
        name: payments-state
        namespace: widget-demo
        verb: GET
'
```

The page shows a green tag with the word **Ready**. The check mark comes with the word: the portal knows common states such as `Ready`, `Pending`, `Paused` and `Failed`, and draws an icon for each. Any other word in a colored tag gets a dot.

The demo page is a vertical `Flex`, which stretches its widgets to the full width. `alignSelf: start` in `style` keeps the tag as wide as its text.

## Fill it from the cluster

In this example, a ConfigMap holds the state of the service. A RESTAction reads it, and the tag takes both its text and its color from there:

```sh {21-23,25-26,29-34}
kubectl create configmap tag-payments -n widget-demo --from-literal=state=Ready

kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: tag-payments
  namespace: widget-demo
spec:
  api:
    - name: payments
      path: /api/v1/namespaces/widget-demo/configmaps/tag-payments
      filter: "{state: .payments.data.state}"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Tag
metadata:
  name: payments-state
  namespace: widget-demo
spec:
  apiRef:
    name: tag-payments
    namespace: widget-demo
  widgetData:
    label: Unknown
    color: gray
    style:
      alignSelf: start
  widgetDataTemplate:
    - forPath: label
      expression: ${ .payments.state }
    - forPath: color
      expression: >
        ${ {Ready: "green", Pending: "orange", Failed: "red"}[.payments.state] // "gray" }
EOF
```

`.payments` is what the RESTAction returned, and `.payments.state` is the state in it. The second expression looks the state up in a list of colors, and uses gray for a state that isn't in the list.

Change the state, and the tag turns red without a reload:

```sh
kubectl patch configmap tag-payments -n widget-demo --type merge -p '{"data": {"state": "Failed"}}'
```

## Fields

| Field | What it does |
|---|---|
| `label` | The text in the tag. Required. A time written as `{ago:2026-01-31T10:00:00Z}` shows how long ago it was, such as "3 weeks ago". |
| `color` | The color, by name: `green`, `orange`, `red`, `blue`, `violet`, `cyan`, `magenta`, `olive`, `slate` or `gray`. The names `success`, `warning`, `error`, `info` and `primary` work too. Without a color, the tag is neutral and has no icon or dot. |
| `variant` | The look of a tag without a color: `filled` (the default), `outlined` or `solid` |
| `style` | CSS for the tag, such as `{fontSize: 15px}`. A tag with its own font size has no icon and no dot. |
