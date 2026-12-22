---
title: Quickstart
description: 'Install Krateo on a local cluster, publish a small web app as a service, order it from the portal, change it and clean up. No cloud account needed.'
sidebar_position: 3
type: tutorial
---

In about 15 minutes you install Krateo on your own machine and use it the way a company does. As the platform team, you publish a small web app as a service. As a developer, you order it from the portal. Then you change it, break it on purpose, and watch Krateo repair it.

You don't need a cloud account or any token. Most of the time is waiting for the installation. A slow connection makes it longer, because it downloads about 3.5 GB.

## Before you begin

Give Docker at least **4 CPUs, 12 GB of memory and 25 GB of free disk space**. In Docker Desktop, set this under **Settings > Resources**.

Install these tools:

| Tool | Tested version |
|---|---|
| [Docker](https://docs.docker.com/get-started/get-docker/), or a compatible runtime | any recent version |
| [kind](https://kind.sigs.k8s.io/docs/user/quick-start/#installation) | 0.33 |
| [kubectl](https://kubernetes.io/docs/tasks/tools/) | 1.36 |
| [Helm](https://helm.sh/docs/intro/install/) | 4.3 |

## Create the cluster

Krateo needs Kubernetes 1.36 or later. Save this as `kind.yaml`:

```yaml title="kind.yaml"
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
kubeadmConfigPatches:
  - |
    kind: ClusterConfiguration
    apiServer:
      extraArgs:
        service-node-port-range: "31000-31100"
nodes:
  - role: control-plane
    extraPortMappings:
      - { containerPort: 31000, hostPort: 31000 } # portal
      - { containerPort: 31001, hostPort: 31001 } # sign-in
      - { containerPort: 31002, hostPort: 31002 } # portal data
      - { containerPort: 31003, hostPort: 31003 } # live events
  - role: worker
  - role: worker
  - role: worker
```

Keep the three workers, also on a small machine. Krateo's components reserve more CPU than they use, and kind counts the CPUs of your machine once for every worker.

Create the cluster:

```bash
kind create cluster --name krateo --image kindest/node:v1.36.1 --config kind.yaml
```

## Install Krateo

A local cluster has no load balancer, so the portal is reached through fixed ports on your machine. Save this as `values.yaml`:

```yaml title="values.yaml"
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
```

Install the installer chart. It installs the rest of Krateo:

<InstallerCommand values="values.yaml" />

Wait until the whole platform is ready:

```bash
kubectl wait installers.composition.krateo.io/installer \
  --namespace krateo-system --for=condition=Ready --timeout=30m
```

This takes 7 to 10 minutes. The installer adds one component after the other, each when the ones it depends on are ready. To follow it, run `kubectl get pods --namespace krateo-system --watch` in a second terminal.

## Sign in to the portal

Get the password of the `admin` user:

```bash
kubectl get secret admin-password --namespace krateo-system \
  -o jsonpath='{.data.password}' | base64 -d; echo
```

Open [http://localhost:31000](http://localhost:31000) and sign in as `admin`.

## Publish a service

A service in Krateo starts as a **blueprint**: a Helm chart that describes what gets created and which settings people can choose. You publish it with one resource, a `CompositionDefinition`. This one publishes a [small web app](https://github.com/krateo-blueprints/web-app-blueprint):

```yaml title="web-app.yaml"
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: web-app
  namespace: demo-system
spec:
  chart:
    url: oci://ghcr.io/krateo-blueprints/charts/web-app
    version: 0.1.0
```

Save it as `web-app.yaml` and apply it:

```bash
kubectl apply --filename web-app.yaml
kubectl wait compositiondefinition/web-app \
  --namespace demo-system --for=condition=Ready --timeout=5m
```

Krateo has now read the chart and added a new kind, `WebApp`, to your cluster, with a controller that looks after it. The order form in the portal comes from the same chart.

## Order it from the portal

1. In the portal, open **Blueprints** and select **Added by your team**. Your `web-app` is there.

   ![The Blueprints page, filtered to the web-app blueprint](./img/quickstart-blueprints.png)

2. Select **Create**.
3. In **Name**, enter `my-site`. Open **4 optional settings**, and in **Title** enter `Hello from Krateo`. Leave the rest as it is.

   ![The order form with the name my-site](./img/quickstart-form.png)

4. Select **Review**, then **Create composition**. The portal shows the exact resource it's about to create. Select **Confirm create**.

The portal opens the page of `my-site`. In about a minute it says **Ready**, and that all 3 resources are healthy. If the status next to the name still says **Unknown**, reload the page.

![The my-site page, ready with 3 healthy resources](./img/quickstart-ready.png)

<details>
<summary>Order it with kubectl instead</summary>

The portal and `kubectl` create the same resource, so you can use either one:

```yaml title="my-site.yaml"
apiVersion: composition.krateo.io/v0-1-0
kind: WebApp
metadata:
  name: my-site
  namespace: demo-system
spec:
  title: Hello from Krateo
```

Save it as `my-site.yaml` and run `kubectl apply --filename my-site.yaml`.

</details>

## Check the result

Connect to the web app:

```bash
kubectl port-forward --namespace demo-system \
  $(kubectl get service --namespace demo-system -l krateo.io/composition-name=my-site -o name) 8080:80
```

Open [http://localhost:8080](http://localhost:8080). Its heading is `Hello from Krateo`. Press **Ctrl+C** to disconnect.

## Change it, then break it

Change what you ordered. Krateo updates the running app to match:

```bash
kubectl patch webapp my-site --namespace demo-system --type merge \
  --patch '{"spec": {"title": "Changed", "replicas": 2}}'
```

Now delete the app's deployment by hand, as if by accident:

```bash
kubectl delete deployment --namespace demo-system -l krateo.io/composition-name=my-site
kubectl get deployment --namespace demo-system --watch
```

After about a minute the deployment is back, with two replicas. Krateo compares what runs with what you ordered, and puts back what's missing. Press **Ctrl+C** to stop watching.

## Clean up

Delete the order. Krateo removes everything it created for it:

```bash
kubectl delete webapp my-site --namespace demo-system
```

When you no longer need the cluster, delete it with everything in it:

```bash
kind delete cluster --name krateo
```

## If something doesn't work

| What you see | What to do |
|---|---|
| `kind create cluster` says that a port is already in use | Stop the program that uses a port from 31000 to 31003, then run `kind delete cluster --name krateo` and create it again. |
| `kubectl wait` ends with a timeout | Run it again: a slow download is the most common reason. |
| Pods stay `Pending` | Run `kubectl describe pod` on one of them. If it says `Insufficient cpu` or `Insufficient memory`, give Docker more of it, or check that `kind.yaml` has three workers. |
| The sign-in page opens, but signing in fails | Your browser can't find `krateo.localhost`. Add the line `127.0.0.1 krateo.localhost` to `/etc/hosts`. |

## Next steps

- [How Krateo works](./how-krateo-works.md): what happened behind these steps.
- [Your first golden path](../02-self-service/your-first-golden-path.md): publish a service of your own.
- [Component catalog](/components): what you just installed.
- [Install for production](./install-for-production.md): what changes on a real cluster.
