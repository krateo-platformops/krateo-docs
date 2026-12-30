---
title: Segmented
description: A row of choices that switches what a page shows, kept in the address in the browser.
sidebar_position: 2
type: how-to
---

A `Segmented` is a row of choices with one active at a time, such as **Test** and **Production**. It switches what the page shows. For a choice inside a form, use a [Radio](../04-forms/radio.md), and for more than five or six options a [Select](../04-forms/select.md) with a `queryParam`.

![The choices Test and Production, with Production active, above the version 1.8.2](./img/segmented.png)

## Create it

The example shows which version of a service runs in each environment. The versions are in two ConfigMaps:

```sh
kubectl create configmap release-test -n widget-demo \
  --from-literal=environment=test --from-literal=version=1.9.0
kubectl create configmap release-production -n widget-demo \
  --from-literal=environment=production --from-literal=version=1.8.2

kubectl label configmap release-test release-production -n widget-demo list=segmented-releases
```

The `Segmented` writes the choice into the address in the browser, here as `?env=production`. The portal passes each parameter of the address to the RESTActions of the page as an [**extra**](../../../04-restactions/pass-values-to-a-restaction.md): a value that a page sends along when it asks for data. The RESTAction uses it to choose the release, and a [Statistic](../02-data/statistic.md) shows the version:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Segmented
metadata:
  name: environment
  namespace: widget-demo
spec:
  widgetData:
    queryParam: env
    ariaLabel: Environment
    options:
      - value: test
        label: Test
      - value: production
        label: Production
---
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: segmented-release
  namespace: widget-demo
spec:
  api:
    - name: release
      path: /api/v1/namespaces/widget-demo/configmaps?labelSelector=list%3Dsegmented-releases
      filter: >
        (.extras.env // "test") as $env
        | .release.items[].data | select(.environment == $env)
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Statistic
metadata:
  name: release-version
  namespace: widget-demo
spec:
  keyExtras: [env]
  apiRef:
    name: segmented-release
    namespace: widget-demo
  widgetData:
    title: Version
    value: ""
  widgetDataTemplate:
    - forPath: value
      expression: ${ .release.version }
EOF
```

Put both on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [segmenteds, statistics]
    items:
      - resourceRefId: environment
      - resourceRefId: version
  resourcesRefs:
    items:
      - id: environment
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: segmenteds
        name: environment
        namespace: widget-demo
        verb: GET
      - id: version
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: statistics
        name: release-version
        namespace: widget-demo
        verb: GET
'
```

Click **Production**: the address ends with `?env=production` and the page shows version **1.8.2**. A user can bookmark or share this address, and the back button returns to the choice before.

The first option is the choice the page starts with. The address has no `env` then, so the RESTAction needs the same default: `.extras.env // "test"` is the value from the address, or `test` when there is none. In the widget, `.release` is what the RESTAction returned, and `.version` is a field of it. The `Statistic` lists `env` in `keyExtras`, because a widget receives only the extras that it lists there.

## Show another widget for each choice

A `widgetDataTemplate` can read the value from the address too, under the name of the `queryParam`. This `Flex` uses it to choose which widget it shows, and needs no RESTAction:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Segmented
metadata:
  name: release-view
  namespace: widget-demo
spec:
  widgetData:
    queryParam: view
    options:
      - value: summary
        label: Summary
      - value: changes
        label: Changes
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Paragraph
metadata:
  name: release-summary
  namespace: widget-demo
spec:
  widgetData:
    text: Version 1.9.0 makes the checkout faster.
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Markdown
metadata:
  name: release-changes
  namespace: widget-demo
spec:
  widgetData:
    markdown: |
      - The cart loads in one request
      - Failed payments are retried
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: release-notes
  namespace: widget-demo
spec:
  keyExtras: [view]
  widgetData:
    allowedResources: [segmenteds, paragraphs, markdowns]
    vertical: true
    gap: middle
    items: []
  widgetDataTemplate:
    - forPath: items
      expression: >
        ${ [{resourceRefId: "view"}, {resourceRefId: (.view // "summary")}] }
  resourcesRefs:
    items:
      - id: view
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: segmenteds
        name: release-view
        namespace: widget-demo
        verb: GET
      - id: summary
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: paragraphs
        name: release-summary
        namespace: widget-demo
        verb: GET
      - id: changes
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: markdowns
        name: release-changes
        namespace: widget-demo
        verb: GET
EOF

kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [flexes]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: flexes
        name: release-notes
        namespace: widget-demo
        verb: GET
'
```

The values of the options, `summary` and `changes`, are also the `id`s in `resourcesRefs`, so the expression puts the chosen widget below the `Segmented`.

## Fields

| Field | What it does |
|---|---|
| `queryParam` | The name of the parameter in the address. Required. |
| `options[].value` | What the address holds for this choice. Required. |
| `options[].label` | The text of the choice. Without it, the `value` is shown. |
| `options[].icon` | A [Font Awesome](https://fontawesome.com/search?o=r&m=free) icon before the text, such as `fa-table` |
| `options[].tooltip` | A text that appears when the user points at the choice |
| `options[].disabled` | `true` shows the choice but doesn't let the user click it |
| `defaultValue` | The choice shown while the address has no value. Without it, the first option. |
| `ariaLabel` | What the choices are about, for screen readers |
| `size`, `shape` | `small`, `middle` or `large`; `round` for round ends |
| `block` | `true` fills the width of the page |
| `vertical` | `true` puts the choices below each other |
