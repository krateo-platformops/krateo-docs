---
title: Repositories and tags for compositions
description: Offer a blueprint that creates a GitHub repository with each order, and write a composition's tags to that repository.
sidebar_position: 9
type: how-to
capability: '1.2'
---

A blueprint can create a GitHub repository together with the application it installs. The person who orders fills in one form and gets both. If you want, Krateo also writes the composition's tags to the repository, as GitHub custom properties.

Both are off until you set them up. This page uses the blueprint **app-with-repo**: a small web application and one GitHub repository.

## Before you start

You need:

- **The GitHub provider,** [github-provider-kog](/components/clouds/github-provider). It's part of every installation with the portal.
- **A connection to GitHub:** a `RepositoryConfiguration` named `github-blueprints-config` in the `krateo-system` namespace. The provider's own documentation describes how to create it.
- **A GitHub organization** in which that connection may create repositories.

Check the connection:

```sh
kubectl get repositoryconfigurations.github.krateo.io github-blueprints-config -n krateo-system
```

## Offer the blueprint

```sh
kubectl apply -f - <<'EOF'
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: app-with-repo
  namespace: krateo-system
spec:
  chart:
    url: oci://ghcr.io/krateo-blueprints/charts/app-with-repo
    version: "0.1.7"
EOF
kubectl wait compositiondefinition/app-with-repo -n krateo-system --for=condition=Ready --timeout=5m
```

## Order an application with its repository

In the portal, open the blueprint and fill in the organization and a name for the repository. From the command line, it's the same order. Put your organization's name in the first line:

```sh
ORG=my-organization
kubectl create namespace my-team
kubectl apply -f - <<EOF
apiVersion: composition.krateo.io/v0-1-7
kind: AppWithRepo
metadata:
  name: shop
  namespace: my-team
spec:
  repository:
    org: $ORG
    name: shop-code
  workload:
    size: small
EOF
kubectl wait appwithrepo/shop -n my-team --for=condition=Ready --timeout=5m
```

| Field | What it sets |
|---|---|
| `repository.org` | The GitHub organization. Required. |
| `repository.name` | The repository's name. Required. Choose a name that isn't in use: if the repository already exists, the composition takes it over, and overwrites its description and the listed tags. Its visibility stays as it is, even if the order says something else. |
| `repository.visibility` | `private` (the default) or `public` |
| `workload.size` | `small` (the default), `medium` or `large` |

The visibility is applied once, when the repository is created. To change it later, change it at GitHub, and leave the order as it is. If you change it in the order, the repository stays as it was, and the composition isn't ready until you put the old value back.

The repository is a Kubernetes object too:

```sh
kubectl get repositories.github.krateo.io -n my-team
```

## Write tags to the repository

A composition's tags are its Kubernetes labels. You choose which of them GitHub gets.

:::caution[Tags aren't secret]
Everybody who can read a repository can read its custom properties. For a public repository, that's everybody.
:::

The steps need `jq`.

### 1. Define the properties at GitHub

In your GitHub organization, define a custom property for each tag, with the values you allow. The property must have exactly the same name as the label. GitHub allows no `/` and no `.` in these names, so a label such as `example.com/team` can't be used.

The blueprint never creates or deletes these definitions.

### 2. Check that your platform knows the kind for tags

```sh
kubectl get crd repocustompropertyvalues.github.krateo.io
```

If the answer is `NotFound`, your values file has a list of kinds for the GitHub provider, as the one from the [Quickstart](../01-get-started/quickstart.md) does. **Add** `RepoCustomPropertyValue` to the list you have, and keep the other entries:

```yaml
componentValues:
  github-provider-kog:
    kinds: [Repository, PullRequest, RepoCustomPropertyValue]
```

Then upgrade the installation with the changed file. The list names all the kinds you want: a kind that's missing from it is removed. If your file has no such list, all kinds are installed, and there's nothing to change.

### 3. Give tags the same connection

Tags need a connection of their own, with the same name as the one for repositories. This command copies it:

```sh
kubectl get repositoryconfigurations.github.krateo.io github-blueprints-config -n krateo-system -o json \
  | jq '{apiVersion, kind: "RepoCustomPropertyValueConfiguration", metadata: {name: .metadata.name, namespace: .metadata.namespace}, spec}' \
  | kubectl apply -f -
```

The account behind the connection must be allowed to write custom properties at GitHub.

### 4. List the tags

Name the labels that GitHub gets, separated by commas:

```sh
kubectl create configmap cmp-tag-properties -n krateo-system --from-literal=keys=cost-center,environment
```

### 5. Set a tag

```sh
kubectl label appwithrepo shop -n my-team cost-center=cc-100
```

After a minute or two, each tag has an object of its own:

```sh
kubectl get repocustompropertyvalues.github.krateo.io -n my-team
```

**If GitHub refuses a value,** because the property doesn't allow it, the repository keeps its old value, or stays without one. The composition is then not ready, and its message names the tag's object. Once you correct the label, the composition becomes ready again.

**If you remove a label,** the property is removed from the repository.

## What stays when you delete the composition

```sh
kubectl delete appwithrepo shop -n my-team
```

This removes the application. **The repository stays at GitHub,** with its content, but without the tags that Krateo had set. If nobody needs it any more, an administrator of your organization deletes it at GitHub.

## Use another connection

The blueprint uses `github-blueprints-config` in `krateo-system`. The platform can choose another one, for all namespaces or for a single one. An order can't: one that names a different connection is refused.

| For | ConfigMap in `krateo-system` |
|---|---|
| All namespaces | `cmp-project-binding-settings` |
| One namespace | `project-binding-<namespace>`. It wins over the general one. |

Both have the keys `githubConfiguration` (the name) and `githubConfigurationNamespace`.

## Related

- [Create, modify and delete a composition](./02-compositions/create-modify-and-delete-a-composition.md)
- [How Krateo connects to a cloud](../03-clouds/how-krateo-connects-to-a-cloud.md)
