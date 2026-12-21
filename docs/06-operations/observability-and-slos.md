---
title: Observability and SLOs
description: Metrics, logs and traces are collected centrally.
sidebar_position: 2
type: explanation
status: draft
capability: '5.1'
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

Metrics, logs and traces are collected centrally. Service-level objectives are measured from them and shown in the portal, with maintenance windows excluded.

## Components

krateo-observability, krateo-slo-rollup, krateo-portal-rollup, krateo-sse-proxy, otel-collector-deployment, otel-collector-daemonset, otel-collector-gateway, otel-collector-tailsampling, otel-collector-export, clickhouse-operator, mongodb-operator (upstream operators), provider-runtime, frontend (observability-page).
