---
title: Use the user's identity
description: Ask what the signed-in user may do, find data by their name, or send their token to a service.
sidebar_position: 1
type: how-to
---

Calls to the Kubernetes API already use the permissions of the user who is signed in. Three fields give a page more of that user's identity:

| Field | What the page gets |
|---|---|
| `access`, on a call | An answer to "may this user do this?", for example to disable a button |
| `identityContext`, on a widget | The user's name and groups, for example to find their settings |
| `exportJwt`, on a call | The user's token, sent to another service |

The examples use the `run` command from [Write a RESTAction](../write-a-restaction.md#before-you-start), and the user `viewer`, its token in `VIEWER` and the namespace `team-a` from [Who sees what](../who-sees-what.md#run-a-restaction-as-another-user).

## Ask what the user may do: access

An entry with `access` makes no call. It asks whether the user has a permission, so that a page can disable a button instead of letting the user click it and fail:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: game-permissions
  namespace: demo-system
spec:
  api:
    - name: canList
      access:
        verb: list
        group: composition.krateo.io
        resource: goldenpaths
        namespace: team-a
      filter: ".canList[0].allowed"
    - name: canDelete
      access:
        verb: delete
        group: composition.krateo.io
        resource: goldenpaths
        namespace: team-a
        name: team-a-game
      filter: ".canDelete[0].allowed"
EOF
TOKEN=$VIEWER run game-permissions
```

```
{
  "canDelete": false,
  "canList": true
}
```

`viewer` may list the games of `team-a`, but not delete `team-a-game`. For `admin`, both are `true`.

Without a filter, the result is a list, with the question and `allowed` in each item. Every field can be a `${ }` expression. With an [iterator](../chain-calls.md#run-a-call-once-for-each-item) it asks one question for each item, such as whether the user may delete each row of a table.

The answer is there to help the page. It doesn't protect anything: Kubernetes checks the permission again when the user clicks.

## Find data by the user's name: identityContext

Some data belongs to one user, such as their settings. A widget with `identityContext` passes the user's name, their groups or both to its RESTAction, as `.username` and `.groups`. They come from the user's token, so the browser can't change them.

This example keeps each user's theme in a ConfigMap with their name. Create the one of `admin`, a RESTAction that reads the ConfigMap of the current user, and a `Paragraph` that shows the theme. The role lets `viewer` read the `Paragraph`:

```sh
kubectl -n demo-system create configmap settings-admin --from-literal=theme=dark

kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: my-settings
  namespace: demo-system
spec:
  api:
    - name: settings
      path: ${ "/api/v1/namespaces/demo-system/configmaps/settings-" + .username }
  filter: '{username, theme: (.settings.data.theme // "light")}'
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Paragraph
metadata:
  name: my-settings
  namespace: demo-system
spec:
  identityContext: [username]
  apiRef:
    name: my-settings
    namespace: demo-system
  widgetData:
    text: ""
  widgetDataTemplate:
    - forPath: text
      expression: ${ .username + " uses the " + .theme + " theme" }
EOF

kubectl -n demo-system create role paragraph-reader --verb=get --resource=paragraphs.widgets.templates.krateo.io
kubectl -n demo-system create rolebinding paragraph-reader --role=paragraph-reader --group=viewers
```

Ask snowplow for the widget, as each of the two users:

```sh
curl -s -G http://localhost:31002/call -H "Authorization: Bearer $TOKEN" \
  -d apiVersion=widgets.templates.krateo.io/v1beta1 -d resource=paragraphs \
  -d namespace=demo-system -d name=my-settings | jq .status.widgetData.text
curl -s -G http://localhost:31002/call -H "Authorization: Bearer $VIEWER" \
  -d apiVersion=widgets.templates.krateo.io/v1beta1 -d resource=paragraphs \
  -d namespace=demo-system -d name=my-settings | jq .status.widgetData.text
```

```
"admin uses the dark theme"
"viewer uses the light theme"
```

`viewer` has no settings, so the filter uses its default, `light`.

:::warning[Use the name to find data, not to protect it]
A user can also call the RESTAction directly, without the widget, and send any name as an [extra](../pass-values-to-a-restaction.md). Here that does no harm: the call runs as `viewer`, and Kubernetes doesn't let `viewer` read the ConfigMap of `admin`. Calls with an `endpointRef` or a `userAccessFilter` don't run as the user, so don't choose the data by name there.
:::

A user's name isn't always a valid name for a Kubernetes object. An email address, for example, isn't. Turn it into one with `sha256`, a [function that snowplow adds to jq](./jq-functions.md): `"settings-" + (.username | sha256 | .[0:16])`.

## Send the user's token: exportJwt

With `exportJwt: true`, a call to an [endpoint](../call-an-external-api.md) carries the Krateo token of the signed-in user, instead of the endpoint's credentials. That way it can call snowplow at any of its addresses, here the IP address of its Service:

```sh
kubectl -n demo-system create secret generic snowplow-by-ip \
  --from-literal=server-url=http://$(kubectl -n krateo-system get service snowplow -o jsonpath='{.spec.clusterIP}'):8081

kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: games-by-ip
  namespace: demo-system
spec:
  api:
    - name: games
      endpointRef:
        name: snowplow-by-ip
        namespace: demo-system
      exportJwt: true
      path: /call?apiVersion=templates.krateo.io/v1&resource=restactions&namespace=demo-system&name=games
      filter: .games.status.games
EOF
run games-by-ip
```

```
{
  "games": [
    "my-game",
    "second-game"
  ]
}
```

To run another RESTAction, you don't need this: [`resolve: true`](../chain-calls.md#run-another-restaction) gives the same result without an endpoint.
