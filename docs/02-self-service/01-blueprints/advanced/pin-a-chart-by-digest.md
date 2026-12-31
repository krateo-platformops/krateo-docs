---
title: Pin a chart by digest
description: Name a blueprint's chart by the sha256 digest of its OCI manifest, so that a version tag moved in the registry can't change what Krateo installs.
sidebar_position: 3
type: how-to
---

A chart version in an OCI registry is a tag, and a tag can be moved: whoever can push to the registry can publish different content under `1.2.0`. A blueprint that names the chart by version would then install the new content on its next fetch.

`spec.chart.digest` names one exact build instead. Krateo fetches the chart by digest, and checks that what it receives matches it. So nobody who takes over the registry or a publishing account can slip their own chart into your cluster under a version that you trust. It works only with `oci://` URLs.

## Find the digest

`helm push` prints the digest when you publish a chart. For a chart that is already published, `helm pull` prints it too:

```sh
helm pull oci://ghcr.io/krateo-platformops/charts/golden-path --version 1.2.0
```

```
Pulled: ghcr.io/krateo-platformops/charts/golden-path:1.2.0
Digest: sha256:386aec1db6d4e937f4fd090b8bf93240417108bec236dd8df1872c19d2588ef5
```

## Pin the blueprint

Keep `version` and add `digest`:

```sh {11}
kubectl apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: golden-path
  namespace: demo-system
spec:
  chart:
    url: oci://ghcr.io/krateo-platformops/charts
    repo: golden-path
    version: "1.2.0"
    digest: sha256:386aec1db6d4e937f4fd090b8bf93240417108bec236dd8df1872c19d2588ef5
EOF
```

`version` stays the chart's own version, and must match the `version` in the `Chart.yaml` of the chart the digest names. To move to a new release, change both.

## What can go wrong

| Ready reason | What it means |
|---|---|
| `ChartDigestMismatch` | The registry returned content that doesn't hash to the digest. Nothing is installed or changed |
| `ChartVersionMismatch` | The digest names a chart of another version than `spec.chart.version`. The message names both |
| `ChartDigestNotEnforceable` | The controller image that installs the compositions can't fetch by digest, so Krateo stops it rather than let it fetch by tag |

In the first two cases, a blueprint that worked before keeps serving what it already had.

## Pinned blueprints and pools

A pinned blueprint always gets a controller of its own, even if it asks for a [pool](./controller-pools.md). It goes back to the pool when you remove the digest. The reason is `ChartDigestNotEnforceable` above: Krateo must be able to stop the controller of a pinned blueprint, and stopping a pool would stop every other blueprint in it.

You can add, change or remove the digest at any time.

## Next steps

- [Tune the controller](./tune-the-controller.md)
