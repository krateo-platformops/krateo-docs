---
title: All widgets
description: Every widget of the portal, each with an example to run. Start with the demo page that the examples draw on.
slug: /self-service/portal-pages/widgets
sidebar_label: Overview
sidebar_position: 0
type: reference
---

Every widget has a page here with an example you can run. The examples are independent: read only the ones you need, in any order. When a page shows a manifest again with a change, the new lines are marked.

## Set up the demo page

The examples put their widget on one page of the portal. Create it once, on a cluster with Krateo, such as the one from the [Quickstart](../../../01-get-started/quickstart.md):

```sh
kubectl create namespace widget-demo

kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Flex
metadata:
  name: demo-page
  namespace: widget-demo
  annotations:
    krateo.io/nav-path: /widget-demo
    krateo.io/nav-label: Widget demo
    krateo.io/nav-icon: fa-shapes
spec:
  widgetData:
    allowedResources: []
    vertical: true
    gap: middle
    items: []
  resourcesRefs:
    items: []
EOF
```

Sign in to the portal as `admin`, reload it and open **Widget demo** in the sidebar. The page is empty. Leave it open: when an example changes it, the portal redraws it by itself.

## Find a widget

### Layout

Arrange other widgets on a page.

| Widget | What it is |
|---|---|
| [Flex](./01-layout/flex.md) | Puts widgets next to each other or below each other. Every page is a `Flex`. |
| [Row](./01-layout/row.md) | A line divided into columns |
| [Col](./01-layout/col.md) | One column of a `Row`, with its width |
| [Card](./01-layout/card.md) | A frame with a title around other widgets |
| [Tabs](./01-layout/tabs.md) | Several views in the same place, one visible at a time |
| [Collapse](./01-layout/collapse.md) | Sections that open and close |
| [Splitter](./01-layout/splitter.md) | Panels with a bar between them that the user can drag |
| [Divider](./01-layout/divider.md) | A line between two parts of a page |
| [PageHeader](./01-layout/page-header.md) | The title at the top of a page, with a description and buttons |
| [Breadcrumb](./01-layout/breadcrumb.md) | The way back to the pages above this one |

### Data and text

Show what is in the cluster, or a text of your own.

| Widget | What it is |
|---|---|
| [Table](./02-data/table.md) | Rows and columns, with actions on each row |
| [Listy](./02-data/listy.md) | A list with one line or card for each item |
| [Descriptions](./02-data/descriptions.md) | The properties of one resource, as names and values |
| [Statistic](./02-data/statistic.md) | One number with a title |
| [Tag](./02-data/tag.md) | A small colored label |
| [Badge](./02-data/badge.md) | A counter or a colored dot |
| [Progress](./02-data/progress.md) | How far something is, as a bar or a circle |
| [Timeline](./02-data/timeline.md) | Events in the order they happened |
| [Steps](./02-data/steps.md) | The stages of a process, and the current one |
| [Tree](./02-data/tree.md) | Items inside other items, such as folders |
| [Paragraph](./02-data/paragraph.md) | A plain text |
| [Markdown](./02-data/markdown.md) | A text with headings, lists and links |
| [YamlViewer](./02-data/yaml-viewer.md) | A resource as YAML |
| [Image](./02-data/image.md) | A picture |
| [QRCode](./02-data/qr-code.md) | A QR code for a link or a text |

### Charts

Draw numbers.

| Widget | What it is |
|---|---|
| [BarChart](./03-charts/bar-chart.md) | Compares amounts |
| [LineChart](./03-charts/line-chart.md) | Shows how a number changes over time |
| [PieChart](./03-charts/pie-chart.md) | Shows the parts of a whole |
| [FlowChart](./03-charts/flow-chart.md) | Draws resources and how they're connected |

### Forms and inputs

Ask the user for values.

| Widget | What it is |
|---|---|
| [Form](./04-forms/form.md) | Collects values, and creates or changes a resource with them |
| [Input](./04-forms/input.md) | A line of text |
| [InputNumber](./04-forms/input-number.md) | A number |
| [Select](./04-forms/select.md) | One or more choices from a list that opens |
| [Radio](./04-forms/radio.md) | One choice, with all choices visible |
| [Checkbox](./04-forms/checkbox.md) | One or more boxes to tick |
| [Switch](./04-forms/switch.md) | On or off |
| [Slider](./04-forms/slider.md) | A number, set by dragging |
| [DatePicker](./04-forms/date-picker.md) | A date |
| [ColorPicker](./04-forms/color-picker.md) | A color |
| [FileInput](./04-forms/file-input.md) | A file whose content becomes a value of the form |

### Actions

Let the user do something.

| Widget | What it is |
|---|---|
| [Button](./05-actions/button.md) | Runs an action when the user clicks it |
| [ButtonGroup](./05-actions/button-group.md) | Several buttons side by side |
| [Dropdown](./05-actions/dropdown.md) | A button that opens a menu of actions |

### Filters

Let the user narrow down what a page shows.

| Widget | What it is |
|---|---|
| [Filters](./06-filters/filters.md) | Fields that filter another widget |
| [Segmented](./06-filters/segmented.md) | A few choices in one bar, such as All, Ready and Failed |
| [RangePicker](./06-filters/range-picker.md) | A period, from one date to another |

### Messages

Tell the user something.

| Widget | What it is |
|---|---|
| [Alert](./07-messages/alert.md) | A colored box with a message |
| [Result](./07-messages/result.md) | The outcome of something, or an empty page with a next step |

### The portal itself

Used once in the whole portal.

| Widget | What it is |
|---|---|
| [Layout](./08-portal/layout.md) | The frame around every page |
| [Menu](./08-portal/menu.md) | The sidebar |
| [Theme](./08-portal/theme.md) | The colors and the font |
| [ThemePreview](./08-portal/theme-preview.md) | A sample of the colors, for a form that edits a `Theme` |

## See every field of a widget

Each page lists the fields you need most. `kubectl` prints all of them with a short description, for the version of Krateo you run:

```sh
kubectl explain statistic.spec.widgetData
```

## Remove the demo page

This deletes the page and everything the examples created in the namespace:

```sh
kubectl delete namespace widget-demo
```
