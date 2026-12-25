---
title: Onboard a tenant
description: Give each person or customer a namespace of their own with a quota, and decide what they can order.
sidebar_position: 3
type: how-to
---

In this guide you switch tenants on. After that, everybody in the group `tenants` gets a namespace of their own at their first sign-in, with a quota and with the rights to order what you allow.

[Tenants and isolation](./tenants-and-isolation.md) explains what separates tenants from each other.

## Before you start

You need:

- a running Krateo, and `kubectl` and `helm` with administrator rights on its cluster;
- `krateo-values.yaml`, the values file of your installation;
- the blueprint `golden-path` in the namespace `demo-system`, from the [quickstart](../01-get-started/quickstart.md). It's the service that tenants order here.

## 1. Switch tenants on

Add this to `krateo-values.yaml`:

```yaml
features:
  tenantOnboarding: true
valuesOwnedFeatures: [tenantOnboarding]
componentValues:
  authn:
    exactUsernames:
      enabled: true
  tenant-onboarding:
    tenantRole:
      compositionResources: [goldenpaths]
    role:
      rules:
        - apiGroups: [composition.krateo.io, templates.krateo.io]
          resources: ["*"]
          verbs: [get, list, watch]
        - apiGroups: [audit.krateo.io]
          resources: [auditrecords]
          verbs: [get, list]
        - apiGroups: [""]
          resources: [pods, services, configmaps, events, persistentvolumeclaims]
          verbs: [get, list, watch]
        - apiGroups: [apps]
          resources: [deployments, replicasets, statefulsets]
          verbs: [get, list, watch]
    resourceQuota:
      hard:
        pods: "20"
        requests.cpu: "4"
        requests.memory: 8Gi
        persistentvolumeclaims: "5"
  portal:
    readerGroups: [admins, devs, tenants]
  dashboard-page:
    readerGroups: [admins, devs, tenants]
  compositions-page:
    readerGroups: [admins, devs, tenants]
  blueprints-page:
    readerGroups: [admins, devs, tenants]
```

If the file already has one of these keys, for example `valuesOwnedFeatures`, add the new entries to it.

| Setting | What it does |
| --- | --- |
| `authn.exactUsernames` | Tenant onboarding needs the exact user name of each sign-in, so switch this on. |
| `tenantRole.compositionResources` | The kinds that tenants can order, in the plural. Everything else is refused. |
| `role.rules` | What tenants can read in their own namespace. Never add Secrets here. |
| `resourceQuota.hard` | How much each tenant can use. |
| `readerGroups` | Who can open the portal and these three pages. A list replaces the default, so keep your other groups in it. |

:::warning
Before you add a kind to `compositionResources`, check what its blueprint creates and where. The quota counts only what is in the tenant's namespace.
:::

Apply the file:

```sh
VERSION=$(helm list -n krateo-system -f '^installer$' -o json | sed -E 's/.*"chart":"installer-([^"]+)".*/\1/')
helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
  --version $VERSION --namespace krateo-system -f krateo-values.yaml
```

Wait until the rule for tenants is ready and the portal is open for them. This takes a few minutes:

```sh
until kubectl get generatingpolicies.policies.kyverno.io krateo-tenant-onboarding 2>/dev/null; do sleep 5; done
until kubectl get rolebinding tenants-read-blueprints-pages -n krateo-blueprints 2>/dev/null; do sleep 5; done
kubectl rollout status deployment/authn -n krateo-system
```

## 2. Share a blueprint with the tenants

A tenant sees a blueprint if the group can read it in the blueprint's namespace. The form also needs the ConfigMap there that describes its fields:

```sh
kubectl create role see-blueprints -n demo-system --verb=get,list \
  --resource=compositiondefinitions.core.krateo.io,configmaps
kubectl create rolebinding tenants-see-blueprints -n demo-system \
  --role=see-blueprints --group=tenants
```

Tenants can then read every ConfigMap in this namespace. So keep shared blueprints in a namespace that contains nothing else.

## 3. Create the first tenant

A tenant is a person in the group `tenants`. Create an account for `lin`:

```sh
kubectl create secret generic lin-password -n krateo-system \
  --type=kubernetes.io/basic-auth --from-literal=password="$(openssl rand -base64 18)"

kubectl apply -f - <<'EOF'
apiVersion: basic.authn.krateo.io/v1alpha1
kind: User
metadata:
  name: lin
  namespace: krateo-system
spec:
  displayName: Lin
  avatarURL: ""
  groups:
    - tenants
  passwordRef:
    namespace: krateo-system
    name: lin-password
    key: password
EOF

kubectl get secret lin-password -n krateo-system -o jsonpath='{.data.password}' | base64 -d
```

If people sign in through your identity provider, put them in a group `tenants` there instead, and allow this group in the [sign-in configuration](../05-security/sign-in-with-your-identity-provider.md).

Now sign in to the portal as `lin`, in a private window. A few seconds later the namespace exists:

```sh
until kubectl get namespace tenant-lin 2>/dev/null; do sleep 2; done
kubectl get role,rolebinding,resourcequota -n tenant-lin
```

The namespace's name is made from the user name. Long names, and names with other characters than small letters, digits and hyphens, are shortened and get a suffix. This lists each tenant with its user name:

```sh
kubectl get namespaces -l krateo.io/tenant=true \
  -o custom-columns='NAMESPACE:.metadata.name,USER:.metadata.annotations.krateo\.io/tenant-username'
```

## 4. Separate the tenants on the network

Kubernetes lets pods in different namespaces reach each other unless a network policy says otherwise. Add this rule for each tenant. It lets only pods from the same namespace in:

```sh
for NAMESPACE in $(kubectl get namespaces -l krateo.io/tenant=true -o jsonpath='{.items[*].metadata.name}'); do
kubectl apply -n $NAMESPACE -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: only-from-the-same-namespace
spec:
  podSelector: {}
  policyTypes: [Ingress]
  ingress:
    - from:
        - podSelector: {}
EOF
done
```

- Repeat it for each new tenant.
- Your cluster's network must enforce network policies. Ask your infrastructure provider.
- If a Gateway or an ingress controller must reach the tenants' services, allow its namespace too.

## 5. Order as the tenant

As Lin, open **Blueprints**, select `golden-path` and create a composition. The form offers only Lin's own namespace. After about a minute the game runs there:

```sh
kubectl get goldenpaths,pods -n tenant-lin
```

Check what Lin can do elsewhere. The answers are `yes`, `no` and `no`:

```sh
kubectl auth can-i create goldenpaths.composition.krateo.io -n tenant-lin --as=lin --as-group=tenants
kubectl auth can-i create goldenpaths.composition.krateo.io -n demo-system --as=lin --as-group=tenants
kubectl auth can-i get secrets -n tenant-lin --as=lin --as-group=tenants
```

## Give one tenant a different quota

Name the namespace and only the values that differ:

```yaml
componentValues:
  tenant-onboarding:
    resourceQuota:
      overrides:
        tenant-lin:
          pods: "40"
```

Apply the file as in step 1. A tenant who reaches the quota keeps what is running, but new pods are refused. The composition's events say so.

## Next steps

- [Tenants and isolation](./tenants-and-isolation.md) explains what separates tenants and what doesn't.
- [Tenancy model](./tenancy-model.md) helps you choose between a namespace, a cluster and a platform per tenant.
