---
title: jq functions for health, quantities and hashes
description: The functions that snowplow adds to jq, to compare health states and to calculate with Kubernetes quantities.
sidebar_position: 3
type: how-to
---

Snowplow adds some functions to jq. They work in every expression of a RESTAction, and in the expressions of widgets.

| To use | Write first | Functions |
|---|---|---|
| **Hashes** | nothing | `sha256` turns a text into its SHA-256 hash. |
| **Quantities** such as `100m` or `16Mi`, as numbers | `include "quantity";` | `quantity`, `millicores`, `bytes`, `sum_quantities`, `utilization_pct`, `provisioning_verdict`. A value that can't be read becomes `null`, never `0`. |
| **Health**, which services report in many ways (`Healthy`, `running`, `GREEN`, `CrashLoopBackOff`), as `OK`, `Warning`, `Critical` or `Unknown` | `include "health";` | `normalize_health`, `worst_health`, `health_summary`, `health_rollup`, and for used capacity `usage_pct`, `usage_health`, `usage_summary` |

This RESTAction adds up the CPU and the memory that the games ask for, and reports the worst health of their Pods. It uses the `run` command and the two games from [Write a RESTAction](../write-a-restaction.md#before-you-start):

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: game-pods
  namespace: demo-system
spec:
  api:
    - name: pods
      path: /api/v1/namespaces/demo-system/pods?labelSelector=app.kubernetes.io/name=golden-path
      filter: >-
        include "quantity";
        include "health";
        {
          cpu: ([.pods.items[].spec.containers[].resources.requests.cpu | millicores] | add),
          memory: ([.pods.items[].spec.containers[].resources.requests.memory | bytes] | add),
          health: ([.pods.items[].status.phase | normalize_health] | worst_health)
        }
EOF
run game-pods
```

```
{
  "pods": {
    "cpu": 20,
    "health": "OK",
    "memory": 33554432
  }
}
```

Each game asks for `10m` of CPU and `16Mi` of memory. Together that's 20 millicores and 33,554,432 bytes. Both Pods are `Running`, which counts as `OK`.

To try an expression without a RESTAction, see [Test a jq expression](./test-a-restaction.md#test-a-jq-expression).
