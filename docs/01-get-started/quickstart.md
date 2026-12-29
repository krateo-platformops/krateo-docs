---
title: Quickstart
description: Create a kind cluster, install Krateo, publish a Helm chart as a service, order it from the portal or with kubectl, then change it and break it.
sidebar_position: 3
type: tutorial
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

In about 15 minutes you create a Kubernetes cluster on your own machine and install Krateo on it. Then you use Krateo the way a company does. As the platform team, you publish a Helm chart as a service. As a developer, you order one.

The service is [The Golden Path](https://github.com/krateo-platformops/golden-path): a small game, with a story from real life, that runs in the browser. What you enter in the order, such as your company's name, appears in the game.

## Before you begin

You need:

- [Docker](https://docs.docker.com/get-docker/), with about 4 CPUs and 16 GB of memory free for it
- [kind](https://kind.sigs.k8s.io/docs/user/quick-start/#installation), to run Kubernetes in Docker
- [kubectl](https://kubernetes.io/docs/tasks/tools/)
- [Helm](https://helm.sh/docs/intro/install/) 3.8 or later
- ports 8080 and 31000 to 31003 free on your machine

## Create the cluster

Krateo needs Kubernetes 1.36 or later. Create a kind cluster that runs it, with three workers:

```sh
cat > kind.yaml <<'EOF'
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
  - role: control-plane
  - role: worker
  - role: worker
  - role: worker
EOF
kind create cluster --name krateo --image kindest/node:v1.36.1 --config kind.yaml
```

Keep the three workers, also on a small machine. Krateo's components reserve more CPU than they use, and kind counts your machine's CPUs once for each node. With a single node, some components may never start.

kind counts your machine's memory once for each node too, so Kubernetes can't tell when the machine runs out of it. That's why Docker needs the full 16 GB.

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

{/* The Installer can report Ready before its later components exist (seen with 0.3.1015 in 3 of 5 installs), and `kubectl wait --all`
only waits for the objects that exist when it starts. The withheld check after the commands covers that case. A single condition that means
"everything is installed" belongs in the installer; the page can then wait for it with one command. */}

```sh
kubectl wait installers --all -n krateo-system --for=condition=Ready --timeout=15m
kubectl wait compositions --all -n krateo-system --for=condition=Ready --timeout=15m
```

Both commands print `condition met` for each resource. The installer can still be adding components when they finish. Check that none is left to come:

```sh
kubectl get configmap krateo-withheld-report -n krateo-system -o jsonpath='{.data.summary}'
```

When none is left, the output includes `withheld=0`. Otherwise, wait a few minutes and run the two `kubectl wait` commands again. `kubectl get pods -n krateo-system` shows what is still starting.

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

## Publish the game

This is the platform team's job. A service in Krateo starts as a **blueprint**: a Helm chart that describes what gets created and which settings people can choose. You publish it with a CompositionDefinition. Krateo reads the values the chart accepts and creates a Kubernetes kind for it, here `GoldenPath`. Each GoldenPath that someone orders installs the chart, with its `spec` as the values. The order form in the portal comes from the same values.

You can do the steps in the portal or with `kubectl`.

<Tabs groupId="quickstart-way">
<TabItem value="portal" label="Portal" default>

The game isn't listed in the Marketplace, so open its install page directly:

1. Open [http://localhost:31000/marketplace/golden-path/install](http://localhost:31000/marketplace/golden-path/install). The page notes that golden-path isn't in the Marketplace catalog. You can go on.
2. Leave **Name** as `golden-path`. In **Namespace**, select `demo-system`.
3. Open the **Chart source** section. In **Chart URL**, enter `oci://ghcr.io/krateo-platformops/charts`, and in **Chart version**, enter `1.2.0`. Leave **Chart name** as `golden-path`: Krateo adds it to the URL.
4. Select **Install blueprint**. The portal shows the exact resource it's about to create. Select **Confirm create**.

The portal opens the page of the golden-path blueprint. Within a minute the blueprint is **Ready**. If the page still says that it's getting ready, reload it.

</TabItem>
<TabItem value="kubectl" label="kubectl">

Register the chart:

```sh
kubectl apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: golden-path
  namespace: demo-system
spec:
  chart:
    url: oci://ghcr.io/krateo-platformops/charts/golden-path
    version: "1.2.0"
EOF
```

Wait until it is ready:

```sh
kubectl wait compositiondefinition/golden-path -n demo-system --for=condition=Ready --timeout=10m
```

Krateo now serves the new kind. See the values it accepts:

```sh
kubectl explain goldenpaths.spec --api-version=composition.krateo.io/v1-2-0
```

</TabItem>
</Tabs>

## Order a game

Now you are the developer. Every setting has a default, so you change only what you like.

<Tabs groupId="quickstart-way">
<TabItem value="portal" label="Portal" default>

1. In the portal, open **Blueprints** and select **Added by your team**. Your golden-path is there.

   ![The Blueprints page, filtered to the blueprints added by your team, with the golden-path card](./img/quickstart-blueprints.png)

2. On its card, select **Create**.
3. In **Name**, enter `my-game`. In **Composition namespace**, select `demo-system`.
4. Under **Company**, enter your company's name. Under **Office**, choose a pet.

   ![The order form, with the name my-game, a company name and an office pet](./img/quickstart-form.png)

5. Select **Review**, then **Create composition**. The portal shows the exact resource it's about to create. Select **Confirm create**.

The portal opens the page of `my-game`. Within a minute it says **Ready**, and that all 4 resources are healthy. If the page still says that it's getting ready, reload it.

![The my-game page, ready, with all 4 resources healthy](./img/quickstart-ready.png)

</TabItem>
<TabItem value="kubectl" label="kubectl">

Create a GoldenPath:

```sh
kubectl apply -f - <<'EOF'
apiVersion: composition.krateo.io/v1-2-0
kind: GoldenPath
metadata:
  name: my-game
  namespace: demo-system
spec:
  company:
    name: Acme
  office:
    pet: dog
EOF
```

Wait until Krateo has installed it:

```sh
kubectl wait goldenpath/my-game -n demo-system --for=condition=Ready --timeout=5m
```

</TabItem>
</Tabs>

## Play it

The game runs inside the cluster. Look up its Service, and forward it to port 8080 on your machine, in the background too:

```sh
GAME=$(kubectl -n demo-system get svc -l krateo.io/composition-name=my-game -o name)
kubectl -n demo-system port-forward $GAME 8080:80 > /dev/null &
```

Open [http://localhost:8080](http://localhost:8080). The first screen shows what you ordered. Then the story begins: Dana, a developer, has built an application with a front end, an API and a database. You are the platform engineer who gets it into production before the change freeze, with one approval on each floor.

![The first floor in the game, with the company name Acme on the wall, and the days left and the approvals at the top](./img/quickstart-game.png)

A full game takes about 10 minutes. The browser saves your progress, so you can go on here and play later.

## Change the office

Change what you ordered, and Krateo updates the game to match.

<Tabs groupId="quickstart-way">
<TabItem value="portal" label="Portal" default>

1. On the page of `my-game`, select **Edit values**.
2. Under **Office**, set **Time of day** to `day` and **Office pet** to `robot`.
3. Select **Save changes**, then **Confirm update**.

</TabItem>
<TabItem value="kubectl" label="kubectl">

```sh
kubectl patch goldenpath my-game -n demo-system --type merge -p '{"spec":{"office":{"time":"day","pet":"robot"}}}'
```

</TabItem>
</Tabs>

Krateo restarts the game with the new settings, and the restart breaks the port-forward. Stop it and start a new one:

```sh
pkill -f "port-forward $GAME"
kubectl -n demo-system port-forward $GAME 8080:80 > /dev/null &
```

Reload the page. It's daytime in the office, and when you walk, a robot follows you.

## Break it

Delete the game's deployment by hand, as if by accident, and watch the deployments in the namespace:

```sh
kubectl -n demo-system delete deployment -l krateo.io/composition-name=my-game
kubectl -n demo-system get deployments --watch
```

Within about a minute, the deployment is back. Krateo compares what runs with what you ordered, and puts back what's missing. Press **Ctrl+C** to stop watching.

Deleting the deployment broke the port-forward too. Start it again, as after the last change, to play on:

```sh
pkill -f "port-forward $GAME"
kubectl -n demo-system port-forward $GAME 8080:80 > /dev/null &
```

## Clean up

Delete your order. Krateo removes everything it created for it:

```sh
kubectl -n demo-system delete goldenpath my-game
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
- [Write a chart for Krateo](../02-self-service/01-blueprints/write-a-chart-for-krateo.md) to publish your own service
- [Install for production](./install-for-production.md)
