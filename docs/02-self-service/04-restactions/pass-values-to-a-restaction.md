---
title: Pass values to a RESTAction
description: Give a RESTAction inputs, such as the name of the row a user clicked, and return a long list page by page.
sidebar_position: 4
type: how-to
---

Think of a RESTAction as a function in a programming language. Often it needs parameters, such as the name of the row that a user clicked. These parameters are called **extras**.

The examples use the `run` command and the two games from [Write a RESTAction](./write-a-restaction.md#before-you-start).

## Use a value

This RESTAction returns one game. Its `path` ends with the extra `name`:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: game
  namespace: demo-system
spec:
  api:
    - name: game
      path: >-
        ${ "/apis/composition.krateo.io/v1-2-0/namespaces/demo-system/goldenpaths/"
        + (.name // "my-game") }
      filter: "{name: .game.metadata.name, company: .game.spec.company.name}"
  filter: .game
EOF
```

`run` sends no extras. To send them, add `extras` to the call that `run` makes, as a JSON object:

```sh
curl -s -G http://localhost:31002/call -H "Authorization: Bearer $TOKEN" \
  -d apiVersion=templates.krateo.io/v1 -d resource=restactions \
  -d namespace=demo-system -d name=game \
  --data-urlencode 'extras={"name": "second-game"}' | jq .status
```

```
{
  "company": "Sunny Feet",
  "name": "second-game"
}
```

`.name // "my-game"` gives the extra a default, so `run game` returns `my-game`. Always set a default: snowplow also runs RESTActions ahead of time, without any extras, to have the results ready.

Where you read an extra decides how you write it:

| Where | How |
|---|---|
| In a `${ }` expression, such as in `path` | `.name` |
| In the `filter` of a call | `.extras.name` |
| In the final `filter` | `.name` |

An extra can't have the same name as a call. Snowplow refuses it, because it could replace the call's result.

## Send values from a page

In the portal, you don't write the `extras` yourself. A page with the path `/games/{name}` sends `name` with the value from its address, and each widget lists the extras that it uses in `keyExtras`. [Build a portal page](../03-portal-pages/build-a-portal-page.md#4-give-each-notice-its-own-page) has an example.

## Which values fit into a path

A value in a path fills **exactly one part of it**, between two slashes. If the value contains a `/` or is empty, snowplow doesn't make the call, and the call fails with the reason `InvalidPath`.

This keeps a user from reaching something else through the page's address. Take a path that ends with a name from the address:

```yaml
path: ${ "/api/v1/namespaces/demo-system/configmaps/" + .name }
```

- With the name `x/../../secrets/admin-password`, the path would lead to a Secret.
- With an empty name, it would list every ConfigMap in the namespace.

The rule covers values from other calls too. The text that you write in quotes can contain slashes, so write them there.

## Return a long list page by page

A caller can ask for one page of a list with `page` and `perPage`. The RESTAction then finds three numbers under `.slice`: `page`, `perPage` and `offset`, the number of items before this page. The final filter picks the items, and says in `slice.continue` whether there are more:

```sh
kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: games-by-page
  namespace: demo-system
spec:
  api:
    - name: games
      path: /apis/composition.krateo.io/v1-2-0/namespaces/demo-system/goldenpaths
      filter: "[.games.items[].metadata.name]"
  filter: >-
    if .slice then
      (.slice.offset + .slice.perPage) as $end
      | {items: .games[.slice.offset:$end], slice: {continue: ($end < (.games | length))}}
    else
      {items: .games}
    end
EOF
curl -s -G http://localhost:31002/call -H "Authorization: Bearer $TOKEN" \
  -d apiVersion=templates.krateo.io/v1 -d resource=restactions \
  -d namespace=demo-system -d name=games-by-page \
  -d page=1 -d perPage=1 | jq .status
```

```
{
  "items": [
    "my-game"
  ],
  "slice": {
    "continue": true
  }
}
```

Without `page` and `perPage` there is no `.slice`, and the filter returns the whole list.

Some APIs return a token for the next page instead of counting pages. Return that token as `slice.cursor` instead of `slice.continue`: there are more items as long as it isn't empty.

## Next steps

- [Handle failed calls](./handle-failed-calls.md)
