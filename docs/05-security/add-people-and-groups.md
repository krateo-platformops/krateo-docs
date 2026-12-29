---
title: Add people and groups
description: Create a second account, open the portal for its group, and let the group order one service.
sidebar_position: 1.5
type: how-to
---

A new installation has one account, `admin`, and only the group `admins` can use the portal. Somebody in another group can sign in, but the portal only says **This portal isn't open to your account yet** until you open it for that group. This guide adds a person, opens the portal for their group, and lets the group order one service.

You need the cluster from the [quickstart](../01-get-started/quickstart.md) with the `golden-path` blueprint published, or your own installation with a blueprint in place of it. Run the commands as somebody with full rights on the cluster.

## 1. Create an account

An account is a `User` with its password in a Secret. Both belong in the namespace `krateo-system`. What the person may do depends only on their `groups`:

```sh
kubectl create secret generic robin-password -n krateo-system \
  --type=kubernetes.io/basic-auth --from-literal=password="$(openssl rand -base64 18)"

kubectl apply -f - <<'EOF'
apiVersion: basic.authn.krateo.io/v1alpha1
kind: User
metadata:
  name: robin
  namespace: krateo-system
spec:
  displayName: Robin
  avatarURL: ""
  groups:
    - devs
  passwordRef:
    namespace: krateo-system
    name: robin-password
    key: password
EOF
```

Print the password to hand it over:

```sh
kubectl get secret robin-password -n krateo-system -o jsonpath='{.data.password}' | base64 -d
```

Accounts like this suit a trial or a small team. If your organization has an identity provider, let people sign in with it instead. The groups then come from there, and the next steps stay the same.

## 2. Open the portal for the group

Two settings decide what a group sees:

- `portal.readerGroups` opens the portal itself: its frame, header and menu. It's empty by default.
- Every page has a list of its own. Dashboard, compositions, blueprints, audit, resources and search are already open to `admins` and `devs`, the others only to `admins`.

For the group `devs` the first setting is enough. Add it to `krateo-values.yaml`, the values file of your installation, under `componentValues`:

```yaml
componentValues:
  portal:
    readerGroups: [admins, devs]
```

Apply it:

```sh
VERSION=$(helm list -n krateo-system -f '^installer$' -o json | sed -E 's/.*"chart":"installer-([^"]+)".*/\1/')
helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
  --version $VERSION --namespace krateo-system --timeout 30m \
  -f krateo-values.yaml
```

Wait until the portal has taken it over:

```sh
until kubectl get rolebinding devs-read-portal-shell -n krateo-system 2>/dev/null; do sleep 5; done
```

Now sign in as `robin`, in a private window so that you stay signed in as `admin`. Robin sees the menu with four entries, but no services yet.

### If your group has another name

Name it in `portal.readerGroups` and in the list of every page it should see. A list replaces the default, so keep `admins` in it:

```yaml
componentValues:
  portal:
    readerGroups: [admins, web-team]
  dashboard-page:
    readerGroups: [admins, web-team]
  compositions-page:
    readerGroups: [admins, web-team]
  blueprints-page:
    readerGroups: [admins, web-team]
```

## 3. Let the group order a service

Seeing a page doesn't include the right to do something on it. The portal acts with the rights of the person who is signed in, and these are ordinary Kubernetes roles in a namespace. This lets `devs` order, change and delete the game in `demo-system`, and nothing else:

```sh
kubectl apply -f - <<'EOF'
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: order-golden-path
  namespace: demo-system
rules:
  - apiGroups: [core.krateo.io]
    resources: [compositiondefinitions]
    verbs: [get, list]
  - apiGroups: [composition.krateo.io]
    resources: [goldenpaths]
    verbs: [get, list, create, patch, update, delete]
EOF

kubectl create rolebinding devs-order-golden-path -n demo-system --role=order-golden-path --group=devs
kubectl create rolebinding devs-view -n demo-system --clusterrole=view --group=devs
```

The namespace of a blueprint decides who can see and order it, so the first rule is needed there. Here, blueprint and orders share `demo-system`. If your blueprints have a namespace of their own, put that rule in a second Role there.

The second binding gives the group Kubernetes' built-in `view` role in this namespace. The order form and the page of a composition need it, because they show resources of the namespace. It doesn't include Secrets.

:::warning
Name the kinds a group may order. `composition.krateo.io` also contains the kinds Krateo installs itself with, so don't use `*` there.
:::

## 4. Check it

Ask Kubernetes what the group may do:

```sh
kubectl auth can-i create goldenpaths.composition.krateo.io -n demo-system --as=robin --as-group=devs
kubectl auth can-i create installers.composition.krateo.io -n krateo-system --as=robin --as-group=devs
kubectl auth can-i get secrets -n demo-system --as=robin --as-group=devs
```

The answers are `yes`, `no` and `no`. Then reload the portal as Robin: the game is under **Blueprints**, and Robin can order it. The order appears under **Compositions**.

## Next steps

- [Choose what to install](../08-administration/choose-what-to-install.md) explains the values file.
- [Build a portal page](../02-self-service/03-portal-pages/build-a-portal-page.md) adds a page of your own.
