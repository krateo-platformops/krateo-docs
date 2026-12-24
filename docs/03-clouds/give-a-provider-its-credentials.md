---
title: Give a provider its credentials
description: Store a token or password in a Secret, point a configuration resource at it, share it between resources, and replace it without downtime.
sidebar_position: 9
type: how-to
---

A generated provider signs in to its service with credentials from a Kubernetes Secret. Between the Secret and your resources stands a **configuration resource**, so that many resources can share one account and none of them holds a password:

```mermaid
flowchart LR
  b1["Bucket photos"] --> c[BucketConfiguration<br/>practice-account]
  b2["Bucket videos"] --> c
  c --> s["Secret<br/>practice-token"]
```

The examples use the `Bucket` kind from [Manage any REST API](./manage-any-rest-api.md). For another provider, only the names change: each kind has a configuration kind with the same name plus `Configuration`. This command lists them:

```sh
kubectl api-resources | grep Configuration
```

## Store the credentials

Create the Secret in the namespace where the configuration resource will be:

```sh
kubectl create secret generic practice-token -n practice-cloud \
  --from-literal=token=practice-token
```

This is fine for a first try, but the value stays in your shell's history. If your organisation has a secret manager, let a tool such as External Secrets create the Secret from it. Krateo reads an ordinary Secret and doesn't mind who made it.

## Point a configuration at it

The way to sign in comes from the service's OpenAPI document. `kubectl explain bucketconfiguration.spec.authentication` shows which one your provider uses.

**A bearer token**, sent as `Authorization: Bearer …`:

```yaml
apiVersion: practice.example.com/v1alpha1
kind: BucketConfiguration
metadata:
  name: practice-account
  namespace: practice-cloud
spec:
  authentication:
    bearer:
      tokenRef:
        name: practice-token
        namespace: practice-cloud
        key: token
```

**A user name and password:**

```yaml
spec:
  authentication:
    basic:
      usernameRef:
        name: practice-login
        namespace: practice-cloud
        key: username
      passwordRef:
        name: practice-login
        namespace: practice-cloud
        key: password
```

**An API key in a header.** `header` is filled in if the document names just one, and `valuePrefix` is only for services that want a word before the key:

```yaml
spec:
  authentication:
    apiKey:
      header: X-Api-Key
      tokenRef:
        name: practice-key
        namespace: practice-cloud
        key: key
```

Some providers also keep fixed request parameters here, such as an API version or a region, under `spec.configuration`.

## Use it in a resource

Every resource names its configuration in `configurationRef`:

```yaml
spec:
  configurationRef:
    name: practice-account
    namespace: practice-cloud
```

For a second account, for example one for test and one for production, create a second Secret and a second configuration, and name the one you want in each resource. In a blueprint, set `configurationRef` in the chart's template, so that the people who order the service never have to deal with accounts.

## Decide who may use the account

Two Kubernetes permissions decide this, so give them with care:

- **Whoever can create or change a configuration resource** chooses which Secret is read. It can be in another namespace, and the provider gets permission to read exactly the Secrets that configurations name. Keep this permission with the people who manage the accounts.
- **Whoever can create a resource** such as a `Bucket` can name any configuration, also one in another namespace, and so act in the service with that account. Let people order through blueprints instead of giving them this permission.

In the service itself, give the account only the rights its resources need.

## Replace a token

Change the value in the Secret. Nothing has to be restarted, because the controller reads the Secret each time it checks a resource:

```sh
kubectl create secret generic practice-token -n practice-cloud \
  --from-literal=token=new-token --dry-run=client -o yaml | kubectl apply -f -
```

To avoid a gap, make the new token in the service first, change the Secret, and withdraw the old token a few minutes later. By default every resource is checked every 3 minutes.

## When signing in fails

The resource says so in its conditions:

```sh
kubectl get bucket photos -n practice-cloud \
  -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}: {.message}{"\n"}{end}'
```

| The message mentions | What it means | What to do |
|---|---|---|
| `401` | The service doesn't accept the credentials | Correct the Secret. The resource recovers by itself at the next check. |
| `403` | The account is known, but isn't allowed to do this | Give the account the missing right in the service |
| A Secret that can't be found | The name, namespace or key in the configuration is wrong | Correct the configuration resource |

If a value looks right and still fails, check how the Secret was made. Spaces and line breaks at the ends don't matter: Krateo removes them.

## Next steps

- [How Krateo connects to a cloud](./how-krateo-connects-to-a-cloud.md)
- [Manage any REST API](./manage-any-rest-api.md)
