---
title: Quickstart
description: Create a kind cluster, install Krateo, turn a Helm chart into a new kind of service, and order it with a color you choose.
sidebar_position: 3
type: tutorial
---

In about 15 minutes you create a Kubernetes cluster on your own machine and install Krateo on it. Then you register a Helm chart with Krateo, which turns it into a new kind of service, and you order one.

The service is [fireworks-app](https://github.com/krateo-platformops/fireworks-app): a web page with the Krateo logo and fireworks in a color you choose.

## Before you begin

You need:

- [Docker](https://docs.docker.com/get-docker/), with about 4 CPUs and 8 GB of memory free for it
- [kind](https://kind.sigs.k8s.io/docs/user/quick-start/#installation), to run Kubernetes in Docker
- [kubectl](https://kubernetes.io/docs/tasks/tools/)
- [Helm](https://helm.sh/docs/intro/install/) 3.8 or later
- ports 8080 and 31000 to 31003 free on your machine

## Create the cluster

Krateo needs Kubernetes 1.36 or later. Create a kind cluster that runs it:

```sh
kind create cluster --name krateo --image kindest/node:v1.36.1
```

## Install Krateo

Write the values for the installer chart. They tell the portal to reach its services at `krateo.localhost` on ports 31001 to 31003, where you forward them in a later step. Browsers resolve any `*.localhost` name to your own machine, so you don't need to edit `/etc/hosts`.

```sh
cat > krateo-values.yaml <<'EOF'
bootstrap:
  coreProvider:
    enabled: true
exposure:
  type: NodePort
componentValues:
  frontend:
    config:
      AUTHN_API_BASE_URL: http://krateo.localhost:31001
      SNOWPLOW_API_BASE_URL: http://krateo.localhost:31002
      EVENTS_API_BASE_URL: http://krateo.localhost:31003
      EVENTS_PUSH_API_BASE_URL: http://krateo.localhost:31003
EOF
```

Install the installer chart. It installs the rest of Krateo:

<InstallerCommand values="krateo-values.yaml" />

## Wait for Krateo to be ready

The installer installs Krateo's components one after another. Wait until it and every component report `Ready`. This takes about 10 minutes:

```sh
kubectl wait installers --all -n krateo-system --for=condition=Ready --timeout=15m
kubectl wait compositiondefinitions --all -n krateo-system --for=condition=Ready --timeout=20m
```

Both commands print `condition met` for each resource. If one times out, `kubectl get pods -n krateo-system` shows what is still starting.

## Register the fireworks app

A CompositionDefinition tells Krateo about a Helm chart. Krateo reads the values the chart accepts and creates a Kubernetes kind for it, here `FireworksApp`. Each FireworksApp you create installs the chart, with its `spec` as the values.

Create a namespace for the app and register the chart:

```sh
kubectl create namespace fireworks

kubectl apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: fireworks-app
  namespace: fireworks
spec:
  chart:
    url: oci://ghcr.io/krateo-platformops/charts/fireworks-app
    version: "1.0.0"
EOF
```

Wait until it is ready:

```sh
kubectl wait compositiondefinition/fireworks-app -n fireworks --for=condition=Ready --timeout=10m
```

Krateo now serves the new kind. See the values it accepts:

```sh
kubectl explain fireworksapps.spec --api-version=composition.krateo.io/v1-0-0
```

## Order fireworks

Create a FireworksApp. `color` takes any CSS color, such as `gold` or `#00c2ff`, or `rainbow` for a different color in every burst:

```sh
kubectl apply -f - <<'EOF'
apiVersion: composition.krateo.io/v1-0-0
kind: FireworksApp
metadata:
  name: my-fireworks
  namespace: fireworks
spec:
  color: "#00c2ff"
EOF
```

Wait until Krateo has installed it:

```sh
kubectl wait fireworksapp/my-fireworks -n fireworks --for=condition=Ready --timeout=5m
```

## Open the app

The app runs inside the cluster. In a second terminal, forward it to port 8080 on your machine, and leave the command running:

```sh
kubectl -n fireworks port-forward svc/my-fireworks 8080:80
```

Open [http://localhost:8080](http://localhost:8080). You see the Krateo logo, with blue fireworks behind it.

Back in the first terminal, change the color, and Krateo updates the app:

```sh
kubectl patch fireworksapp my-fireworks -n fireworks --type merge -p '{"spec":{"color":"gold"}}'
```

Krateo restarts the app with the new color, and the restart ends the port-forward. After a few seconds, run the port-forward again in the second terminal, then reload the page. The fireworks are gold.

## Sign in to the portal

Your browser calls four Krateo services: the portal itself, sign-in, content and events. In a third terminal, forward them to the ports in `krateo-values.yaml`:

```sh
kubectl -n krateo-system port-forward svc/frontend 31000:8080 &
kubectl -n krateo-system port-forward svc/authn 31001:8082 &
kubectl -n krateo-system port-forward svc/snowplow 31002:8081 &
kubectl -n krateo-system port-forward svc/krateo-sse-proxy 31003:8080 &
```

The `&` runs each one in the background. Leave the terminal open: closing it stops them.

Open [http://localhost:31000](http://localhost:31000) and sign in as `admin`, with the password this command prints:

```sh
kubectl -n krateo-system get secret admin-password -o jsonpath='{.data.password}' | base64 -d
```

## Clean up

Delete the cluster, and everything in it:

```sh
kind delete cluster --name krateo
```

## Next steps

- [Write your first golden path](../02-self-service/your-first-golden-path.md) to publish your own service
- [Install for production](./install-for-production.md)
