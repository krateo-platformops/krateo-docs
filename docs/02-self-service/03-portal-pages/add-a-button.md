---
title: Add a button
description: Change a resource with a button on its page, and show the change.
sidebar_position: 6
type: how-to
---

A button runs an action, like the form in [Add a form](./add-a-form.md). Use it for a change that needs no values from the user.

The examples continue the notice board, with the page from [Give each row its own page](./give-each-row-its-own-page.md).

## Change a resource

This button marks a notice as important. It's on the page of the notice, next to the heading:

```sh {44-45,51-53,55-61}
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: notice-important
  namespace: notice-board
spec:
  keyExtras: [name]
  widgetData:
    label: Mark as important
    icon: fa-flag
    clickActionId: mark
    actions:
      rest:
        - id: mark
          type: rest
          headers: []
          resourceRefId: notice
          payload:
            data:
              priority: high
          successMessage: The notice is marked as important.
  resourcesRefsTemplate:
    - template:
        id: notice
        apiVersion: v1
        resource: configmaps
        name: ${ .name }
        namespace: notice-board
        verb: PATCH
---
apiVersion: widgets.templates.krateo.io/v1beta1
kind: PageHeader
metadata:
  name: notice-header
  namespace: notice-board
spec:
  keyExtras: [name]
  apiRef:
    name: notice
    namespace: notice-board
  widgetData:
    title: Notice
    items:
      - resourceRefId: important
  widgetDataTemplate:
    - forPath: title
      expression: ${ .notice.text }
    - forPath: subtitle
      expression: ${ "From " + .notice.from }
    - forPath: tags
      expression: >
        ${ if .notice.priority == "high" then [{label: "Important", color: "red"}] else [] end }
  resourcesRefs:
    items:
      - id: important
        apiVersion: widgets.templates.krateo.io/v1beta1
        resource: buttons
        name: notice-important
        namespace: notice-board
        verb: GET
EOF
```

Open a notice, click **Mark as important** and confirm. The heading gets a red label, without a reload:

![The page of a notice with the red label Important and the button Mark as important](./img/notice-important.png)

1. The button is the same on every notice, but it changes another ConfigMap on each. `resourcesRefsTemplate` therefore builds the entry of `resourcesRefs` from an expression: `.name` is the parameter of the page.
2. The verb `PATCH` changes only the fields in `payload`. The ConfigMap keeps its text and its author.
3. The page updates, and the expression for `tags` now finds the priority `high`.

## Next steps

- [Add a menu to each row](./add-a-menu-to-each-row.md)
- [Button](./widgets/05-actions/button.md): every field of the widget
