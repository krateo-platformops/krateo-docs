---
title: Observability data model
description: Where logs, metrics and traces come from, which tables they are in, how long they stay, and how to query them.
sidebar_position: 5
type: explanation
---

Everything Krateo observes ends up in ClickHouse, a database that runs in your cluster. This page is for people who want to search it themselves or connect their own tools. If you only want to know whether the platform is fine, start with [Observability and SLOs](./observability-and-slos.md).

## Collectors

[OpenTelemetry collectors](https://opentelemetry.io/docs/collector/) bring in the data:

| Collector | Runs | Collects |
|---|---|---|
| Node collector | On every node | The logs of all containers, the use of CPU, memory and disk, and what applications send themselves |
| Cluster collector | Once | Kubernetes events and the state of the cluster's objects |
| Trace collector | Once | The traces from the node collectors. It decides which ones are kept |

Krateo's components send their traces and metrics to the node collector. Your applications can do the same with OTLP, OpenTelemetry's protocol:

| Protocol | Address |
|---|---|
| gRPC | `otel-collector-daemonset-opentelemetry-collector.krateo-system.svc:4317` |
| HTTP | `http://otel-collector-daemonset-opentelemetry-collector.krateo-system.svc:4318` |

On nodes that run a collector, you can use `otel-collector-daemonset-local.krateo-system.svc` instead, with the same ports. It delivers to the collector on the same node, which adds the pod's details to the data. On a node without a collector, the connection fails.

If your cluster restricts traffic with network policies, allow these connections.

You don't need to do anything for logs. What a container writes to its standard output and standard error is collected.

:::warning[Logs can contain secrets]
The node collector stores what your applications write. Make sure that they don't log passwords, tokens or personal data.
:::

## Tables

Logs, metrics and traces are in the database `default`, in the tables that OpenTelemetry's ClickHouse exporter defines:

| Table | One row is | Useful columns |
|---|---|---|
| `otel_logs` | A line of a log, or a Kubernetes event | `Timestamp`, `ServiceName`, `Body`, `LogAttributes`, `ResourceAttributes` |
| `otel_traces` | One step of a request | `Timestamp`, `TraceId`, `SpanName`, `Duration`, `StatusCode` |
| `otel_metrics_gauge` | A measured value, such as memory in use | `TimeUnix`, `MetricName`, `Value` |
| `otel_metrics_sum` | A counter, such as requests answered | `TimeUnix`, `MetricName`, `Value` |
| `otel_metrics_histogram` | A distribution, such as answer times | `TimeUnix`, `MetricName`, `Count`, `BucketCounts` |

There are more tables with the prefix `krateo_`. They hold summaries for the portal, and the audit trail. They can change with any version, so don't build on them.

The column `SeverityText` is empty for many programs, because each one writes its level in its own way. Search in `Body` instead.

### How long data is kept

Logs, traces and metrics stay for 7 days, counted from the time stamp of the row. The audit trail and the summaries have their own periods.

If the volume fills up, no new data can be stored. Default alerts warn when a volume is 80 and 90 percent full, and when the database's disk has less than 20 percent free.

### Find the rows you need

Each row in `otel_logs` says where it comes from:

| To find | Filter by |
|---|---|
| A namespace | `ResourceAttributes['k8s.namespace.name'] = 'demo-system'` |
| A pod | `ResourceAttributes['k8s.pod.name'] = 'my-pod'` |
| A component of Krateo | `ServiceName = 'snowplow'` |
| Kubernetes events only | `ResourceAttributes['telemetry.source'] = 'k8s-events'` |
| The events of a composition | `LogAttributes['krateo.io/composition-name'] = 'my-game'` |

`ServiceName` is empty for Kubernetes events, and for pods that don't name their application in a label.

## Query the data

You need `kubectl` with the right to run commands in Krateo's namespace. Krateo comes with an account that can only read, `analyst`. Define a short command that signs in with it:

```sh
ask() {
  POD=$(kubectl get pods -n krateo-system -o name | grep clickhouse-clickhouse-0)
  kubectl get secret clickhouse-analyst-credentials -n krateo-system \
    -o jsonpath='{.data.password}' | base64 -d |
  kubectl exec -i -n krateo-system "$POD" -- sh -c '
    IFS= read -r CLICKHOUSE_PASSWORD; export CLICKHOUSE_PASSWORD
    exec clickhouse-client --user analyst --query "$1"' sh "$1"
}
```

Then ask, for example, which components wrote the most lines with the word "error" in the last hour:

```sh
ask "
  SELECT ServiceName, count() AS lines
  FROM otel_logs
  WHERE Timestamp > now() - INTERVAL 1 HOUR AND Body ILIKE '%error%'
  GROUP BY ServiceName ORDER BY lines DESC LIMIT 10
  FORMAT PrettyCompact"
```

Or what happened to one composition:

```sh
ask "
  SELECT Timestamp,
    JSONExtractString(Body, 'object', 'reason') AS reason,
    JSONExtractString(Body, 'object', 'message') AS message
  FROM otel_logs
  WHERE Timestamp > now() - INTERVAL 1 DAY
    AND ResourceAttributes['telemetry.source'] = 'k8s-events'
    AND LogAttributes['krateo.io/composition-name'] = 'my-game'
  ORDER BY Timestamp DESC LIMIT 20
  FORMAT PrettyCompact"
```

Always limit the time in a query, as in the examples. A query that runs longer than 30 seconds is stopped.

:::warning[The account sees everything]
Whoever has this password reads the logs of all namespaces, and the audit trail with names and addresses of people. Give it only to people who may see that.
:::

## Who reads it

- **The portal** shows summaries under **Observability** and the notifications behind the bell.
- **The alerts** ask it at regular intervals.
- **HyperDX** is the console behind it, for the platform's own administrators. It has no public address, because it shows the logs of all namespaces and doesn't know the rights that people have in the portal.

## Next steps

- [Read SLOs and plan maintenance](./read-slos-and-plan-maintenance.md)
- [Observability, the component](/components/operations/observability)
