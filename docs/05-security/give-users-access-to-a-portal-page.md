---
title: Give users access to a portal page
description: Let a group of users open a portal page that you built, with the page, its widgets and its data.
sidebar_label: Give users access to a portal page (NOT REVIEWED)
sidebar_position: 13
type: how-to
status: draft
---

:::danger[NOT REVIEWED YET]
This page is a candidate. Nobody has reviewed its text, so don't rely on it yet.
:::

The portal shows a user only what Kubernetes RBAC lets that user read. An administrator sees every page, but any other group of users needs access to a page that you built. This guide gives the group `devs` access to the notice board from [Build a portal page](../02-self-service/03-portal-pages/build-a-portal-page.md).

The group needs access to three things:

| What | Where | Why |
|---|---|---|
| The frame of the portal, such as the sidebar and the header | `krateo-system` | Without it, the portal says that it **isn't open to your account yet** |
| The widgets and RESTActions of the page | `notice-board` | To see the page and its entry in the sidebar |
| The data that the RESTActions read | `notice-board`, where the ConfigMaps are | A RESTAction reads it with the user's permissions |

## Open the portal for the group

You do this once for each group, not for each page. Follow the steps 1 and 2 of [Add people and groups](./add-people-and-groups.md): they create the user `robin` in the group `devs`, and open the portal for the group.

## Give the group the page and its data

```sh
kubectl apply -f - <<'EOF'
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: notice-board-reader
  namespace: notice-board
rules:
- apiGroups: ["widgets.templates.krateo.io"]
  resources: ["*"]
  verbs: ["get", "list"]
- apiGroups: ["templates.krateo.io"]
  resources: ["restactions"]
  verbs: ["get"]
- apiGroups: [""]
  resources: ["configmaps"]
  verbs: ["get", "list"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: notice-board-reader
  namespace: notice-board
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: notice-board-reader
subjects:
- apiGroup: rbac.authorization.k8s.io
  kind: Group
  name: devs
EOF
```

## Check it

Ask Kubernetes what the group may do:

```sh
kubectl auth can-i list configmaps -n notice-board --as robin --as-group devs
```

The answer is `yes`. Then open the portal in a private window and sign in as `robin`. **Notices** is in the sidebar, and the table shows the notices.

If you also [added a form](../02-self-service/03-portal-pages/add-a-form.md) to the page, the user can open it, but **Submit** shows **Action not permitted**, because the group may only read ConfigMaps. To let the group add notices, add `create` to the verbs of the last rule.
