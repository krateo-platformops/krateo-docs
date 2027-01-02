---
title: Use Krateo from a program
description: Let a script or a pipeline sign in with its own name, and order, read, change and delete services through the same web APIs as the portal.
sidebar_position: 10
type: how-to
---

Everything that people order in the portal, a program can order too: a CI pipeline, a script, or your company's own tool. It calls the same web APIs as the portal, over HTTPS. It has a name and groups of its own, and Kubernetes decides what it may do, as for a person.

```mermaid
sequenceDiagram
  participant P as Your program
  participant A as authn
  participant S as snowplow
  participant K as Kubernetes
  P->>A: client ID and secret
  A-->>P: token, valid for 30 minutes
  P->>S: order a service, with the token
  S->>K: create it, as your program
  K-->>S: created, or refused
  S-->>P: the answer
```

**Does your program run inside the cluster?** Then you don't need this page: give it a Kubernetes service account, and let it use the Kubernetes API directly.

## Before you start

You need:

- administrator rights in the cluster, and the `krateo-values.yaml` of your installation
- `curl`, [jq](https://jqlang.org/) and `openssl`
- something to order. The examples use the blueprint `golden-path` from the [Quickstart](../01-get-started/quickstart.md#publish-the-game)

Set the addresses of Krateo's sign-in service and its data service. [Networking, ingress and certificates](../08-administration/networking-ingress-and-certificates.md) shows which ones your installation has:

```sh
AUTHN=https://authn.example.com
SNOWPLOW=https://snowplow.example.com
```

On the Quickstart's cluster, with its port-forwards running, they are:

```sh
AUTHN=http://localhost:31001
SNOWPLOW=http://localhost:31002
```

## Give the program a name

The program signs in with a client ID and a secret, the *client credentials* of OAuth 2.0. Here its name is `ci-pipeline`, and its group is `ci`.

1. Create a secret, and store only its checksum in the cluster:

   ```sh
   CLIENT_SECRET=$(openssl rand -hex 32)
   kubectl create secret generic ci-pipeline-oauth -n krateo-system \
     --from-literal=secretHash=$(printf '%s' "$CLIENT_SECRET" | openssl dgst -sha256 -r | cut -d' ' -f1)
   ```

   Keep the value of `CLIENT_SECRET` where your program keeps its secrets, for example in the secret store of your CI system. Krateo can't show it again.

2. Add the program to your `krateo-values.yaml`. Keep what's already there, and set `publicURL` to the HTTPS address of your sign-in service:

   ```yaml title="krateo-values.yaml"
   componentValues:
     authn:
       publicURL: https://authn.example.com
       oauthClients:
         clients:
           - clientId: ci-pipeline
             username: ci-pipeline
             groups: [ci]
             maxTokenTTL: 30m
             secretRef:
               name: ci-pipeline-oauth
   ```

   If other programs are in the list already, keep them: the list is replaced as a whole. On the Quickstart's cluster, leave `publicURL` as it is here. It has to start with `https://`, and nothing calls it in this example.

3. Apply the file with the version you already run:

   ```sh
   VERSION=$(helm list -n krateo-system -f '^installer$' -o json | sed -E 's/.*"chart":"installer-([^"]+)".*/\1/')
   helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
     --version $VERSION --namespace krateo-system --timeout 30m \
     -f krateo-values.yaml
   until kubectl get configmap authn-oauth-clients -n krateo-system 2>/dev/null; do sleep 5; done
   kubectl rollout status deployment/authn -n krateo-system --timeout=5m
   ```

   The sign-in service restarts once. On the Quickstart's cluster, its port-forward still points to the old pod. Wait until this pod has stopped, and start the port-forward again:

   ```sh
   sleep 30
   pkill -f "port-forward svc/authn"
   kubectl -n krateo-system port-forward svc/authn 31001:8082 > /dev/null &
   ```

## Give it rights

A new program may do nothing yet. This role lets the group `ci` order and manage games in `demo-system`, and nothing else:

```sh
kubectl apply -f - <<'EOF'
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: order-games
  namespace: demo-system
rules:
  - apiGroups: [composition.krateo.io]
    resources: [goldenpaths]
    verbs: [get, list, create, update, patch, delete]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: order-games-ci
  namespace: demo-system
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: order-games
subjects:
  - apiGroup: rbac.authorization.k8s.io
    kind: Group
    name: ci
EOF
```

Give each program only the kinds and namespaces that it needs.

## Sign in

Your program exchanges its secret for a token:

```sh
TOKEN=$(curl -fsS -u "ci-pipeline:$CLIENT_SECRET" -d grant_type=client_credentials "$AUTHN/token" | jq -r .access_token)
```

It sends this token with every call. After 30 minutes, or what you set as `maxTokenTTL`, it asks for a new one. One token is enough for many calls: each program may ask for about 30 a minute.

## Order, read, change and delete

All four are calls to `/call`. The query names the object, as in `kubectl`: its API version, the plural of its kind, its namespace and its name. This function adds them and the token:

```sh
game() {
  curl -sS -X "$1" -H "Authorization: Bearer $TOKEN" \
    "$SNOWPLOW/call?apiVersion=composition.krateo.io/v1-2-0&resource=goldenpaths&namespace=demo-system&name=$2" "${@:3}"
}
```

**Order** a game. The body is the same object that you would give to `kubectl`:

```sh
game POST ci-game -H 'Content-Type: application/json' -d '{
  "apiVersion": "composition.krateo.io/v1-2-0",
  "kind": "GoldenPath",
  "metadata": {"name": "ci-game", "namespace": "demo-system"},
  "spec": {"company": {"name": "Acme"}}
}' | jq .metadata.name
```

**Read** it until it's ready:

```sh
until game GET ci-game | jq -e '.status.conditions[]? | select(.type == "Ready" and .status == "True")' > /dev/null; do sleep 5; done
echo ready
```

**Change** one value, and leave the others as they are:

```sh
game PATCH ci-game -H 'Content-Type: application/merge-patch+json' \
  -d '{"spec": {"office": {"pet": "robot"}}}' | jq .spec.office.pet
```

**Delete** it. Krateo removes everything that belongs to the order:

```sh
game DELETE ci-game -o /dev/null -w '%{http_code}\n'
```

To check an order without creating it, send the same call to `/call/dry-run` instead of `/call`. To get a list, or data from several objects at once, [write a RESTAction](./04-restactions/write-a-restaction.md) and read it through `/call` too.

## Understand the answers

| Code | What it means | What your program does |
|---|---|---|
| 200 | Done | Go on. For an order, wait until it's ready |
| 401 | No token, or it has expired. At `/token`: wrong client ID or secret | Get a new token once. If that fails, stop |
| 403 | The program's groups don't have this right | Stop, and ask an administrator |
| 404 | The object doesn't exist | Check the name and the namespace |
| 409 | It exists already, or somebody changed it in the meantime | Read it again, then decide |
| 422 | A value isn't allowed. The answer names the field | Correct the order |
| 429, 503 | Too many requests, or the service is busy | Wait as long as the header `Retry-After` says |
| 500, 502, 504 | No clear answer. The change may have been made | Read the object before you try again |

## Where each API describes itself

Every service has a description that tools can read, for example to generate a client or to try out calls:

| Service | What it's for | Description | Format |
|---|---|---|---|
| authn | Signing in | `/openapi.json` | OpenAPI 3.1 |
| snowplow | Reading and changing everything | `/swagger/doc.json` | Swagger 2.0 |
| krateo-sse-proxy | Events of your services | `/openapi.json` | OpenAPI 3.1 |

Send the token with these calls too. This lists all calls of snowplow:

```sh
curl -fsS -H "Authorization: Bearer $TOKEN" "$SNOWPLOW/swagger/doc.json" | jq -r '.paths | keys[]'
```

What you can write into an order is described by the cluster itself. Ask an administrator for the output of this command, or look at the order form in the portal:

```sh
kubectl explain goldenpaths.spec --api-version=composition.krateo.io/v1-2-0 --recursive
```

## Take the access away

- **At once:** delete the role binding. The program can still sign in, but every call is refused.

  ```sh
  kubectl delete rolebinding order-games-ci -n demo-system
  ```

- **Change the secret:** replace the checksum in the Secret `ci-pipeline-oauth`. The old secret stops working for new tokens, without a restart.
- **For good:** delete the role binding first, because a token that the program already has stays valid until it ends, here for up to 30 minutes. Then remove the program from `clients`. If it was the last one, write `clients: []`, because an upgrade keeps a value that you only leave out. Apply the file, and then delete the program's two Secrets:

  ```sh
  kubectl delete secret ci-pipeline-oauth ci-pipeline-clientconfig -n krateo-system
  ```

## Next steps

- [Create, modify and delete a composition](./02-compositions/create-modify-and-delete-a-composition.md): what happens after an order
- [Add people and groups](../05-security/add-people-and-groups.md): roles for groups
- [Query the audit trail](../05-security/query-the-audit-trail.md): who changed what
