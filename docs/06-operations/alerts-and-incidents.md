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

## Next steps

- [Handle incidents](./handle-incidents.md)
- [Troubleshoot by Ready reason](./troubleshoot-by-ready-reason.md)
- [alert-provider, the component](/components/operations/alert-provider)
- [incident-provider, the component](/components/operations/incident-provider)
