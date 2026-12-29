---
title: Call an external API
description: Point a RESTAction stage at any HTTP API with an endpoint Secret that holds its address and credentials.
sidebar_position: 2
type: how-to
---

By default, a stage calls the Kubernetes API server. To call anything else, such as GitHub, a ticketing system, a cloud API or a service inside the cluster, give the stage an `endpointRef`. It names a Secret, called an **endpoint**, that holds the API's address and the credentials to use.

The examples use the `restaction` helper function from [Write a RESTAction](./write-a-restaction.md#before-you-start).

## Create the endpoint Secret

The endpoint is a plain Kubernetes Secret with fixed key names. Only `server-url` is required:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Secret
metadata:
  name: github
  namespace: demo-system
stringData:
  server-url: https://api.github.com
EOF
```

## Point a stage at it

The stage's `path` is added to `server-url`. This RESTAction lists the published versions of the game from the [Quickstart](../../01-get-started/quickstart.md):

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: game-versions
  namespace: demo-system
spec:
  api:
  - name: tags
    path: /repos/krateo-platformops/golden-path/tags?per_page=10
    headers:
    - "Accept: application/vnd.github+json"
    endpointRef:
      name: github
      namespace: demo-system
    filter: '[.tags[] | .name]'
EOF
restaction game-versions
```

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: []
{
  "tags": [
    "1.2.0",
    "1.1.0",
    "1.0.0"
  ]
}
```

Everything from [Write a RESTAction](./write-a-restaction.md) works the same way here: filters, `${ }` templates, `dependsOn` and iterators. Stages that call different APIs can be mixed in one RESTAction, so a stage can read a composition from Kubernetes and the next can look up its repository on GitHub.

:::note[JSON answers only]
A RESTAction works only with APIs that answer in JSON. Snowplow also accepts YAML, which it converts to JSON before your filter runs. Any other answer, such as HTML, XML or plain text, makes the stage fail with the code `422`. To use such an API, put a small service in front of it that converts its answers to JSON, and call that service instead.
:::

## Add credentials

Put the credentials in the same Secret. Snowplow adds them to every call made through this endpoint.

| Key | What it does |
|---|---|
| `server-url` | The base URL of the API. Required. |
| `token` | Sent as `Authorization: Bearer <token>`. |
| `username`, `password` | Sent as HTTP basic authentication. |
| `certificate-authority-data` | A base64-encoded PEM CA certificate, to trust a server whose certificate a public CA didn't sign. |
| `client-certificate-data`, `client-key-data` | A base64-encoded PEM client certificate and key, for mutual TLS. |
| `insecure` | `"true"` skips the check of the server's certificate. Use it only to test. |
| `proxy-url` | Sends the calls through this HTTP proxy. |
| `aws-access-key`, `aws-secret-key`, `aws-region`, `aws-service` | Signs the calls with AWS Signature Version 4, for AWS APIs and other APIs that use the same scheme. |
| `debug` | `"true"` logs each call and its status code in snowplow's debug log. Header values and bodies are never logged. |

Snowplow picks up a change to the Secret at once, so you can rotate a credential at any time: update the Secret, and the next call uses the new value.

An API that wants its key in another header, such as `X-Api-Key`, gets it from the stage's `headers` instead. Keep such a stage's RESTAction readable only by the users who may see the key, since the key is then part of the RESTAction.

## Examples

<details>
<summary>A username and a password</summary>

This example uses [httpbin.org](https://httpbin.org), a public service for testing HTTP clients. Its `/basic-auth/<user>/<password>` page accepts only that user and password, sent with basic authentication:

```sh
kubectl -n demo-system create secret generic httpbin \
  --from-literal=server-url=https://httpbin.org \
  --from-literal=username=demo \
  --from-literal=password=s3cret
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: basic-auth-check
  namespace: demo-system
spec:
  api:
  - name: login
    path: /basic-auth/demo/s3cret
    endpointRef:
      name: httpbin
      namespace: demo-system
EOF
restaction basic-auth-check
```

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: []
{
  "login": {
    "authenticated": true,
    "authorized": true,
    "user": "demo"
  }
}
```

With a wrong password in the Secret, the stage fails with `401` and the reason `Unauthorized`.

</details>

<details>
<summary>A GitHub token, for a private repository</summary>

GitHub answers a call about a private repository only when it carries a token with access to it. Create a [fine-grained personal access token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) with read access to the repository's **Contents**, and put it in the endpoint. Replace `YOUR_GITHUB_TOKEN` with the token, and `YOUR_ORG/YOUR_REPO` with the repository:

```sh
kubectl -n demo-system create secret generic github-private \
  --from-literal=server-url=https://api.github.com \
  --from-literal=token=YOUR_GITHUB_TOKEN
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: private-repo-branches
  namespace: demo-system
spec:
  api:
  - name: branches
    path: /repos/YOUR_ORG/YOUR_REPO/branches
    headers:
    - "Accept: application/vnd.github+json"
    endpointRef:
      name: github-private
      namespace: demo-system
    filter: '[.branches[] | .name]'
EOF
restaction private-repo-branches
```

The answer lists the repository's branches, for example:

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: []
{
  "branches": [
    "main"
  ]
}
```

Snowplow sends the token as `Authorization: Bearer <token>`. Without a valid token, GitHub answers `404` for a private repository, as if it didn't exist, and the stage fails with that code.

</details>

<details>
<summary>A ServiceAccount token and a CA certificate</summary>

By default, a stage calls the Kubernetes API server with the identity of the user making the call. An endpoint with a ServiceAccount's token calls it with that fixed identity instead. This example shows everyone how many games there are, including users who may not list them.

:::warning[This bypasses the caller's RBAC]
Through this endpoint, every user who may read the RESTAction gets what the ServiceAccount may see, whatever their own Kubernetes permissions. It can be used for data that every user who reads the RESTAction is meant to see, such as a count of objects.
:::

Create a ServiceAccount with a token, and allow it to list games:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ServiceAccount
metadata:
  name: game-counter
  namespace: demo-system
---
apiVersion: v1
kind: Secret
metadata:
  name: game-counter-token
  namespace: demo-system
  annotations:
    kubernetes.io/service-account.name: game-counter
type: kubernetes.io/service-account-token
EOF
kubectl -n demo-system create role game-lister --verb=list --resource=goldenpaths.composition.krateo.io
kubectl -n demo-system create rolebinding game-counter --role=game-lister --serviceaccount=demo-system:game-counter
```

Create the endpoint from the token Secret. Kubernetes stores the CA certificate base64-encoded, the form the endpoint expects, so it's copied as it is. The token is decoded:

```sh
kubectl -n demo-system create secret generic game-counter-endpoint \
  --from-literal=server-url=https://kubernetes.default.svc \
  --from-literal=token=$(kubectl -n demo-system get secret game-counter-token -o jsonpath='{.data.token}' | base64 -d) \
  --from-literal=certificate-authority-data=$(kubectl -n demo-system get secret game-counter-token -o jsonpath='{.data.ca\.crt}')
```

Point a stage at it:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: game-count
  namespace: demo-system
spec:
  api:
  - name: count
    path: /apis/composition.krateo.io/v1-2-0/namespaces/demo-system/goldenpaths
    endpointRef:
      name: game-counter-endpoint
      namespace: demo-system
    filter: '.count.items | length'
EOF
restaction game-count viewer
```

```
HTTP/1.1 200 OK
X-Snowplow-Stage-Outcomes: []
{
  "count": 2
}
```

`viewer` may not list games, but gets the count: the call is made with the ServiceAccount's token, not as `viewer`.

</details>

## Who can use the credentials

Snowplow reads the endpoint Secret with its own account. The users who call the RESTAction don't need access to the Secret, and never see its content. In turn, **every user who may `get` the RESTAction makes calls with its credentials**, as `viewer` did in the ServiceAccount example. Give the endpoint a credential with only the rights the RESTAction needs, and decide with RBAC who may read the RESTAction.

An `endpointRef` can't name the Secrets that hold a user's own Kubernetes credentials. To call the Kubernetes API with the identity of the user making the call, leave `endpointRef` out.

## Limits

- **Redirects stay on the same server.** Snowplow follows a redirect only to the same scheme, host and port. A redirect elsewhere fails with `502`, so that credentials never reach another server. Give the endpoint the final URL of the API.
- **Some addresses are refused.** Link-local addresses (`169.254.0.0/16`, `fe80::/10`, which include cloud metadata services), unspecified addresses and multicast addresses are never called, even through DNS names that resolve to them. Private ranges and in-cluster services are allowed.
- **Each value is one path segment**, as in a Kubernetes call. See [Each value is one path segment](./write-a-restaction.md#each-value-is-one-path-segment).

## Next steps

- [Extras, pagination, errors and caching](./advanced/extras-pagination-errors-and-caching.md)
- [Test a RESTAction](./advanced/test-a-restaction.md)
