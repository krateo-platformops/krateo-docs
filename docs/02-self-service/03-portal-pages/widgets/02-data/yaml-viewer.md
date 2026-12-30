---
title: YamlViewer
description: Show an object as YAML, with colors, line numbers and a copy button.
sidebar_position: 13
type: how-to
---

A `YamlViewer` shows an object as YAML, with colors, line numbers and a copy button. Use it to show a resource the way `kubectl get -o yaml` prints it.

![The YAML of the Service invoices, with line numbers and a copy button](./img/yaml-viewer.png)

## Create it

The widget takes the object as JSON and turns it into YAML:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: YamlViewer
metadata:
  name: service-manifest
  namespace: widget-demo
spec:
  widgetData:
    json: '{"database": "invoices", "size": "10Gi", "backup": {"enabled": true, "keepDays": 14}}'
EOF
```

Put it on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [yamlviewers]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: yamlviewers
        name: service-manifest
        namespace: widget-demo
        verb: GET
'
```

The page shows the object as five lines of YAML, starting with `database: invoices`.

## Show an object of the cluster

Create a Service, so that there's something to look at:

```sh
kubectl create service clusterip invoices -n widget-demo --tcp=80:8080
```

This RESTAction reads it, and the widget shows it:

```sh {19-21,23-26}
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: yamlviewer-service
  namespace: widget-demo
spec:
  api:
    - name: service
      path: /api/v1/namespaces/widget-demo/services/invoices
      filter: ".service | .metadata |= {name, labels}"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: YamlViewer
metadata:
  name: service-manifest
  namespace: widget-demo
spec:
  apiRef:
    name: yamlviewer-service
    namespace: widget-demo
  widgetData:
    json: ""
  widgetDataTemplate:
    - forPath: json
      expression: ${ .service | tojson }
EOF
```

`.service` is the object that the RESTAction returned, and `tojson` turns it into the text that the widget needs. The filter in the RESTAction keeps only the name and the labels of the metadata. The rest, such as the `uid`, is of no use to the user.

## Fields

| Field | What it does |
|---|---|
| `json` | The object, as a text in JSON. If it's empty, the widget says that there's nothing to show. If it isn't valid JSON, it shows the error. Required. |
