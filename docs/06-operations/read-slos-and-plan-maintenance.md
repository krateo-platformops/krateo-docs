---
title: Read SLOs and plan maintenance
description: Check whether the platform keeps its service levels, and announce a downtime so it doesn't count against them.
sidebar_position: 7
type: how-to
---

You need an account in the group `admins` for the portal, and administrator rights on the cluster to declare maintenance. [Observability and SLOs](./observability-and-slos.md) explains the terms.

## Read the SLOs

1. In the portal, open **Observability** and select the **SLOs** tab.
2. Choose the period under **Time range**: 1 hour, 6 hours, 24 hours or 7 days. The line **Window** shows exactly from when to when.
3. Look at **Availability** first. The two cards show the API and the user interface: the share of requests answered without a fault of the platform, whether it meets the target, how many failed, and how fast the error budget is being used up.
4. Go on to **Latency**. **p95 falls in** is the range that holds the time within which 95 of 100 requests are finished. Compare it with the target beside it.
5. Under **Trends**, see whether it's getting better or worse.

How to read what you find:

| You see | It means |
|---|---|
| **No interactions in this window**, or no samples | Nobody used that part in this period, or nothing was collected. It's neither good nor bad |
| A percentage that is based on few requests | One failed request weighs a lot. Choose a longer time range |
| A burn above 1× | The error budget won't last. Look at the **Telemetry** tab for the errors behind it |
| **Maintenance excluded** | Declared downtime isn't part of the availability and the burn. The times under **Latency** still include it |

## Announce a downtime

Before you work on the cluster, for example to upgrade its nodes, declare a maintenance window. Leave the end open, because work takes as long as it takes:

```sh
kubectl apply -f - <<EOF
apiVersion: observability.krateo.io/v1alpha1
kind: MaintenanceWindow
metadata:
  name: node-upgrade
spec:
  start: "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  reason: Upgrade of the worker nodes
EOF
```

Check that it's active:

```sh
kubectl get maintenancewindows
```

```text
NAME           PHASE    START   END   SETTLE   LATE    REASON                        AGE
node-upgrade   Active   20s           10m      false   Upgrade of the worker nodes   20s
```

`LATE` can also say `true`, if a second passed between the start and the creation. That makes no difference.

From now on, most alerts that fire open no incident. Alerts with `maintenancePolicy: Ignore` in their `spec` still do. Some of the default alerts have it, for example those for volumes that are filling up and for certificates that expire soon. Set it on your own alerts if planned work can't cause them and you never want to miss them. The window applies to the whole cluster, so keep it short.

## End the downtime

When everything runs again, set the end to now:

```sh
kubectl patch maintenancewindow node-upgrade --type merge \
  -p "{\"spec\":{\"end\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}}"
```

**Don't forget this step.** An open window goes on suppressing incidents until somebody closes it. After 24 hours, the alert **A maintenance window has been open too long** reminds you.

The window then changes to `Settling`: for another 10 minutes, Krateo gives the platform time to calm down. After that it's `Ended`. Each alert follows a little later, because it has to look at a period without the downtime first. An alert that looks at the last hour is back an hour after that.

A few minutes later, the **SLOs** tab shows the time that was left out as **Maintenance excluded**. It includes the 10 minutes of settling.

## Correct a window

- **The end can only move earlier.** Nobody can extend a window or remove its end afterwards to hide a problem. If you mistyped the end, set the right, earlier time.
- **Start and reason can't be changed.** Delete the window and declare it again:

  ```sh
  kubectl delete maintenancewindow node-upgrade
  ```

  Deleting it ends its effect on alerts at once, and on the figures within about five minutes.
- **You forgot to declare it?** Create the window afterwards, with both `start` and `end`. The column `LATE` then says `true`. The figures on the **SLOs** tab leave the time out within about five minutes.

## Next steps

- [Troubleshoot by Ready reason](./troubleshoot-by-ready-reason.md)
- [Upgrade Krateo](../08-administration/upgrade-krateo.md)
