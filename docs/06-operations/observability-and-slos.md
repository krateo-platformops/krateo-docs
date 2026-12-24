---
title: Observability and SLOs
description: What Krateo records about your platform, where you see it, and how it measures its own service levels.
sidebar_position: 2
type: explanation
capability: '5.1'
---

Krateo watches itself and everything that runs next to it. It collects logs, metrics and traces from the whole cluster, keeps them in a database of its own, and shows them in the portal. You don't have to set anything up: it's part of the default installation.

## What you see in the portal

Administrators find it under **Observability**. Four numbers at the top answer the first question of the day, whether everything is fine: components ready, compositions not ready, errors, and the availability of the portal's API.

The tabs below lead to the details:

| Tab | The question it answers |
|---|---|
| **Reconciliation** | Do my services arrive at the state that was ordered, and how long does it take? |
| **Telemetry** | Which errors keep coming back, and which pods use the most? |
| **Components** | Are Krateo's own parts running, and in which version? |
| **Traces** | Why did this one request take so long? |
| **SLOs** | Does the platform keep its promises over time? |

**Time range** applies to all tabs except **Components**, which always shows the present.

Two more pages build on the same data: **Alerts** shows what is being watched, and **Incidents** the problems that were found.

## How it works

```mermaid
flowchart LR
  subgraph cluster [Your cluster]
    pods[Pods and nodes]
    krateo[Krateo's components]
  end
  pods -- logs, metrics --> col[OpenTelemetry collectors]
  krateo -- traces, logs, metrics --> col
  col --> db[(ClickHouse)]
  db --> portal[Portal]
  db --> hyper[HyperDX]
  db --> alerts[Alerts]
```

Collectors gather the data in [OpenTelemetry](https://opentelemetry.io/docs/) format, the open standard for it. They store it in [ClickHouse](https://clickhouse.com/docs), a database for large amounts of events. The portal, the alerts and HyperDX, a console for searching logs, all read from there.

[Observability data model](./observability-data-model.md) describes the parts and the tables.

## What an SLO is

A **service level objective** is a promise in numbers: "at least 99.9 % of requests are answered". It says more than a list of errors, because it tells you whether the errors matter.

Krateo measures two kinds for its own portal:

- **Availability:** the share of requests that were answered without a fault of the platform. A person who asks for something that doesn't exist, or that they may not see, doesn't count as a fault.
- **Speed:** the time within which 95 of 100 requests, or actions such as opening a page, are finished.

Both are measured twice: at the API, and in the browsers of the people who use the portal.

### The error budget

A target of 99.9 % leaves 0.1 % for things that go wrong. That's the error budget. The **burn** tells you how fast it's being used up: at 1×, it lasts exactly for the period, at 10×, only for a tenth of it. As long as there's budget left, you can take a risk, such as an upgrade. When it's gone, stability comes first.

The **SLOs** tab shows the burn for the time range you choose, up to 7 days.

### Planned maintenance

An announced downtime isn't a broken promise. Declare it as a maintenance window. Krateo then leaves that time out of the availability, says next to it how much it left out, and holds back the incidents of its alerts. [Read SLOs and plan maintenance](./read-slos-and-plan-maintenance.md) shows how.

## What the figures don't tell you

- **Without requests, there's no measurement.** Availability counts requests. If nobody uses the platform while it's down, the figure doesn't show it.
- **They describe Krateo, not your applications.** The logs and metrics of your applications are collected, but their service levels are yours to define.
- **It lives in the same cluster.** If the whole cluster is down, nothing is collected and no alert can fire. Watch the portal's address from outside, too.

## Next steps

- [Read SLOs and plan maintenance](./read-slos-and-plan-maintenance.md)
- [Troubleshoot by Ready reason](./troubleshoot-by-ready-reason.md)
- [Observability, the component](/components/operations/observability)
