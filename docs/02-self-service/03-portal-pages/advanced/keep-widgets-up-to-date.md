---
title: Keep widgets up to date
description: How widgets follow changes in the cluster by themselves, on a Kubernetes event, or from a stream.
sidebar_position: 2
type: how-to
---

Widgets follow changes in the cluster in three ways.

## Automatically

Snowplow keeps the data of each widget in its cache, and watches the cluster for changes to the objects behind it. When one changes, snowplow refreshes that data and sends the browser a signal, and the page fetches the widget again. On the notice board from [Build a portal page](../build-a-portal-page.md), a new notice therefore appears without a reload. This works for every widget whose RESTAction reads the Kubernetes API, with nothing to configure.

One kind of request is an exception: a `path` with a `fieldSelector` on a field other than the name or the namespace. Its widget changes only after a reload, so select the items in the `filter` of the RESTAction instead.

## When a Kubernetes event arrives

`Table`, `Listy`, `Paragraph`, `Statistic`, `Card`, `Tag`, `Timeline`, `Tree`, `Segmented` and the charts take a `watch` list. When an event arrives about a matching object, the widget fetches its data again:

```yaml
widgetData:
  watch:
    - apiVersion: composition.krateo.io/v1-2-0
      kind: GoldenPath
      namespace: demo-system
```

`apiVersion` and `kind` are required. `namespace` and `name` narrow the match to one namespace or one object. Events reach the portal through Krateo's event stream, which comes with Krateo's observability components.

## As a stream

A `Listy` with `sseEndpoint` and `sseTopic` adds items as a server-sent event stream delivers them, and keeps at most `maxItems` of them (200 by default). Use it for a live feed, such as recent events.

## Next steps

- [All widgets](../widgets/index.md)
- [How snowplow serves the portal](../../05-under-the-hood/how-snowplow-serves-the-portal.md)
