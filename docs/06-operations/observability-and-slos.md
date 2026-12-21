---
title: Observability and SLOs
description: Metrics, logs and traces are collected centrally.
sidebar_position: 2
type: explanation
status: draft
capability: '5.1'
audience: [eval, plat, sre, sec, fin]
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Metrics, logs and traces are collected centrally. Service-level objectives are measured from them and shown in the portal, with maintenance windows excluded.

## Components

- [krateo-observability](/components/operations/observability)
- [krateo-slo-rollup](/components/operations/observability)
- [krateo-portal-rollup](/components/operations/observability)
- [krateo-sse-proxy](/components/operations/observability)
- [otel-collector-deployment](/components/operations/observability)
- [otel-collector-daemonset](/components/operations/observability)
- [otel-collector-gateway](/components/operations/observability)
- [otel-collector-tailsampling](/components/operations/observability)
- [otel-collector-export](/components/operations/observability)
- [clickhouse-operator](/components/operations/observability)
- [mongodb-operator](/components/operations/observability): upstream operators
- [provider-runtime](/components/clouds/provider-runtime)
- [frontend](/components/self-service/frontend): observability-page
