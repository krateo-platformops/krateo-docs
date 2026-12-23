---
title: Call an external API
description: Point a RESTAction stage at any HTTP API with an endpoint Secret that holds its address and credentials.
sidebar_position: 2
type: how-to
---

A stage without `endpointRef` calls the Kubernetes API server. To call anything else, such as GitHub, a ticketing system, a cloud API or a service inside the cluster, give the stage an `endpointRef`. It names a Secret, called an **endpoint**, that holds the API's address and the credentials to use.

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
```

Its result is `{"status": {"tags": ["1.0.0"]}}`.

Everything from [Write a RESTAction](./write-a-restaction.md) works the same way here: filters, `${ }` templates, `dependsOn` and iterators. Stages that call different APIs can be mixed in one RESTAction, so a stage can read a composition from Kubernetes and the next can look up its repository on GitHub.

An API that answers in YAML works too: snowplow converts the answer to JSON before your filter runs.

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

For example, with a GitHub token the same RESTAction can read private repositories, and GitHub allows more calls per hour:

```sh
kubectl -n demo-system create secret generic github \
  --from-literal=server-url=https://api.github.com \
  --from-literal=token=<your token> \
  --dry-run=client -o yaml | kubectl apply -f -
```

An API that wants its key in another header, such as `X-Api-Key`, gets it from the stage's `headers` instead. Keep such a stage's RESTAction readable only by the people who may see the key, since the key is then part of the RESTAction.

## Who can use the credentials

Snowplow reads the endpoint Secret with its own account. The people who call the RESTAction don't need access to the Secret, and never see its content. In turn, **everyone who may `get` the RESTAction makes calls with its credentials.** Give the endpoint a credential with only the rights the RESTAction needs, and decide with RBAC who may read the RESTAction.

An `endpointRef` can't name the Secrets that hold a person's own Kubernetes credentials. To call the Kubernetes API as the person who asked, leave `endpointRef` out.

## Pass on the person's Krateo token

Some services accept the token a person gets when they sign in to Krateo, and decide by themselves what that person may do. Another Krateo service is an example. For such a service, set `exportJwt: true` on the stage:

```yaml
- name: report
  path: /reports/latest
  endpointRef:
    name: report-service
    namespace: demo-system
  exportJwt: true
```

Snowplow then sends the caller's Krateo token as `Authorization: Bearer <token>`. It takes the place of the Secret's `token`, if the Secret has one. Use it only for services you trust with that token.

Because the answer of such a call depends on who asked, snowplow never caches it.

## Limits

- **Redirects stay on the same server.** Snowplow follows a redirect only to the same scheme, host and port. A redirect elsewhere fails with `502`, so that credentials never reach another server. Give the endpoint the final URL of the API.
- **Some addresses are refused.** Link-local addresses (`169.254.0.0/16`, `fe80::/10`, which include cloud metadata services), unspecified addresses and multicast addresses are never called, even through DNS names that resolve to them. Private ranges and in-cluster services are allowed.
- **Values in the path stay single segments.** A value an expression adds to the `path` can't add a `/` or leave a segment empty, as in a Kubernetes call. A `${ }` template that would call the API's root, or name a whole collection where it meant one item, makes no call.

## Next steps

- [Extras, pagination, errors and caching](./advanced/extras-pagination-errors-and-caching.md)
- [Test a RESTAction](./advanced/test-a-restaction.md)
