---
title: Caching
description: Which results snowplow keeps, which it never keeps, and how to keep external data for a short time.
sidebar_position: 4
type: how-to
---

Snowplow keeps the results of RESTActions in a cache, so that pages open quickly. When something in the cluster changes, it refreshes the results that depend on it. You don't have to manage the cache.

**Users with different permissions don't share results.** Users who have access through the same RBAC binding, such as the members of one group, do. The result of a RESTAction with a [`userAccessFilter`](../who-sees-what.md#list-what-the-user-may-see-useraccessfilter), and that of a widget with an [`identityContext`](./use-the-users-identity.md#find-data-by-the-users-name-identitycontext), is kept for each user separately.

Two kinds of results are never kept:

- **errors**
- **results that contain data from an external API**, because snowplow can't know when that data changes. Each time a user opens the page, the RESTAction calls the API again.

## Keep external data for a short time

For external data that changes slowly, such as a list of versions, a widget can allow snowplow to keep the result. The annotation `krateo.io/external-cache-ttl-seconds` says for how many seconds, at most 120.

To see the effect, this RESTAction gets a random ID from [httpbin.org](https://httpbin.org), a new one with each call. The `Paragraph` keeps it for a minute:

```sh
kubectl -n demo-system create secret generic httpbin-public \
  --from-literal=server-url=https://httpbin.org

kubectl apply -f - <<'EOF'
apiVersion: templates.krateo.io/v1
kind: RESTAction
metadata:
  name: random-id
  namespace: demo-system
spec:
  api:
    - name: id
      endpointRef:
        name: httpbin-public
        namespace: demo-system
      path: /uuid
      filter: .id.uuid
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Paragraph
metadata:
  name: random-id
  namespace: demo-system
  annotations:
    krateo.io/external-cache-ttl-seconds: "60"
spec:
  apiRef:
    name: random-id
    namespace: demo-system
  widgetData:
    text: ""
  widgetDataTemplate:
    - forPath: text
      expression: ${ .id }
EOF
```

Run the RESTAction twice, with the `run` command from [Write a RESTAction](../write-a-restaction.md#before-you-start). Each call returns another ID:

```sh
run random-id
run random-id
```

Now ask for the widget twice. Within a minute, both calls return the same ID:

```sh
curl -s -G http://localhost:31002/call -H "Authorization: Bearer $TOKEN" \
  -d apiVersion=widgets.templates.krateo.io/v1beta1 -d resource=paragraphs \
  -d namespace=demo-system -d name=random-id | jq .status.widgetData.text
curl -s -G http://localhost:31002/call -H "Authorization: Bearer $TOKEN" \
  -d apiVersion=widgets.templates.krateo.io/v1beta1 -d resource=paragraphs \
  -d namespace=demo-system -d name=random-id | jq .status.widgetData.text
```

The annotation has no effect if a call uses [`exportJwt`](./use-the-users-identity.md#send-the-users-token-exportjwt), because the data can then differ from user to user.

[How snowplow serves the portal](../../05-under-the-hood/how-snowplow-serves-the-portal.md#the-cache) describes the cache in detail.
