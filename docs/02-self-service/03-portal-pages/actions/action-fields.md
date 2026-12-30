---
title: Fields of an action
description: The fields of an action, type by type, and where this section shows them.
sidebar_position: 12
type: reference
---

This page lists the fields of each type of action. The links lead to the page that shows a field with an example.

The fields that translate a text aren't in the tables. Most of their names end in `Key` or `Params`. Your cluster has the full list:

```sh
kubectl explain button.spec.widgetData.actions.rest \
  --api-version=widgets.templates.krateo.io/v1beta1
```

## Values and expressions

Some fields can contain values that are known only at the click:

| Written as | What it is | Where it works |
|---|---|---|
| `${name}` | The field `name` of the row or the form | Texts of a `confirmation`, `target`, the `title` of a drawer or a dialog, the `path` of `navigate` and `service`, the `text` of `copy` |
| `${ .response.metadata.name }` | A jq expression. `.response` is the answer to the request. | Messages, `verify`, `onSuccessNavigateTo`, `onSuccessSetExtras`, `onErrorSetExtras` |
| `${ .json.name }` | A jq expression. `.json` holds the values of the row or the form. | `payloadToOverride` |

## Every type

| Field | What it does |
|---|---|
| `id` | The name of the action. The widget [names the action to run](./index.md#where-an-action-can-run) by its `id`. Required. |
| `type` | The type of the action, such as `rest`. Required. |
| `loading` | With `display: true`, the button shows a spinner until the action is done. Not for `copy` and `dismiss`. |

## rest

| Field | What it does |
|---|---|
| `resourceRefId` | The [entry of `resourcesRefs`](./create-a-resource.md#create-a-configmap) that says which resource it is, and what to do with it |
| `target` | The resource of a row, [in place of `resourceRefId`](../add-a-menu-to-each-row.md#delete-a-row): `apiVersion`, `resource`, `name`, `namespace` and `verb`. With `subresource: status`, the request changes only the status. |
| `headers` | HTTP headers, each as `"Name: value"`. Required, but the list can be empty. They aren't sent with `ops` and `fanOutPath`. |
| `payload` | The [content of the request](./create-a-resource.md#create-a-configmap) |
| `payloadToOverride` | Fields of the payload to set [at the click](./create-a-resource.md#create-another-one-with-every-click), or from [the values of a form](../add-a-form.md#see-what-the-form-created). Each entry has a `name` and a `value`. On a button, only values with `{unix}` or `{now}` have an effect. |
| `ops` | [Several requests](./make-several-changes.md#send-different-requests-ops), one after the other |
| `fanOutPath` | The form field with a list: the action sends [one request for each value](./make-several-changes.md#repeat-a-request-for-each-value-of-a-list-fanoutpath) |
| `readFirst` | Reads other resources before the request, and [checks them](#readfirst) |
| `confirmation` | The [text of the confirmation](#confirmation) |
| `requireConfirmation` | With `true`, the portal also asks before an action with the verb `GET`. It always asks before the other verbs. |
| `confirmAgentOnly` | With `true`, the portal sends the request without a confirmation when the user clicks. It still asks when the portal's AI assistant runs the action. Meant for the user's own settings, such as the layout of a page. |
| `successMessage`, `errorMessage` | The [messages](./create-a-resource.md#create-a-configmap) after the request |
| `errorDetails` | A text for the **Details** of the error, such as whom to ask for help |
| `errorMessageCases` | Other messages for certain errors. The first entry that fits is used: `status` is the code, such as `"409"` or `"4xx"`, `when` is an expression, and `fallback` is the message. `key` is required, and names a translation of it. |
| `verify`, `verifyFailedMessage` | An expression that [checks the answer](./change-a-resource.md#check-that-the-change-took-effect), and the text of the warning. Not with `ops`, `fanOutPath` or `onEventNavigateTo`. |
| `undo` | Adds an [**Undo** button](./change-a-resource.md#change-a-field) to the message. `restore` lists the fields to put back, and `label` is the text of the button. |
| `onConflict` | What to do if somebody else [changed the resource](#onconflict) in the meantime |
| `onSuccessNavigateTo` | The page to open [after the request](./open-a-page-after-a-change.md#open-it-at-once-onsuccessnavigateto) |
| `onEventNavigateTo` | The page to open [after a Kubernetes event](#oneventnavigateto) |
| `onSuccessSetExtras`, `onErrorSetExtras` | Values from the answer for the other widgets of the page, such as `{lastName: "${ .response.metadata.name }"}`. A widget that has `lastName` in its [`keyExtras`](../give-each-row-its-own-page.md) reads it as `.lastName`. Not with `ops` and `fanOutPath`. |

### confirmation

| Field | What it does |
|---|---|
| `title`, `message`, `okLabel` | The [question, the text under it and the label of the button](./delete-a-resource.md). Required. |
| `typeToConfirm` | `value` is the text that the user [has to type](./delete-a-resource.md) |
| `alert` | A colored box under the message. `type` is `warning`, `info` or `error`, and `message` is the text. `items` adds a list, each entry with a `label` and optionally a link in `href` and a `tag`. In a table, `itemsFrom` takes the list from a field of the row. |
| `note` | A line of text below the box |
| `changes` | In a form: the fields whose old and new value the dialog shows, each with its `name` and a `label` |
| `okDisabledReason` | Locks the button, and shows this text as the reason |

### ops

An entry sends a request, or waits for something with `await`:

| Field | What it does |
|---|---|
| `resourceRefId`, `payload`, `payloadToOverride` | The same as in the action itself |
| `when` | An expression. The request is sent only if the result is `true`. |
| `fanOutPath` | The same as in the action itself, for this entry only |
| `okStatuses` | Errors that count as a success: `["409"]` for a resource that exists already, `["404"]` for one that is already deleted |
| `errorMessage`, `errorDetails`, `errorMessageCases`, `onErrorSetExtras` | The same as in the action itself, for when this request fails |
| `await` | Waits before the next request, instead of sending one. The portal reads the address in `path` until the expression in `until` is `true`, and shows a window with `title` and `message`. Its other fields are for lists and for more texts in this window. |

### readFirst

The portal reads twice: before the confirmation, and again right before it sends the request. If a check fails, or something changed in between, it sends nothing.

| Field | What it does |
|---|---|
| `reads[].name` | The name of the result. Expressions read it as `.read.<name>`. Required. |
| `reads[].path` | The address, such as `/call?apiVersion=v1&resource=configmaps&namespace=action-demo&name=shop-settings`. Required. |
| `reads[].each` | A form field with a list: the portal reads once for each value, and the result is a list |
| `mustHold[].that` | An expression that has to be `true`, such as `${ .read.shop.data.maintenance == "off" }`. Required. |
| `mustHold[].message` | What the user reads if it isn't |

### onConflict

It works if the payload has the `metadata.resourceVersion` that the page has read. Kubernetes then refuses the request if somebody changed the resource since. With `onConflict`, the portal reads the resource again, and repeats the request once if the change doesn't matter. All three fields are required.

| Field | What it does |
|---|---|
| `reread` | The `id` of the entry in `resourcesRefs` that reads the resource, with the verb `GET` |
| `shown` | The values that the page shows, such as `{color: blue}` |
| `unchanged` | An expression that compares `.shown` with the resource as it is now, `.current`. The portal repeats the request only if the result is `true`. |

### onEventNavigateTo

[Wait until a composition is installed](./open-a-page-after-a-change.md#wait-until-a-composition-is-installed-oneventnavigateto) has an example.

| Field | What it does |
|---|---|
| `eventReason` | The event to wait for. Required. |
| `url` | The page to open. Required. |
| `timeout` | How long to wait, in seconds. `50` by default. |
| `loadingMessage` | The message while the portal waits |
| `reloadRoutes` | With `false`, the portal doesn't look for new pages before it opens the page |

## service

[Call another service](./call-another-service.md) has an example.

| Field | What it does |
|---|---|
| `service` | The name of the service. Required. |
| `method` | `POST`, `PUT`, `PATCH` or `DELETE`. Required. |
| `path` | The part of the address after the prefix of the service |
| `query` | The parameters of the address, such as `{people: "5"}` for `?people=5` |
| `payloadToOverride` | The content of the request, field by field |
| `causeLinks` | Links to pages of the portal, for the reasons that the service gives when it refuses a request |

A `service` action also has these fields of a `rest` action: `confirmation`, `successMessage`, `errorMessage`, `errorMessageCases`, `onSuccessNavigateTo`, `onSuccessSetExtras` and `onErrorSetExtras`.

## navigate

| Field | What it does |
|---|---|
| `path` | The [page of the portal or the site](./open-a-page.md) to open |
| `pathValueKey` | In a table: the field of the row that holds the address, in place of `path` |
| `requireConfirmation` | With `true`, the portal asks before it opens the page |

## openDrawer and openModal

| Field | What it does |
|---|---|
| `resourceRefId` | The widget to show in the [drawer](./open-a-drawer.md) or the [dialog](./open-a-dialog.md). Required. |
| `title` | The text at the top |
| `size`, `customWidth` | How wide it is: see [the drawer](./open-a-drawer.md) and [the dialog](./open-a-dialog.md) |
| `extras` | In a table: values of the row for the widgets inside, such as `{database: name}`. A widget that has `database` in its [`keyExtras`](../give-each-row-its-own-page.md) reads it as `.database`. |
| `extrasValues` | The same without a row: `{database: orders}` passes the text `orders` |

## copy

| Field | What it does |
|---|---|
| `text` | The [text for the clipboard](./copy-a-text.md). Required. |
| `successMessage` | The message after the click |

`dismiss` has no other fields.
