---
title: DatePicker
description: Pick a day, a week, a month or a year from a calendar.
sidebar_position: 9
type: how-to
---

A `DatePicker` opens a calendar to pick a day. Like every input widget, it goes inside a [Form](./form.md). To limit a page to a period with a start and an end, use a [RangePicker](../06-filters/range-picker.md).

![A form with a Maintenance day field and its calendar open](./img/date-picker.png)

## Create it

This form creates a ConfigMap that announces the next maintenance day:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: DatePicker
metadata:
  name: maintenance-day
  namespace: widget-demo
spec:
  widgetData:
    name: day
    label: Maintenance day
    placeholder: Select a day
    required: true
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Form
metadata:
  name: date-picker-form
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
          resourceRefId: maintenance
          successMessage: Maintenance day saved
          payload:
            apiVersion: v1
            kind: ConfigMap
            metadata:
              name: next-maintenance
          payloadToOverride:
            - name: data.day
              value: ${ .json.day }
  resourcesRefs:
    items:
      - id: field
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: datepickers
        name: maintenance-day
        namespace: widget-demo
        verb: GET
      - id: maintenance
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
        name: date-picker-form
        namespace: widget-demo
        verb: GET
'
```

Click the field, choose a day, click **Create** and confirm. The new ConfigMap holds the value:

```sh
kubectl get configmap next-maintenance -n widget-demo -o yaml
```

The action reads the value as `.json.day`, because the field's `name` is `day`. The value is a text with a date and a time in UTC. The time is midnight in the user's time zone, or the current time when the user clicks **Today**. In Rome, January 15 arrives as `2027-01-14T23:00:00.000Z`. Store it as it is, because its first ten characters are the day before.

## Show the date

Widgets write a date in the time zone of the user who looks at the page. A user in the same time zone as the one who picked the day sees that day. This RESTAction reads the ConfigMap, and a [Statistic](../02-data/statistic.md) shows its date:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: date-picker-maintenance
  namespace: widget-demo
spec:
  api:
    - name: maintenance
      path: /api/v1/namespaces/widget-demo/configmaps/next-maintenance
      filter: "{day: .maintenance.data.day}"
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Statistic
metadata:
  name: next-maintenance
  namespace: widget-demo
spec:
  apiRef:
    name: date-picker-maintenance
    namespace: widget-demo
  widgetData:
    title: Next maintenance
    value: ""
    format: date
  widgetDataTemplate:
    - forPath: value
      expression: ${ .maintenance.day }
EOF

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
        name: next-maintenance
        namespace: widget-demo
        verb: GET
'
```

`.maintenance` is what the RESTAction returned, and `.day` is the date in it. The page shows the day you chose, such as **15 Jan 2027**.

## Fields

| Field | What it does |
|---|---|
| `name` | The name the form collects the value under. Required. |
| `label`, `placeholder` | The text beside the field, and the gray text inside it while it's empty |
| `required` | `true` refuses to send the form while the field is empty |
| `defaultValue` | The day the field starts with, such as `2027-01-15` |
| `picker` | What the user picks: `date` by default, or `week`, `month`, `quarter` or `year`. The form then sends a day inside that week, month, quarter or year, and not always its first day. |
| `format` | How the field writes the day, such as `DD/MM/YYYY`. It doesn't change the value that the form sends. |
| `size` | The height of the field: `small`, `middle` or `large` |
| `disabled` | `true` shows the day but doesn't let the user change it |
