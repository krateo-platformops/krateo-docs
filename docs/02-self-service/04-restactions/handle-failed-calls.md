---
title: Handle failed calls
description: What a RESTAction returns when one of its calls fails, and how to show the rest of the page anyway.
sidebar_position: 5
type: how-to
---

A failed call doesn't stop the others, so a page can still show what they returned. The error is part of the result, and you decide what the page does with it.

The examples use the `run` command and the two games from [Write a RESTAction](./write-a-restaction.md#before-you-start).

## Find the error in the result

This RESTAction reads the games, and a ConfigMap that doesn't exist:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: games-and-settings
  namespace: demo-system
spec:
  api:
    - name: games
      path: /apis/composition.krateo.io/v1-2-0/namespaces/demo-system/goldenpaths
      filter: "[.games.items[].metadata.name]"
    - name: settings
      path: /api/v1/namespaces/demo-system/configmaps/game-settings
      errorKey: settingsError
EOF
run games-and-settings
```

```
{
  "games": [
    "my-game",
    "second-game"
  ],
  "settingsError": [
    {
      "apiVersion": "v1",
      "code": 404,
      "kind": "Status",
      "message": "configmaps \"game-settings\" not found",
      "reason": "NotFound",
      "status": "Failure"
    }
  ]
}
```

The games are there. The failed call has no result, and its error is under the name in `errorKey`. Without an `errorKey`, it's under `error`. Give each call its own, so that you can tell which one failed.

## Use a default instead

A final filter has to work without the result of the failed call. With `//`, it uses a default:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: theme
  namespace: demo-system
spec:
  api:
    - name: settings
      path: /api/v1/namespaces/demo-system/configmaps/game-settings
      errorKey: settingsError
  filter: '{theme: (.settings.data.theme // "light"), problem: .settingsError[0].message}'
EOF
run theme
```

```
{
  "problem": "configmaps \"game-settings\" not found",
  "theme": "light"
}
```

If the missing data matters, show the error on the page, as `problem` allows here. Otherwise users take an empty list for "there is nothing", when in truth it couldn't be read.

## When the whole RESTAction fails

If a call failed, and the final filter then fails too or returns nothing, there is no result. The answer is the error of the failed call. This filter has no default, and `ascii_upcase` can't work with a missing value:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: theme-required
  namespace: demo-system
spec:
  api:
    - name: settings
      path: /api/v1/namespaces/demo-system/configmaps/game-settings
  filter: "{theme: (.settings.data.theme | ascii_upcase)}"
EOF
```

`run` would print only `"Failure"`. To see the whole answer, with its status code and headers, call snowplow with `curl -i`:

```sh
curl -s -i -G http://localhost:31002/call -H "Authorization: Bearer $TOKEN" \
  -d apiVersion=templates.krateo.io/v1 -d resource=restactions \
  -d namespace=demo-system -d name=theme-required
```

These are the lines that matter:

```
HTTP/1.1 404 Not Found
X-Snowplow-Stage-Outcomes: [{"name":"settings","ok":false,"reason":"NotFound"}]

{"kind":"Status","apiVersion":"v1","status":"Failure","message":"restaction demo-system/theme-required stage \"settings\" failed: configmaps \"game-settings\" not found","reason":"NotFound","code":404}
```

Every answer has the header `X-Snowplow-Stage-Outcomes`. It lists the calls that failed, which snowplow calls stages, and is `[]` when there are none. Check it when a script calls a RESTAction, because the status code is `200` whenever there is a result, even if a call failed.

## continueOnError

A failed call never stops the others, with or without `continueOnError: true`. The field says that the RESTAction can do without this call, and it matters in two cases only:

- **The final filter fails or returns nothing.** The answer is then no longer the error of this call. It's what happened to the filter: the code `500` if it failed, or an empty result.
- **The call writes** (`POST`, `PUT`, `PATCH` or `DELETE`). It normally isn't sent when the call in its `dependsOn` failed. With `continueOnError: true` on the writing call, it's sent anyway.

## Next steps

- [Who sees what](./who-sees-what.md)
