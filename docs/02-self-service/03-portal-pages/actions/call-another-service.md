---
title: Call another service
description: A button that changes something in a service outside the Kubernetes API, with the token of the user.
sidebar_position: 10
type: how-to
---

A `rest` action always goes to the Kubernetes API. A `service` action goes to another HTTP service of your platform, together with the token of the signed-in user. This button opens a ticket in a ticket service:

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

- `service` is a name, not an address: the administrator decides which services the portal may send the token to.
- `method` is `POST`, `PUT`, `PATCH` or `DELETE`.
- `path` is the part of the address after the prefix of the service. In a table or a form, it can contain a value, such as `/tickets/${id}`.
- `payloadToOverride` builds the content of the request, field by field.
- Expressions in `successMessage` read the answer of the service under `.response`.

On the [demo page](./index.md#set-up-the-demo-page), the button is disabled until the service is set up.

## Set up the service

The service must be reachable under the same address as the portal, for example through a second path of the same Ingress. Add it to the values of the [installer](../../../08-administration/change-a-component-s-values-safely.md), with its name and the prefix of its paths:

```yaml
componentValues:
  frontend:
    config:
      SERVICE_ACTIONS: '{"tickets": {"prefix": "/ticket-service/v1"}}'
```

After a reload of the portal, the button works. With this prefix, it sends its request to `/ticket-service/v1/tickets`:

![A dialog that asks to open a ticket, with the buttons Cancel and Open the ticket](./img/service.png)

The service has to check the token itself, and decide what the user may do. The [frontend](/components/self-service/frontend) can also ask the user for a second factor before the request.
