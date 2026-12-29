---
title: FileInput
description: Take one image or PDF file in a form, check it, and send its content as text.
sidebar_position: 11
type: how-to
---

A `FileInput` takes one file, such as a logo, and checks its type and size in the browser. The content becomes the value of the field, so the file ends up in the object that the form creates. Like every input widget, it goes inside a [Form](./form.md).

The portal also has an `Upload` widget: a button that sends a file as soon as the user picks it. It needs an API of your own that accepts uploads, because the Kubernetes API refuses the format it sends.

![A form with a Logo field that shows a preview of the chosen file, its name and its size](./img/file-input.png)

## Create it

This form creates a ConfigMap with the logo of a team. It takes PNG and SVG files of up to 100 KB:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: FileInput
metadata:
  name: team-logo
  namespace: widget-demo
spec:
  widgetData:
    name: logo
    label: Logo
    required: true
    accept: [image/png, image/svg+xml]
    maxBytes: 102400
    preview: image
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: file-input-form
  namespace: widget-demo
spec:
  widgetData:
    items:
      - resourceRefId: field
    submitActionId: create
    buttonConfig:
      primary:
        label: Create
    actions:
      rest:
        - id: create
          type: rest
          headers: []
          resourceRefId: logo
          successMessage: Logo saved
          payload:
            apiVersion: v1
            kind: ConfigMap
            metadata:
              name: team-logo
          payloadToOverride:
            - name: data.logo
              value: ${ .json.logo }
  resourcesRefs:
    items:
      - id: field
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: fileinputs
        name: team-logo
        namespace: widget-demo
        verb: GET
      - id: logo
        apiVersion: v1
        resource: configmaps
        namespace: widget-demo
        verb: POST
EOF
```

Put the form on the [demo page](../index.md#set-up-the-demo-page):

```sh
kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [forms]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: forms
        name: file-input-form
        namespace: widget-demo
        verb: GET
'
```

If you have no logo at hand, create one:

```sh
cat > logo.svg <<'EOF'
<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48">
  <rect width="48" height="48" rx="10" fill="#16a34a"/>
  <circle cx="24" cy="24" r="11" fill="white"/>
</svg>
EOF
```

Click **Choose a file** and select it, or drop it on the field. Then click **Create** and confirm. The new ConfigMap holds the file:

```sh
kubectl get configmap team-logo -n widget-demo -o yaml
```

The action reads the value as `.json.logo`, because the field's `name` is `logo`. The value is a data URL: one text with the type of the file and its content in base64, such as `data:image/svg+xml;base64,PHN2ZyB4…`. To store the file without the type, set `binaryData.logo` instead of `data.logo` and take the part after the comma, `${ .json.logo | split(",")[1] }`. The values in `binaryData` are base64.

## Show the image

An [Image](../02-data/image.md) takes a data URL in `src`. This RESTAction reads the ConfigMap:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: file-input-logo
  namespace: widget-demo
spec:
  api:
    - name: team
      path: /api/v1/namespaces/widget-demo/configmaps/team-logo
      filter: "{logo: .team.data.logo}"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Image
metadata:
  name: team-logo
  namespace: widget-demo
spec:
  apiRef:
    name: file-input-logo
    namespace: widget-demo
  widgetData:
    src: ""
    alt: Logo of the team
    width: 48
    height: 48
  widgetDataTemplate:
    - forPath: src
      expression: ${ .team.logo }
EOF

kubectl patch flex demo-page -n widget-demo --type merge -p '
spec:
  widgetData:
    allowedResources: [images]
    items:
      - resourceRefId: demo
  resourcesRefs:
    items:
      - id: demo
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: images
        name: team-logo
        namespace: widget-demo
        verb: GET
'
```

`.team` is what the RESTAction returned, and `.logo` is the data URL in it. The page shows the logo.

## Fields

| Field | What it does |
|---|---|
| `name` | The name the form collects the value under. Required. |
| `accept` | The file types the field takes: `image/png`, `image/jpeg`, `image/gif`, `image/webp`, `image/svg+xml`, `application/pdf`. Without it, the field refuses every file. |
| `label` | The text beside the field |
| `required` | `true` refuses to send the form without a file |
| `maxBytes` | The largest file, in bytes. Stay well under 750000 for a ConfigMap: it holds up to 1 MiB, and base64 makes the file a third larger. |
| `maxPixels`, `square` | For images: the largest width or height in pixels, and `true` to take only square ones |
| `preview` | `image` shows the chosen image in the form |
| `previewHeight`, `previewWidth` | The height of the preview in pixels, up to 48 by default, and its largest width |
| `inspect` | `svg` refuses an SVG that contains scripts, or images and styles from another address, and says why |
| `disabled` | `true` shows the file but doesn't let the user change it |
