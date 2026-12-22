---
title: Quickstart
description: Create a kind cluster, install Krateo, publish a Helm chart as a service, order it from the portal or with kubectl, then change it and break it.
sidebar_position: 3
type: tutorial
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

In about 15 minutes you create a Kubernetes cluster on your own machine and install Krateo on it. Then you use Krateo the way a company does. As the platform team, you publish a Helm chart as a service. As a developer, you order one.

The service is [fireworks-app](https://github.com/krateo-platformops/fireworks-app): a web page with the Krateo logo and fireworks in a color you choose.

## Before you begin

You need:

- [Docker](https://docs.docker.com/get-docker/), with about 4 CPUs and 12 GB of memory free for it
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
  github-provider-kog:
    kinds: [Repository, PullRequest]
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

## Open the portal

Your browser calls four Krateo services: the portal itself, sign-in, content and events. Forward them to the ports in `krateo-values.yaml`. The port-forwards run in the background, so you keep using the same terminal:

```sh
kubectl -n krateo-system port-forward svc/frontend 31000:8080 > /dev/null &
kubectl -n krateo-system port-forward svc/authn 31001:8082 > /dev/null &
kubectl -n krateo-system port-forward svc/snowplow 31002:8081 > /dev/null &
kubectl -n krateo-system port-forward svc/krateo-sse-proxy 31003:8080 > /dev/null &
```

Open [http://localhost:31000](http://localhost:31000) and sign in as `admin`, with the password this command prints:

```sh
kubectl -n krateo-system get secret admin-password -o jsonpath='{.data.password}' | base64 -d
```

## Publish the fireworks app

This is the platform team's job. A service in Krateo starts as a **blueprint**: a Helm chart that describes what gets created and which settings people can choose. You publish it with a CompositionDefinition. Krateo reads the values the chart accepts and creates a Kubernetes kind for it, here `FireworksApp`. Each FireworksApp that someone orders installs the chart, with its `spec` as the values. The order form in the portal comes from the same values.

You can do the steps in the portal or with `kubectl`.

<Tabs groupId="quickstart-way">
<TabItem value="portal" label="Portal" default>

fireworks-app isn't listed in the Marketplace, so open its install page directly:

1. Open [http://localhost:31000/marketplace/fireworks-app/install](http://localhost:31000/marketplace/fireworks-app/install).
2. Leave **Name** as `fireworks-app`. In **Namespace**, select `demo-system`.
3. Open the **Chart source** section. In **Chart URL**, enter `oci://ghcr.io/krateo-platformops/charts`, and in **Chart version**, enter `1.1.0`. Leave **Chart name** as `fireworks-app`: Krateo adds it to the URL.
4. Select **Install blueprint**. The portal shows the exact resource it's about to create. Select **Confirm create**.

The portal opens the page of the fireworks-app blueprint. After a few seconds it says **Ready**. If it still says **Creating**, reload the page.

</TabItem>
<TabItem value="kubectl" label="kubectl">

Register the chart:

```sh
kubectl apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: fireworks-app
  namespace: demo-system
spec:
  chart:
    url: oci://ghcr.io/krateo-platformops/charts/fireworks-app
    version: "1.1.0"
EOF
```

Wait until it is ready:

```sh
kubectl wait compositiondefinition/fireworks-app -n demo-system --for=condition=Ready --timeout=10m
```

Krateo now serves the new kind. See the values it accepts:

```sh
kubectl explain fireworksapps.spec --api-version=composition.krateo.io/v1-1-0
```

</TabItem>
</Tabs>

## Order fireworks

Now you are the developer. `color` takes any CSS color, such as `gold` or `#00c2ff`, or `rainbow` for a different color in every burst.

<Tabs groupId="quickstart-way">
<TabItem value="portal" label="Portal" default>

1. In the portal, open **Blueprints** and select **Added by your team**. Your fireworks-app is there.

   ![The Blueprints page, filtered to the blueprints added by your team, with the fireworks-app card](./img/quickstart-blueprints.png)

2. On its card, select **Create**.
3. In **Name**, enter `my-fireworks`. Leave **Composition namespace** as `demo-system`. In **Color**, enter `#00c2ff`.

   ![The order form, with the name my-fireworks and the color #00c2ff](./img/quickstart-form.png)

4. Select **Review**, then **Create composition**. The portal shows the exact resource it's about to create. Select **Confirm create**.

The portal opens the page of `my-fireworks`. Within a minute it says **Ready**, and that all 3 resources are healthy. If it still says it's getting ready, reload the page.

![The my-fireworks page, ready, with all 3 resources healthy](./img/quickstart-ready.png)

</TabItem>
<TabItem value="kubectl" label="kubectl">

Create a FireworksApp:

```sh
kubectl apply -f - <<'EOF'
apiVersion: composition.krateo.io/v1-1-0
kind: FireworksApp
metadata:
  name: my-fireworks
  namespace: demo-system
spec:
  color: "#00c2ff"
EOF
```

Wait until Krateo has installed it:

```sh
kubectl wait fireworksapp/my-fireworks -n demo-system --for=condition=Ready --timeout=5m
```

</TabItem>
</Tabs>

## Open the app

The app runs inside the cluster. Forward it to port 8080 on your machine, in the background too:

```sh
kubectl -n demo-system port-forward svc/my-fireworks 8080:80 > /dev/null &
```

Open [http://localhost:8080](http://localhost:8080). You see the Krateo logo, with blue fireworks behind it.

## Change the color

Change what you ordered, and Krateo updates the app to match.

<Tabs groupId="quickstart-way">
<TabItem value="portal" label="Portal" default>

1. On the page of `my-fireworks`, select **Edit values**.
2. In **Color**, enter `gold`.
3. Select **Save changes**, then **Confirm update**.

</TabItem>
<TabItem value="kubectl" label="kubectl">

```sh
kubectl patch fireworksapp my-fireworks -n demo-system --type merge -p '{"spec":{"color":"gold"}}'
```

</TabItem>
</Tabs>

Krateo restarts the app with the new color, and the restart breaks the port-forward. Stop it and start a new one:

```sh
pkill -f "port-forward svc/my-fireworks"
kubectl -n demo-system port-forward svc/my-fireworks 8080:80 > /dev/null &
```

Reload the page. The fireworks are gold.

## Break it

Delete the app's deployment by hand, as if by accident, and watch the deployments in the namespace:

```sh
kubectl -n demo-system delete deployment my-fireworks
kubectl -n demo-system get deployments --watch
```

Within about a minute, `my-fireworks` is back. Krateo compares what runs with what you ordered, and puts back what's missing. Press **Ctrl+C** to stop watching.

Deleting the deployment broke the port-forward too. Start it again, as after the color change, to see the fireworks:

```sh
pkill -f "port-forward svc/my-fireworks"
kubectl -n demo-system port-forward svc/my-fireworks 8080:80 > /dev/null &
```

## Clean up

Delete your order. Krateo removes everything it created for it:

```sh
kubectl -n demo-system delete fireworksapp my-fireworks
```

Stop the port-forwards:

```sh
pkill -f "kubectl -n krateo-system port-forward"
pkill -f "kubectl -n demo-system port-forward"
```

When you no longer need the cluster, delete it, with everything in it:

```sh
kind delete cluster --name krateo
```

## Next steps

- [How Krateo works](./how-krateo-works.md): what happened behind these steps
- [Write your first golden path](../02-self-service/your-first-golden-path.md) to publish your own service
- [Install for production](./install-for-production.md)
