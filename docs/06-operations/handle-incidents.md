---
title: Handle incidents
description: Write an alert for your application, find the incident it opens, solve the problem, and close it.
sidebar_position: 8
type: how-to
---

This guide goes through one incident from start to end, with a small application that has a problem. You need an account in the group `admins`, and `kubectl` with administrator rights on the cluster.

An **alert** is a rule, such as "at least 5 failed payments within a minute". An **incident** is one occurrence of the problem, from the moment it was noticed until it's closed.

## 1. Start an application with a problem

```sh
kubectl create namespace shop
kubectl create deployment shop -n shop --image=busybox:1.37 -- \
  sh -c 'while true; do echo "payment failed: no answer from the bank"; sleep 5; done'
```

## 2. Write an alert

The alert counts the lines of the log that match `where`. This one fires when there are at least 5 of them within a minute:

```sh
kubectl apply -f - <<EOF
apiVersion: observability.krateo.io/v1alpha1
kind: Alert
metadata:
  name: payments-failing
  namespace: shop
spec:
  displayName: Payments are failing
  description: Customers can't pay in the shop.
  where: >-
    ResourceAttributes['k8s.namespace.name'] = 'shop'
    AND Body ILIKE '%payment failed%'
  interval: 1m
  threshold: 5
  thresholdType: above
  severity: High
EOF
```

- **`where`** is a condition in ClickHouse SQL. [Observability data model](./observability-data-model.md#find-the-rows-you-need) shows what you can filter by. Always name a namespace, or the alert also counts lines of other applications.
- **`interval`** is the period in which it counts: `1m`, `5m`, `15m`, `30m`, `1h`, `6h`, `12h` or `1d`.
- **`thresholdType: above`** means "this many or more".
- **`severity`** is `Critical`, `High`, `Medium` or `Low`. The incident takes it over.

After a few minutes, the alert fires:

```sh
kubectl get alerts -n shop
```

```text
NAME               STATE   PHASE    TYPE   INCIDENTS   OBSERVED   INTERVAL   THRESHOLD   AGE
payments-failing   ALERT   Synced   Logs   True        0s         1m         5           2m1s
```

## 3. Find the incident

```sh
kubectl get incidents -n shop
```

```text
NAME                               ALERT              STATE   AGE
payments-failing-20261224-203102   payments-failing   Open    1s
```

In the portal, open **Incidents** and select it. The page shows the alert that opened it, whether that alert is still firing, and since when. The note **No analysis for this incident** is fine here: this incident is for a person to look into.

The lines of the log aren't on that page. To read them, use the alert's `where` in a query, as [Observability data model](./observability-data-model.md#find-the-rows-you-need) shows.

If there's no incident although the alert fires, ask the alert why:

```sh
kubectl get alert payments-failing -n shop \
  -o jsonpath='{.status.conditions[?(@.type=="OpensIncidents")].message}{"\n"}'
```

## 4. Solve the problem

Here, stopping the application is enough:

```sh
kubectl delete deployment shop -n shop
```

Check with `kubectl get alerts -n shop` that the alert goes back to `OK` within a few minutes. If it doesn't, the cause is still there. The incident stays open until you close it.

## 5. Close the incident

On the incident's page in the portal, open the **⋯** menu, select **Close without verifying**, and confirm with **Close incident**. You can't take this back, but a new incident opens if the problem returns.

Or on the command line:

```sh
kubectl patch incidents -n shop --type merge -p '{"spec":{"closed":true}}' \
  $(kubectl get incidents -n shop -o name | cut -d/ -f2)
```

## If an alert is too loud

- **It fires for harmless things:** make `where` more precise, or raise `threshold`.
- **You're working on the cause already:** pause it. It's still checked, but opens no incident:

  ```sh
  kubectl annotate alert payments-failing -n shop krateo.io/paused=true
  ```

  Don't forget to resume it:

  ```sh
  kubectl annotate alert payments-failing -n shop krateo.io/paused-
  ```

- **You're about to work on the cluster:** [announce the downtime](./read-slos-and-plan-maintenance.md#announce-a-downtime) instead.

## Clean up

```sh
kubectl delete namespace shop
```

## Next steps

- [Incident runbook](./incident-runbook.md), to fill in for your own team
- [Troubleshoot by Ready reason](./troubleshoot-by-ready-reason.md)
- [Observability data model](./observability-data-model.md)
