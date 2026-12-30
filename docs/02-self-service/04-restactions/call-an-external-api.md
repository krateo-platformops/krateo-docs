---
title: Call an external API
description: Get data from any HTTP API, with an endpoint Secret that holds its address and credentials.
sidebar_position: 3
type: how-to
---

By default, a call goes to the Kubernetes API. To call anything else, such as GitHub, a ticketing system or a service in the cluster, create an **endpoint**: a Secret with the API's address and, if it needs any, the credentials.

The examples use the `run` command from [Write a RESTAction](./write-a-restaction.md#before-you-start).

## Create an endpoint and call it

GitHub's API answers questions about public repositories without credentials, so this endpoint has only an address. The RESTAction lists the versions of the game from the Quickstart:

```sh
kubectl -n demo-system create secret generic github \
  --from-literal=server-url=https://api.github.com

kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: game-versions
  namespace: demo-system
spec:
  api:
    - name: versions
      endpointRef:
        name: github
        namespace: demo-system
      path: /repos/krateo-platformops/golden-path/tags
      headers:
        - "Accept: application/vnd.github+json"
      filter: "[.versions[].name]"
EOF
run game-versions
```

```
{
  "versions": [
    "1.2.0",
    "1.1.0",
    "1.0.0"
  ]
}
```

`endpointRef` names the Secret, and `path` is added to its `server-url`. Everything else works as in a call to the Kubernetes API, and one RESTAction can call several APIs: it can read a composition from Kubernetes, and then look up its repository on GitHub.

:::note[JSON only]
The API has to answer in JSON or YAML. With any other answer, such as HTML or XML, the call fails with the code `422`. To use such an API, put a small service in front of it that converts its answers to JSON.
:::

## Add credentials

Put the credentials into the same Secret. Snowplow adds them to every call to this endpoint:

| Key | Value |
|---|---|
| `server-url` | The API's address. Required. |
| `token` | A bearer token, sent as `Authorization: Bearer <token>` |
| `username`, `password` | For basic authentication |
| `certificate-authority-data` | The certificate of the authority that signed the server's certificate, as base64 text, if it isn't a public one |
| `client-certificate-data`, `client-key-data` | A client certificate and its key, as base64 text |
| `aws-access-key`, `aws-secret-key`, `aws-region`, `aws-service` | For AWS APIs, and others that use AWS Signature Version 4 |
| `proxy-url` | An HTTP proxy to go through |
| `insecure` | `"true"` skips the check of the server's certificate. Only for tests. |
| `debug` | `"true"` writes each call and its status code to snowplow's debug log, without header values and bodies |

A changed credential works from the next call on.

Some APIs want a key in a header of their own, such as `X-Api-Key`. Write it in the call's `headers`. The key is then part of the RESTAction, so everyone who may read the RESTAction can see it.

<details>
<summary>Example: a username and a password</summary>

[httpbin.org](https://httpbin.org) is a public service for testing HTTP calls. Its page `/basic-auth/demo/s3cret` accepts only the user `demo` with the password `s3cret`:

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
      endpointRef:
        name: httpbin
        namespace: demo-system
      path: /basic-auth/demo/s3cret
EOF
run basic-auth-check
```

```
{
  "login": {
    "authenticated": true,
    "authorized": true,
    "user": "demo"
  }
}
```

</details>

<details>
<summary>Example: a token for a private GitHub repository</summary>

Create a [fine-grained personal access token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) with read access to the repository's **Contents**. Replace `YOUR_GITHUB_TOKEN` with the token, and `YOUR_ORG/YOUR_REPO` with the repository:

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
      endpointRef:
        name: github-private
        namespace: demo-system
      path: /repos/YOUR_ORG/YOUR_REPO/branches
      headers:
        - "Accept: application/vnd.github+json"
      filter: "[.branches[].name]"
EOF
run private-repo-branches
```

The result lists the repository's branches. If the token has no access to the repository, GitHub answers `404`, as if the repository didn't exist.

</details>

## Who can use the credentials

These calls use the account in the Secret, whoever is signed in. **Every user who may read the RESTAction calls the API with that account**, without seeing the Secret or needing access to it. Give the account only the rights that the page needs.

## Limits

- **Redirects:** snowplow follows a redirect only on the same server. Any other fails with `502`, so that the credentials never reach another server. Use the API's final address in `server-url`.
- **Refused addresses:** snowplow never calls link-local addresses (`169.254.0.0/16` and `fe80::/10`, where clouds offer their metadata services), unspecified addresses or multicast addresses. Private addresses and services in the cluster are allowed.

## Next steps

- [Pass values to a RESTAction](./pass-values-to-a-restaction.md)
