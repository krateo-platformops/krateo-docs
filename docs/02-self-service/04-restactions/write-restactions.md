---
title: RESTAction recipes
description: Call the Kubernetes API or any other REST service for a portal page, chain calls, loop over results, and handle failures.
sidebar_position: 3
type: how-to
---

A RESTAction gets data for the portal. It lists API calls in `spec.api`, and each call's result is available to the next one and to the widgets that use the RESTAction. If this is new to you, start with [Build a portal page](../03-portal-pages/build-a-portal-page.md).

## Try one out

You can run a RESTAction without a page. Ask snowplow for it, as the browser does. With the port-forwards from the [quickstart](../../01-get-started/quickstart.md#open-the-portal) running, sign in and keep the token:

```sh
PASSWORD=$(kubectl -n krateo-system get secret admin-password -o jsonpath='{.data.password}' | base64 -d)
TOKEN=$(curl -s -u "admin:$PASSWORD" http://localhost:31001/basic/login | sed -E 's/.*"accessToken":"([^"]+)".*/\1/')

run() {
  curl -s -G http://localhost:31002/call -H "Authorization: Bearer $TOKEN" \
    -d apiVersion=templates.krateo.io/v1 -d resource=restactions -d namespace=demo-system -d name="$1"
}
```

`run <name>` then returns the RESTAction with its results in `status`. The examples below use the namespace `demo-system`.

## Read from the Kubernetes API

A call without an `endpointRef` goes to the Kubernetes API, with the permissions of the person who is signed in:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: namespaces
  namespace: demo-system
spec:
  api:
    - name: names
      path: /api/v1/namespaces
      filter: "[.names.items[].metadata.name]"
EOF
run namespaces
```

`filter` is a jq expression. It finds the answer under the call's own `name`, and its result replaces the answer. Here `status.names` becomes a plain list of names. Filter early: pages are faster when they don't carry what nobody shows.

## Use one result in the next call

`dependsOn` makes a call wait for another. With `iterator` it runs once for each item of a list, and the item is the input for the `path`:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: pods-per-namespace
  namespace: demo-system
spec:
  api:
    - name: names
      path: /api/v1/namespaces
      filter: "[.names.items[].metadata.name | {ns: .}]"
    - name: pods
      dependsOn:
        name: names
        iterator: .names
      path: ${ "/api/v1/namespaces/" + .ns + "/pods" }
      continueOnError: true
      errorKey: podsError
      filter: "[.pods.items[] | {namespace: .metadata.namespace, name: .metadata.name}]"
  filter: "{pods: (.pods // []), failed: .podsError}"
EOF
run pods-per-namespace
```

Text in `${ … }` is a jq expression too. The `filter` at the end, outside `api`, shapes the whole result.

Every item is a call of its own, so use a loop only when one call can't get everything.

## Call a service outside the cluster

Put the service's address, and the credentials if it needs any, into a Secret, and name it in `endpointRef`:

```sh
kubectl create secret generic github-api -n demo-system \
  --from-literal=server-url=https://api.github.com

kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: latest-release
  namespace: demo-system
spec:
  api:
    - name: release
      endpointRef:
        name: github-api
        namespace: demo-system
      path: /repos/kubernetes/kubernetes/releases/latest
      headers:
        - "Accept: application/vnd.github+json"
      filter: "{version: .release.tag_name, published: .release.published_at}"
EOF
run latest-release
```

The Secret can have these keys:

| Key | Value |
|---|---|
| `server-url` | The service's address. Required. |
| `token` | A bearer token |
| `username`, `password` | For basic authentication |
| `certificate-authority-data` | The certificate of the authority that signed the service's certificate, as base64 text |
| `client-certificate-data`, `client-key-data` | A client certificate and its key, as base64 text |
| `proxy-url` | A proxy to go through |

Unlike calls to the Kubernetes API, these calls all use the account in the Secret, whoever is signed in. Give that account only the rights the page needs.

## Decide what happens when a call fails

A call that fails doesn't stop the calls after it. Its error is stored in the result, under `error` or the name you give in `errorKey`, with the HTTP code and the reason.

The final `filter` then has to work without that call's data. If it can't produce a result, the whole RESTAction fails. For data that is nice to have, set `continueOnError: true` and write the filter so that it copes with a missing value, for example `(.pods // [])`.

Show the error on the page. Otherwise people take an empty list for "there is nothing", when in truth it couldn't be read.

## Send values to a RESTAction

A page can pass values along, such as a parameter in its address or the text in a search field. In a `path` you use them by name. In a `filter` they are under `.extras`, here `.extras.name`:

```yaml
spec:
  api:
    - name: notice
      path: ${ "/api/v1/namespaces/notice-board/configmaps/" + .name }
```

A value that you put into a path this way stays one part of it. If somebody types a value containing `/` into the address bar, the call isn't made, so it can't reach another path. An empty value is refused too, so a missing parameter never turns "read one" into "read all".

## Next steps

- [Forms and actions](../03-portal-pages/forms-and-actions.md)
- The full reference: [snowplow](/components/self-service/snowplow)
