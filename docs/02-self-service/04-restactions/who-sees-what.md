---
title: Who sees what
description: How a RESTAction uses the permissions of the signed-in user, and how to list across namespaces with userAccessFilter.
sidebar_position: 6
type: how-to
---

Calls to the Kubernetes API run **as the user who is signed in**. Kubernetes answers them as it would answer that user's `kubectl`, so the same RESTAction can return different results to different users.

The examples use the `run` command and the two games from [Write a RESTAction](./write-a-restaction.md#before-you-start).

## Run a RESTAction as another user

Create the user `viewer`, with the password `viewer`. It may read the RESTActions in `demo-system`, and nothing else:

```sh
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Secret
metadata:
  name: viewer-password
  namespace: krateo-system
type: kubernetes.io/basic-auth
stringData:
  password: viewer
---
apiVersion: basic.authn.krateo.io/v1alpha1
kind: User
metadata:
  name: viewer
  namespace: krateo-system
spec:
  displayName: Viewer
  avatarURL: https://i.pravatar.cc/256?img=12
  groups:
    - viewers
  passwordRef:
    name: viewer-password
    namespace: krateo-system
    key: password
EOF
kubectl -n demo-system create role restaction-reader --verb=get --resource=restactions.templates.krateo.io
kubectl -n demo-system create rolebinding restaction-reader --role=restaction-reader --group=viewers
```

Sign in as `viewer`, and run `games` with that user's token:

```sh
VIEWER=$(curl -s -u viewer:viewer http://localhost:31001/basic/login | jq -r .accessToken)
TOKEN=$VIEWER run games
```

```
{
  "error": [
    {
      "apiVersion": "v1",
      "code": 403,
      "details": {
        "group": "composition.krateo.io",
        "kind": "goldenpaths"
      },
      "kind": "Status",
      "message": "goldenpaths.composition.krateo.io is forbidden: user not authorized to list in the namespace \"demo-system\"",
      "reason": "Forbidden",
      "status": "Failure"
    }
  ]
}
```

`viewer` may read the RESTAction, but not list the games. A user needs both:

- `get` on the RESTAction
- the permission for each call it makes. [Test a RESTAction](./advanced/test-a-restaction.md#list-the-permissions-it-needs) shows how to list them.

`TOKEN=$VIEWER` in front of `run` counts for that one command. Without it, `run` uses the token of `admin` again.

## List what the user may see: userAccessFilter

Kubernetes answers a list with everything or with an error. A user who may read the games of one namespace gets `Forbidden` for a list of all namespaces, not a shorter list.

With `userAccessFilter`, snowplow makes the list with its own account, and then keeps only the items that the user may see. To try it, create a game in a new namespace, `team-a`, and let `viewer` read the games there:

```sh
kubectl create namespace team-a
kubectl apply -f - <<'EOF'
apiVersion: composition.krateo.io/v1-2-0
kind: GoldenPath
metadata:
  name: team-a-game
  namespace: team-a
spec: {}
EOF
kubectl -n team-a create role game-reader --verb=get,list --resource=goldenpaths.composition.krateo.io
kubectl -n team-a create rolebinding game-reader --role=game-reader --group=viewers
```

This RESTAction lists the games of all namespaces, and keeps those that the user may `get`:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: my-games
  namespace: demo-system
spec:
  api:
    - name: games
      path: /apis/composition.krateo.io/v1-2-0/goldenpaths
      userAccessFilter:
        verb: get
        group: composition.krateo.io
        resource: goldenpaths
      filter: "[.games.items[] | {namespace: .metadata.namespace, name: .metadata.name}]"
EOF
TOKEN=$VIEWER run my-games
```

```
{
  "games": [
    {
      "name": "team-a-game",
      "namespace": "team-a"
    }
  ]
}
```

`run my-games` returns all three games, because `admin` may see them all.

The check compares each item with the user's RBAC rules, before the call's `filter`. It works only for calls that read. If the user can make the list without it, leave it out.

[Fields of a RESTAction](./restaction-fields.md#useraccessfilter) lists its other settings, such as a check by name.

## Use a fixed account

An [endpoint](./call-an-external-api.md) can also point to the Kubernetes API, with the token of a ServiceAccount. The call then runs as that ServiceAccount, whoever is signed in.

:::warning[This bypasses the user's permissions]
Every user who may read the RESTAction gets what the ServiceAccount may see, whatever their own Kubernetes permissions are. It can be used for data that all of these users are meant to see, such as a count of objects.
:::

<details>
<summary>Example: show everyone how many games there are</summary>

Create a ServiceAccount that may list the games, with a token:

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

Create the endpoint from the token. Kubernetes stores the certificate as base64 text, the form that the endpoint needs, so only the token is decoded:

```sh
kubectl -n demo-system create secret generic game-counter-endpoint \
  --from-literal=server-url=https://kubernetes.default.svc \
  --from-literal=token=$(kubectl -n demo-system get secret game-counter-token -o jsonpath='{.data.token}' | base64 -d) \
  --from-literal=certificate-authority-data=$(kubectl -n demo-system get secret game-counter-token -o jsonpath='{.data.ca\.crt}')
```

Name it in the call, and run the RESTAction as `viewer`:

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
      endpointRef:
        name: game-counter-endpoint
        namespace: demo-system
      path: /apis/composition.krateo.io/v1-2-0/namespaces/demo-system/goldenpaths
      filter: ".count.items | length"
EOF
TOKEN=$VIEWER run game-count
```

```
{
  "count": 2
}
```

`viewer` may not list these games, but gets their number.

</details>

## Next steps

- [Use the user's identity](./advanced/use-the-users-identity.md): ask what the user may do, or find data that belongs to them
- [Fields of a RESTAction](./restaction-fields.md)
