---
title: Run compositions on another cluster
description: Connect a second cluster, offer a blueprint on it, and create a composition there without leaving Krateo.
sidebar_position: 6
type: how-to
---

Krateo runs in one cluster, the **hub**. It can also manage compositions in other clusters, the **spokes**. You keep working on the hub: you create a composition there, and its resources appear on the spoke. [Hub and spoke clusters](./hub-and-spoke-clusters.md) explains what runs where.

You need:

- Krateo on the hub, and administrator rights on both clusters.
- Kubernetes 1.36 or later on both.
- A connection from the hub to the API server of the spoke. The spoke doesn't need to reach the hub.
- A chart registry that the spoke can reach, because the spoke downloads the blueprint itself.

The commands use the kubectl contexts `hub` and `spoke`. Replace them with yours.

## 1. Create an account for Krateo on the spoke

```sh
kubectl --context spoke create serviceaccount krateo-hub -n kube-system
kubectl --context spoke apply -f https://raw.githubusercontent.com/krateo-platformops/core-provider/2.13.192/docs/how-to/remote-target-rbac.yaml
kubectl --context spoke create clusterrolebinding krateo-hub \
  --clusterrole=core-provider-remote-target --serviceaccount=kube-system:krateo-hub
kubectl --context spoke apply -f - <<'EOF'
apiVersion: v1
kind: Secret
metadata:
  name: krateo-hub-token
  namespace: kube-system
  annotations:
    kubernetes.io/service-account.name: krateo-hub
type: kubernetes.io/service-account-token
EOF
kubectl --context spoke wait secret/krateo-hub-token -n kube-system \
  --for=jsonpath='{.data.token}' --timeout=1m
```

The last command waits until the cluster has written the token.

:::warning
Treat this token like an administrator's password. The account may create roles with any rights, because Krateo gives each blueprint's controller exactly the rights that its chart needs.
:::

## 2. Give the hub the address and the token

The Secret needs the keys `server`, `token` and `ca.crt`. `server` must be an address that the hub can reach.

```sh
SERVER=$(kubectl --context spoke config view --minify -o jsonpath='{.clusters[0].cluster.server}')
kubectl --context spoke get secret krateo-hub-token -n kube-system -o jsonpath='{.data.ca\.crt}' | base64 -d > spoke-ca.crt
kubectl --context hub create namespace spoke-apps
kubectl --context hub create secret generic spoke-access -n spoke-apps \
  --from-literal=server="$SERVER" \
  --from-literal=token="$(kubectl --context spoke get secret krateo-hub-token -n kube-system -o jsonpath='{.data.token}' | base64 -d)" \
  --from-file=ca.crt=spoke-ca.crt
```

A complete kubeconfig under the key `kubeconfig` works too, if its token or certificate is in the file itself. Krateo refuses a kubeconfig that starts a program to sign in, as many cloud tools write it.

## 3. Register the spoke

```sh
kubectl --context hub apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: KubernetesTarget
metadata:
  name: spoke
  namespace: spoke-apps
spec:
  kubeconfigRef:
    name: spoke-access
    namespace: spoke-apps
    key: kubeconfig
EOF
kubectl --context hub wait kubernetestarget/spoke -n spoke-apps --for=condition=Ready --timeout=2m
kubectl --context hub get kubernetestarget spoke -n spoke-apps
```

```
NAME    CONNECTION   USED-BY   VERSION   AGE
spoke   Healthy      0         v1.36.1   5s
```

If it says `Down`, this shows why:

```sh
kubectl --context hub get kubernetestarget spoke -n spoke-apps \
  -o jsonpath='{.status.conditions[?(@.type=="Ready")].message}'
```

## 4. Offer a blueprint on the spoke

`deploy.targetRef` names the spoke. It must be registered in the same namespace as the definition.

```sh
kubectl --context hub apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: golden-path
  namespace: spoke-apps
spec:
  chart:
    url: oci://ghcr.io/krateo-platformops/charts/golden-path
    version: "1.2.0"
  deploy:
    targetRef:
      name: spoke
EOF
kubectl --context hub wait compositiondefinition/golden-path -n spoke-apps --for=condition=Ready --timeout=10m
```

This takes one to three minutes. Krateo installs the blueprint's controller on the spoke, and the kind `GoldenPath` appears in both clusters.

## 5. Create a composition

Create it on the hub, like any other:

```sh
kubectl --context hub apply -f - <<'EOF'
apiVersion: composition.krateo.io/v1-2-0
kind: GoldenPath
metadata:
  name: my-game
  namespace: spoke-apps
spec:
  company:
    name: Acme
EOF
kubectl --context hub wait goldenpath/my-game -n spoke-apps --for=condition=Ready --timeout=10m
```

The game runs on the spoke, and there's nothing of it on the hub:

```sh
kubectl --context spoke get pods -n spoke-apps
kubectl --context hub get pods -n spoke-apps
```

Always change the composition on the hub. If somebody changes it on the spoke, Krateo sets it back within a minute.

## Renew the token

Replace the token in the Secret `spoke-access`. Krateo notices it by itself, without a restart. If you use the External Secrets Operator, it can fill this Secret from your secret store. The [guide in the core-provider repository](https://github.com/krateo-platformops/core-provider/blob/main/docs/how-to/remote-target-credentials.md) has examples.

## Disconnect the spoke

Delete in this order, so that Krateo can still reach the spoke while it cleans up.

:::danger[This deletes what people ordered]
Deleting the CompositionDefinition also deletes the compositions made from it, with their data. List them first, and back up what you need: `kubectl --context hub get goldenpaths -A`
:::

```sh
kubectl --context hub delete goldenpath my-game -n spoke-apps
until [ -z "$(kubectl --context spoke get goldenpath -n spoke-apps -o name)" ]; do sleep 5; done
kubectl --context hub delete compositiondefinition golden-path -n spoke-apps
kubectl --context hub delete kubernetestarget spoke -n spoke-apps
```

The second command waits until the game is gone from the spoke too. On the spoke, the namespaces `spoke-apps` and `krateo-system` and the policy `krateo-composition-version` stay behind. Delete them if nothing else uses them, and then the account:

```sh
kubectl --context spoke delete clusterrolebinding krateo-hub
kubectl --context spoke delete clusterrole core-provider-remote-target
kubectl --context spoke delete serviceaccount krateo-hub -n kube-system
```

### If the spoke no longer exists

Krateo then can't clean up there. It keeps the definition and says so, instead of giving up silently. Tell it that nothing has to be cleaned up any more, and delete everything on the hub:

```sh
kubectl --context hub annotate compositiondefinition golden-path -n spoke-apps \
  krateo.io/deletion-policy=orphan
kubectl --context hub delete goldenpath my-game -n spoke-apps
kubectl --context hub delete compositiondefinition golden-path -n spoke-apps
kubectl --context hub delete kubernetestarget spoke -n spoke-apps
```

Delete every composition of this blueprint, not only this one: with this setting, Krateo removes nothing by itself, neither on the hub nor on the spoke.

Use this only if the cluster is really gone. Otherwise the application goes on running there, and nobody manages it any more.
