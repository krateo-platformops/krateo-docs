---
title: Compositions and CompositionDefinitions
description: Export blueprints and compositions from Krateo 3, apply them to a new cluster, and hand over what is outside the cluster.
sidebar_position: 4
type: how-to
---

In this guide you move your services from a cluster with Krateo 3 to a new one with Krateo 4. [Plan the migration](./plan-the-migration.md) explains the idea behind it.

## Before you start

You need:

- the new cluster, with [Krateo 4 installed](./move-to-the-installer-chart.md);
- `kubectl` with administrator rights on both clusters, and `jq`;
- the charts of your blueprints in a registry or repository that the new cluster can reach.

Set the names of the two contexts. `kubectl config get-contexts` lists them:

```sh
OLD=<context of the old cluster>
NEW=<context of the new cluster>
```

Exported objects contain fields that belong to the old cluster. This filter keeps only the name, the namespace, your own labels and the `spec`:

```sh
cat > clean.jq <<'EOF'
{apiVersion: "v1", kind: "List", items: [.items[] | {
  apiVersion, kind,
  metadata: {
    name: .metadata.name,
    namespace: .metadata.namespace,
    labels: ((.metadata.labels // {}) | with_entries(select(.key | contains("krateo.io/") | not)))
  },
  spec
}]}
EOF
```

## 1. Move the blueprints

Export the CompositionDefinitions, and look at the file. Remove what you don't need any more:

```sh
kubectl --context $OLD get compositiondefinitions -A -o json | jq -f clean.jq > blueprints.json
```

Create the namespaces on the new cluster, then the blueprints:

```sh
for NAMESPACE in $(jq -r '[.items[].metadata.namespace] | unique[]' blueprints.json); do
  kubectl create namespace $NAMESPACE --dry-run=client -o yaml | kubectl --context $NEW apply -f -
done
kubectl --context $NEW apply -f blueprints.json
kubectl --context $NEW wait compositiondefinitions --all -A --for=condition=Ready --timeout=10m
```

If a blueprint needs a Secret, for example for a private registry, create it on the new cluster as well.

## 2. Move the compositions

A composition with the same `spec` and the same version of the blueprint is valid on both platforms:

```sh
kubectl --context $OLD get compositions -A -o json | jq -f clean.jq > compositions.json
```

**Before you apply them, look for two things:**

- **Data.** A new composition starts with empty volumes. Copy the data with the tools of your database or storage.
- **Things outside the cluster,** such as repositories or cloud resources. Do step 3 first for these compositions.

For a trial, keep only one composition in the file. Then apply it:

```sh
kubectl --context $NEW apply -f compositions.json
kubectl --context $NEW wait compositions --all -A --for=condition=Ready --timeout=10m
```

The composition gets new resources on the new cluster. The old ones keep running until you stop them.

## 3. Hand over what is outside the cluster

A provider looks for a resource before it creates one. If it finds the resource, it takes over the existing one and creates no second. This works only for one platform at a time, so stop the old one first.

:::danger[Check how each provider recognizes its resources]
A provider compares the fields in `identifiers`. On the new cluster it only knows what's in the `spec` of your resource. If it looks for an ID that the service made up, it finds nothing and creates **everything a second time**, and still reports `Ready`. Step 2 shows how to check and change this.
:::

1. Export the generated providers. Their OpenAPI documents are often in ConfigMaps: copy these and the Secrets with the credentials to the new cluster first. Then:

   ```sh
   kubectl --context $OLD get restdefinitions -A -o json | jq -f clean.jq > providers.json
   ```

2. List what each provider compares, and which fields aren't in the `spec`:

   ```sh
   jq -r '.items[] | "\(.metadata.name): identifiers \(.spec.resource.identifiers), not in spec \(.spec.resource.excludedSpecFields // [])"' providers.json
   ```

   Every identifier must be a field that you set yourself in the `spec`, that's unique in the service, and that the service returns in its list. A name often fits. An `id` that the service makes up doesn't. Change it before you go on, here for a provider called `buckets`. The old identifier stays in the `status`, because later calls need it:

   ```sh
   jq '(.items[] | select(.metadata.name == "buckets") | .spec.resource) |=
     (.additionalStatusFields = ((.additionalStatusFields // []) + .identifiers | unique)
      | .identifiers = ["name"])' providers.json > changed.json && mv changed.json providers.json
   ```

   If no field fits, don't move this provider's resources before you have tried it with one that you can lose.

3. Create the providers on the new cluster:

   ```sh
   kubectl --context $NEW apply -f providers.json
   kubectl --context $NEW wait restdefinitions --all -A --for=condition=Ready --timeout=10m
   ```

4. Stop the controllers on the old cluster. The first two would start the others again, so they go first:

   ```sh
   kubectl --context $OLD scale deployment core-provider oasgen-provider -n krateo-system --replicas=0
   kubectl --context $OLD wait pods -n krateo-system --for=delete --timeout=2m \
     -l 'app.kubernetes.io/name in (core-provider, oasgen-provider)'
   kubectl --context $OLD get deployments -A --no-headers \
     -o custom-columns='NS:.metadata.namespace,NAME:.metadata.name' | grep -e '-controller$' |
     while read -r NAMESPACE NAME; do
       kubectl --context $OLD scale deployment $NAME -n $NAMESPACE --replicas=0
     done
   ```

   From now on, nothing on the old cluster changes your repositories and cloud resources any more. Your applications there keep running.

5. Compare the versions of the generated kinds. Krateo 4 can take the version from the OpenAPI document, so it may differ:

   ```sh
   kubectl --context $OLD api-resources --api-group=<group of the provider>
   kubectl --context $NEW api-resources --api-group=<group of the provider>
   ```

   If it does, change `apiVersion` in your exported files, and in the templates of the charts that create these kinds.

6. Apply **one** exported resource first, or one composition that creates it. Look in the service itself: it must still be there only once. Then apply the others.

**Don't delete anything on the old cluster while its controllers run.** A controller that sees the deletion deletes the real thing. Later, delete the whole cluster instead.

## Next steps

- [Portal pages and widgets](./portal-pages-and-widgets.md)
- [Give a provider its credentials](../03-clouds/give-a-provider-its-credentials.md)
