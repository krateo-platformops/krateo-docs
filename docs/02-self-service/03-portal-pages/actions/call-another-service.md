---
title: Call another service
description: A button that changes something in a service outside the Kubernetes API, with the token of the user.
sidebar_position: 11
type: how-to
---

A `rest` action always goes to the Kubernetes API. A `service` action goes to another HTTP service of your platform, together with the token of the signed-in user.

The example uses the button on the [demo page](./index.md#set-up-the-demo-page). It opens a ticket in a ticket service, so you need a service of your own to run it.

## Allow the service

The portal sends the user's token only to services that the administrator has listed. The service must be reachable under the same address as the portal, for example through a second path of the same Ingress. Add it to the values of the [installer](../../../08-administration/change-a-component-s-values-safely.md), with its name and the prefix of its paths:

```yaml
componentValues:
  frontend:
    config:
      SERVICE_ACTIONS: '{"tickets": {"prefix": "/ticket-service/v1"}}'
```

## Call it with a button

This button sends a request to the service `tickets`:

```sh
kubectl apply -f - <<'EOF'
apiVersion: widgets.templates.krateo.io/v1beta1
kind: Button
metadata:
  name: demo-button
  namespace: action-demo
spec:
  widgetData:
    label: Report a problem
    icon: fa-ticket
    clickActionId: report
    actions:
      service:
        - id: report
          type: service
          service: tickets
          method: POST
          path: /tickets
          payloadToOverride:
            - {name: title, value: The shop is slow}
          confirmation:
            title: Open a ticket?
            message: The platform team is notified at once.
            okLabel: Open the ticket
          successMessage: ${ "Ticket " + .response.id + " is open." }
EOF
```

Reload the portal and click **Report a problem**:

![A dialog that asks to open a ticket, with the buttons Cancel and Open the ticket](./img/service.png)

Click **Open the ticket**. The portal sends a `POST` request to `/ticket-service/v1/tickets`. If the service answers with the `id` of the ticket, such as `4711`, the message is **Ticket 4711 is open.**

- `service` is the name from `SERVICE_ACTIONS`. If the service isn't listed there, the button is disabled.
- `method` is `POST`, `PUT`, `PATCH` or `DELETE`.
- `path` is the part of the address after the prefix. In a table or a form, it can contain a value, such as `/tickets/${id}`.
- `payloadToOverride` builds the content of the request, field by field.
- Expressions in `successMessage` read the answer of the service under `.response`.

The service has to check the token itself, and decide what the user may do. The [frontend](/components/self-service/frontend) can also ask the user for a second factor before the request.
