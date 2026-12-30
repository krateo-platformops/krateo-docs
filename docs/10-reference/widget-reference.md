---
title: Widget reference
description: Every widget of the portal by purpose, the fields they all share, and how to look up the rest.
sidebar_position: 6
type: reference
---

Portal pages are made of widgets. They are resources in the API group `widgets.templates.krateo.io`, version `v1beta1`. To use one in another widget, you need its plural name, for example `resource: pageheaders`.

## Look up the fields of a widget

Your cluster has the reference that fits your version:

```sh
kubectl explain table.spec.widgetData --api-version=widgets.templates.krateo.io/v1beta1
kubectl explain table.spec.widgetData.columns --api-version=widgets.templates.krateo.io/v1beta1
```

If you misspell a field, `kubectl apply` refuses the widget with `unknown field` and the field's name.

The descriptions in the cluster are shortened. The [frontend component page](/components/self-service/frontend) has the full reference with examples.

## Fields that all widgets share

| Field in `spec` | What it holds |
|---|---|
| `widgetData` | What the widget shows and how. Each kind has its own fields here. |
| `apiRef` | The RESTAction that supplies the data |
| `widgetDataTemplate` | Which part of the data goes into which field of `widgetData` |
| `resourcesRefs` | The resources the widget uses: other widgets it shows, and objects its actions write |
| `resourcesRefsTemplate` | Entries of `resourcesRefs` that are built from data. [Add a button](../02-self-service/03-portal-pages/add-a-button.md) uses it to change the object that the page shows. With an `iterator`, such as `${ .notices }`, there is one entry for each item of a list. |
| `keyExtras` | The parameters from the page's address that change the content. [Give each row its own page](../02-self-service/03-portal-pages/give-each-row-its-own-page.md) shows it. |
| `identityContext` | Which facts about the user the RESTAction gets, such as `username`. [Use the user's identity](../02-self-service/04-restactions/advanced/use-the-users-identity.md) shows it. |

[The portal model](../02-self-service/portal-model-widgets-and-restactions.md) explains how they work together.

## Pages and layout

| Kind | `resource` | What it is for |
|---|---|---|
| `Flex` | `flexes` | Puts widgets below or next to each other. A page is a `Flex` with the annotation `krateo.io/nav-path`. |
| `Row` | `rows` | Puts widgets next to each other in a grid of 24 columns. |
| `Col` | `cols` | A column in a `Row`, with a width for each screen size. |
| `Splitter` | `splitters` | Areas side by side whose size people can change. |
| `Card` | `cards` | A box with a title and other widgets in it. |
| `Collapse` | `collapses` | Sections that open and close. |
| `Tabs` | `tabs` | Tabs that show one widget at a time. |
| `Divider` | `dividers` | A line between two parts, with or without a label. |
| `Layout` | `layouts` | The frame of the portal: header, sidebar, content and footer. |

## Titles and navigation

| Kind | `resource` | What it is for |
|---|---|---|
| `PageHeader` | `pageheaders` | The heading of a page, with a subtitle and buttons. |
| `Menu` | `menus` | The sidebar of the portal. There is only one. |
| `Breadcrumb` | `breadcrumbs` | The way from the start page to the current one. |
| `Dropdown` | `dropdowns` | A button that opens a list of entries. |
| `Steps` | `steps` | The steps of a process, and which one is reached. |

## Data

| Kind | `resource` | What it is for |
|---|---|---|
| `Table` | `tables` | Rows and columns, with sorting, filters, a menu for each row and an export. |
| `Listy` | `listies` | A list or a grid of cards, built from data. |
| `Descriptions` | `descriptions` | Names and values of one object. |
| `Tree` | `trees` | Entries in levels that open and close. |
| `Timeline` | `timelines` | Events in the order in which they happened. |
| `Statistic` | `statistics` | One number with a title. |
| `Progress` | `progresses` | A bar that shows how much is done. |
| `YamlViewer` | `yamlviewers` | An object as YAML. |
| `FlowChart` | `flowcharts` | Objects and the connections between them. |
| `BarChart` | `barcharts` | A chart with bars. |
| `LineChart` | `linecharts` | A chart with lines or areas over time. |
| `PieChart` | `piecharts` | Shares of a whole. |

## Text and signs

| Kind | `resource` | What it is for |
|---|---|---|
| `Paragraph` | `paragraphs` | A short text. |
| `Markdown` | `markdowns` | A longer text in Markdown. |
| `Tag` | `tags` | A small colored label. |
| `Badge` | `badges` | A dot or a number that draws attention. |
| `Alert` | `alerts` | A message that people should notice. |
| `Result` | `results` | The outcome of an action, for a whole page. |
| `Image` | `images` | A picture. |
| `QRCode` | `qrcodes` | A QR code. |

## Buttons and forms

| Kind | `resource` | What it is for |
|---|---|---|
| `Button` | `buttons` | Starts an action. |
| `ButtonGroup` | `buttongroups` | Several buttons as one. |
| `Form` | `forms` | Fields from a JSON schema, and an action that receives the values. |
| `Input` | `inputs` | A text field. |
| `InputNumber` | `inputnumbers` | A field for a number. |
| `Select` | `selects` | A choice from a list. |
| `Radio` | `radios` | A choice of which all options are visible. |
| `Segmented` | `segmenteds` | A switch between a few options. |
| `Checkbox` | `checkboxes` | One or more boxes to tick. |
| `Switch` | `switches` | On or off. |
| `Slider` | `sliders` | A number on a scale. |
| `DatePicker` | `datepickers` | A date. |
| `RangePicker` | `rangepickers` | A period. |
| `ColorPicker` | `colorpickers` | A color. |
| `FileInput` | `fileinputs` | A file whose content goes into the form. |
| `Upload` | `uploads` | An upload of files to an address. |
| `Filters` | `filters` | Fields that filter the tables and lists of the page with the same `prefix`. |

## For the portal itself

| Kind | `resource` | What it is for |
|---|---|---|
| `Theme` | `themes` | The colors and the font of the portal. |
| `ThemePreview` | `themepreviews` | Shows a theme before it is used. |

The portal's builders, such as the one for blueprints, are described by a kind of their own: `Builder` in the group `builders.templates.krateo.io`. It doesn't share the fields above.
