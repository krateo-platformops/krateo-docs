---
title: All widgets
description: 'Outline: Layout and navigation, Data display, Charts, Forms and inputs, Actions, Other.'
sidebar_position: 60
type: reference
status: draft
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Every widget is a custom resource in the API group `widgets.templates.krateo.io/v1beta1`. The plural of each kind is its name in lower case, such as `tables` or `listies`. `kubectl explain` prints the description of every field:

```sh
kubectl explain tables.spec.widgetData --api-version=widgets.templates.krateo.io/v1beta1
```

## Layout and navigation

- `Layout`: the frame of the portal, with header, sidebar, content and footer
- `Menu`: the sidebar navigation; each entry is also a route
- `Flex`: a container that lines up its children in a row or a column; page roots are `Flex` widgets
- `Row`, `Col`: a grid of rows and columns
- `Card`: a framed container with a title
- `Tabs`: content split into tabs
- `Collapse`: panels that open and close
- `Splitter`: panels side by side, resized by dragging
- `Divider`: a line between parts of a page
- `Breadcrumb`: the path to the current page
- `PageHeader`: the title of a page, with a subtitle, tags and actions

## Data display

- `Table`: rows and columns, with row actions and export
- `Listy`: a list of items, or a grid of cards
- `Descriptions`: label and value pairs
- `Statistic`: one number, highlighted
- `Tag`: a small label
- `Badge`: a count or a status dot
- `Progress`: a bar, circle or gauge
- `Paragraph`: a block of text
- `Markdown`: Markdown text
- `YamlViewer`: an object shown as YAML
- `Timeline`: events in order of time
- `Steps`: the numbered steps of a process
- `Tree`: a hierarchy of nodes
- `Image`: an image
- `QRCode`: a QR code for a value
- `Alert`: a message inside the page
- `Result`: the outcome of an operation, with an icon

## Charts

- `BarChart`: vertical bars
- `LineChart`: lines over time or categories
- `PieChart`: a pie or a ring
- `FlowChart`: the resources of a composition as a graph

## Forms and inputs

- `Form`: a form built from a JSON schema, or from input widgets
- `Input`, `InputNumber`: text and numbers
- `Select`, `Radio`, `Checkbox`: choices
- `Switch`: on or off
- `Slider`: a value on a scale
- `DatePicker`: a date
- `ColorPicker`: a color
- `Upload`: files
- `Filters`: filter fields for a table or a list
- `Segmented`, `RangePicker`: switches between views of a page and time ranges, kept in the address

## Actions

- `Button`: runs an action
- `ButtonGroup`: buttons drawn together
- `Dropdown`: a menu of actions

## Other

- `Theme`: the brand colors and fonts of the portal
- `ThemePreview`: a small preview of a theme
