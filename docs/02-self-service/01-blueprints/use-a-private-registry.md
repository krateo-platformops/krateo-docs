---
title: Use a private registry
description: Publish a chart that sits behind a sign-in, with a username and password Secret or with the cluster's image pull Secret.
sidebar_position: 4
type: how-to
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

A chart in a private OCI registry or Helm repository needs credentials. You keep them in a Kubernetes Secret and point the blueprint at it with `spec.chart.credentials`. Krateo uses them for every fetch of the chart: when it publishes the blueprint, and when its controller installs or upgrades a composition.

Without credentials, the blueprint reports `Ready=False` with the reason `ChartUnreadable`, and a message that says why, for example `basic credential not found`, or the registry's answer, such as 401 or 403.

## Choose a form

`credentials` takes one of two forms. You can't mix them in one blueprint:

- **A username and a password Secret.** Works with any OCI registry or Helm repository that accepts a username and a password or token. Use it when you want a credential for this chart only.
- **An image pull Secret** (`kubernetes.io/dockerconfigjson`), the kind of Secret pods use to pull images. Use it when the chart sits in the same registry as your images and you already have one.

<Tabs groupId="credentials">
<TabItem value="password" label="Username and password" default>

Create a Secret that holds the password or access token:

```sh
kubectl create secret generic my-app-registry -n demo-system --from-literal=token=<your token>
```

Name the user and the Secret in the blueprint. `key` is the key in the Secret that holds the password:

```sh
kubectl apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: my-app
  namespace: demo-system
spec:
  chart:
    url: oci://registry.example.com/charts/my-app
    version: "0.1.0"
    credentials:
      username: robot
      passwordRef:
        name: my-app-registry
        namespace: demo-system
        key: token
EOF
```

</TabItem>
<TabItem value="pull-secret" label="Image pull Secret">

Create the pull Secret, or use one you already have:

```sh
kubectl create secret docker-registry registry-example-com -n demo-system --docker-server=registry.example.com --docker-username=robot --docker-password=<your token>
```

Name it in the blueprint:

```sh
kubectl apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: my-app
  namespace: demo-system
spec:
  chart:
    url: oci://registry.example.com/charts/my-app
    version: "0.1.0"
    credentials:
      pullSecretRef:
        name: registry-example-com
        namespace: demo-system
EOF
```

Krateo picks the entry of the Secret whose registry host is exactly the host in `url`, here `registry.example.com`:

- There is no wildcard or partial match, and `docker.io` isn't treated as an alias of another host.
- An entry scoped to a path, such as `registry.example.com/team-a`, isn't used. To keep different credentials for different repositories on one host, use a username and password instead.
- It works only with `oci://` and `https://` addresses, and not together with `insecureSkipVerifyTLS`.

</TabItem>
</Tabs>

Then wait for the blueprint, as for any other:

```sh
kubectl wait compositiondefinition/my-app -n demo-system --for=condition=Ready --timeout=10m
```

## Where to keep the Secret

Keep the Secret in the blueprint's own namespace. If a blueprint names a Secret of another namespace, Krateo records the warning event `SecretReferenceWouldBeRefused` on it: the platform team can switch on a rule that refuses such blueprints.

While that rule is off, a pull Secret can still be shared between blueprints in several namespaces. In another namespace, it's used only if the Secret allows it, with an annotation that lists the namespaces of the blueprints that may use it:

```sh
kubectl annotate secret registry-example-com -n registries core.krateo.io/chart-credential-allowed-namespaces=demo-system,team-a
```

Once the rule is on, this annotation no longer has any effect.

## Rotate the credentials

You can rotate the credentials at any time, and you should do it regularly: replace the token in the Secret with a new one. Krateo watches the Secret, so the next fetch of the chart uses the new token. The blueprint doesn't change.

## Who may publish blueprints

Publishing a blueprint is a job for the platform team. Give `create` and `update` on `compositiondefinitions` only to users you trust like an administrator.

## Next steps

- [Blueprint versions and upgrades](./blueprint-versions-and-upgrades.md)
- [Pin a chart by digest](./advanced/pin-a-chart-by-digest.md): make sure the registry can't hand you a different chart under the same version
