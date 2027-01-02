---
title: Alerts and incidents
description: What Krateo watches by itself, how a firing alert becomes an incident, and how the incident ends.
sidebar_position: 3
type: explanation
capability: '5.2'
---

An **alert** is a rule: "if this happens more than twice in 15 minutes, tell me". An **incident** is one occurrence of the problem, from the moment it was noticed until it's closed. Krateo keeps the two apart, so that a rule which fires a hundred times doesn't leave you with a hundred problems.

## What is watched from the start

A new installation comes with a set of alerts for the platform itself. They cover, among others:

- services that don't become ready, or whose reconciliation keeps failing
- pods that crash again and again, or whose image can't be pulled
- volumes that are filling up
- the service levels of the portal

In the portal, **Alerts** lists them with their state:

| State | It means |
|---|---|
| **OK** | The rule was checked, and all is well |
| **Firing** | The condition is met right now |
| **Pending** | The condition is met, but not for long enough yet. A new alert also shows this until its first result |
| **Not evaluated** | The alert isn't set up for checking yet, or that failed |
| **Paused** | Somebody paused it. It's still checked, but opens no incident |

You can add alerts of your own, for the platform or for an application. An alert is a Kubernetes object like any other, so you can keep it in Git next to the application it watches.

## From alert to incident

```mermaid
flowchart LR
  data[(Logs, metrics, traces)] -- checked every few minutes --> alert[Alert]
  alert -- fires --> incident[Incident, open]
  alert -- fires again --> incident
  incident -- somebody closes it --> closed[Incident, closed]
```

- When an alert fires, it opens an incident.
- While that incident is open, further firings of the same alert go to it. There's no second one.
- When the alert fires again after the incident was closed, a new one opens.

The incident is in the same namespace as its alert. Whoever may read incidents there sees it in the portal under **Incidents**.

### Alerts that open no incident

- **Alerts on a metric or on a calculated value** only change their own state. If you want an incident for them, set `opensIncident: true`.
- **During planned maintenance**, incidents are held back. See [Read SLOs and plan maintenance](./read-slos-and-plan-maintenance.md).
- **Paused alerts** are still checked, but open nothing.
- **New alerts that fire when something is missing** (`thresholdType: below`) wait at first, so that they don't fire before any data has arrived. The wait is `interval` times `consecutiveWindows`, plus one more `interval`.

## How an incident ends

In a default installation, a person closes it. Krateo doesn't close an incident just because the alert went quiet: the cause may still be there, and somebody should have looked. The incident stays in the list as **Closed**, so that you can look it up when the problem comes back.

Closing is final. If the problem returns, you get a new incident with its own history.

## What alerts can't do

Alerts read the data that Krateo collects in your cluster. If the whole cluster is down, nothing can fire. Watch the portal's address from outside as well.

## An alert that fires without a cause

On installer versions that bring krateo-observability 0.1.130, for example 0.3.1097 to 0.3.1110, the alert `sre-audit-queue-not-sent` can fire without a cause, about half an hour after the installation: it matches the log of the alerting program itself. This shows your version:

```sh
kubectl get compositiondefinition krateo-observability -n krateo-system -o jsonpath='{.spec.chart.version}{"\n"}'
```

To check whether it's a real case, run two queries. They use the command `ask` from [Query the data](./observability-data-model.md#query-the-data):

```sh
ask "
  SELECT Timestamp, ServiceName, ResourceAttributes['k8s.pod.name'] AS pod, Body
  FROM otel_logs
  WHERE Timestamp >= now() - INTERVAL 1 DAY
    AND position(Body, 'audit queue: records could not be sent before shutdown') > 0
    AND NOT startsWith(Body, '[ALERT-TASK]')
  ORDER BY Timestamp"
ask "
  SELECT ServiceName, Attributes['reason'] AS reason, max(Value)
  FROM otel_metrics_sum
  WHERE MetricName = 'krateo.audit.queue.not_sent' AND TimeUnix >= now() - INTERVAL 1 DAY
  GROUP BY 1, 2"
```

- **The first one returns a row, or the second one a value above 0:** don't close the incident. Follow the steps in it. The second query can also show a case that is older than a day, because the program keeps its count until it restarts.
- **Both return nothing:** leave this incident open until you have [updated](../08-administration/upgrade-krateo.md) to installer 0.3.1111 or later, which repairs the alert. If you close it, a new one opens. While it's open, a real case may be added to it instead of opening a second incident, so run both queries again from time to time, for example once a day. After the update, run them once more, and if they return nothing, close the incident.

## Next steps

- [Handle incidents](./handle-incidents.md)
- [Incident runbook](./incident-runbook.md)
- [Troubleshoot by Ready reason](./troubleshoot-by-ready-reason.md)
- [alert-provider, the component](/components/operations/alert-provider)
- [incident-provider, the component](/components/operations/incident-provider)
