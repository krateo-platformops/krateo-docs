---
title: Support and service desk
description: Let people raise support requests in the portal, file them in your Zendesk account, and follow the answers without leaving Krateo.
sidebar_position: 3
type: how-to
capability: '2.2'
---

With the service desk, people ask for help where they work: in the portal. Krateo files each request in your Zendesk account. The support team answers there, and the person reads the answer in the portal.

```mermaid
flowchart LR
  P[Person in the portal] -->|raises a request| R[ZendeskRequest in the cluster]
  R -->|files it once| Z[Your Zendesk account]
  Z -->|number, status, replies| R
```

Zendesk is the only ticket system that Krateo brings a connection for. For another one with a REST API, you can [build a provider](./build-a-provider-in-15-minutes.md), but the portal page works only with Zendesk.

## What to know first

- **All requests of an organization come from one Zendesk user**, its support contact. Krateo doesn't send Zendesk the name of the person who raised the request; the portal shows it. Whatever the person writes in the text does reach Zendesk.
- **People see the requests of the namespaces they may read**, not only their own.
- **A request can't be changed or withdrawn from Krateo.** If you delete it in the cluster, it stays in Zendesk.
- **Answers appear after some minutes**, because Krateo asks Zendesk at intervals.

## 1. Prepare Zendesk

You need administrator rights in Zendesk for this part.

1. Create these two ticket fields, and let end users see and edit both:

   | Field | Type | What Krateo writes into it |
   |---|---|---|
   | Krateo reference | Text | The name of the request in the cluster. Krateo finds the ticket by it |
   | Request kind | Drop-down | The tag `request_kind_bug` or `request_kind_feature` |

2. Let end users edit the field **Priority**, too. The portal asks for a priority, and Zendesk drops it otherwise.
3. Add both new fields to a ticket form that end users can see.
4. Write down the numbers (IDs) of the two fields and of the form.
5. Create an OAuth client of the kind **public**. Sign in with it as the support contact, with the scope `requests:read requests:write`. You get an access token and a refresh token. Zendesk's guide [Using OAuth authentication with your application](https://support.zendesk.com/hc/en-us/articles/4408845965210) describes this as the authorization code flow.

Use a normal end user as the support contact, not an agent or an administrator. Then the token reaches only this user's own requests.

:::warning[Use your own numbers]
Krateo has numbers preset that belong to another Zendesk account. If you leave one out, Krateo sends the preset one. Zendesk then drops the value without an error, and Krateo can't find its own ticket again.
:::

## 2. Store the token

Create a namespace for the organization's requests. In this example the organization is called `acme`:

```sh
kubectl create namespace zendesk-acme
```

Store both tokens. After the first command, enter the two lines `access_token=…` and `refresh_token=…`, then press Enter and Ctrl-D:

```sh
kubectl create secret generic zendesk-request-token -n zendesk-acme --from-env-file=/dev/stdin
kubectl label secret zendesk-request-token -n zendesk-acme external-secrets.io/type=webhook
```

The label allows the External Secrets operator to renew the token. The operator comes with the service desk.

## 3. Switch the service desk on

You need installer 0.3.1077 or later. Add this to your values file, with your own address and numbers. If a key is already there, such as `componentValues`, add only the lines below it:

```yaml title="krateo-values.yaml"
features:
  serviceDesk: true
valuesOwnedFeatures:
  - serviceDesk
componentValues:
  zendesk-kog:
    zendesk:
      baseUrl: https://your-company.zendesk.com
    restDefinitions:
      request:
        referenceFieldId: 1001
        ticketFormId: 1003
        requestKind:
          fieldId: 1002
      conversation:
        enabled: true
      reply:
        enabled: true
  zendesk-organisations:
    zendesk:
      baseUrl: https://your-company.zendesk.com
    organisations:
      - name: acme
        namespace: zendesk-acme
        tokenSecretRef:
          name: zendesk-request-token
          key: access_token
        requesterGroups: [admins]
        conversation: true
        reply: true
        tokenRotation: true
        oauthClientId: your-public-client
  service-desk-page:
    readerGroups: [admins]
```

| Setting | What it decides |
|---|---|
| `referenceFieldId`, `requestKind.fieldId`, `ticketFormId` | The numbers from step 1 |
| `conversation`, `reply` | Whether people can read answers in the portal and reply to them. Each has to be on in both places |
| `requesterGroups` | Who may raise and read this organization's requests |
| `readerGroups` | Who sees the page **Service desk** in the menu |
| `tokenRotation`, `oauthClientId` | Renews the token by itself. Zendesk's first token is valid for only 30 minutes. The first renewal asks for a token that is valid for 48 hours, and Krateo then renews it once a day. So leave this on |

Apply the file with the version you already run:

```sh
VERSION=$(helm list -n krateo-system -f '^installer$' -o json | sed -E 's/.*"chart":"installer-([^"]+)".*/\1/')
helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
  --version $VERSION --namespace krateo-system --timeout 30m \
  -f krateo-values.yaml
```

If an address is missing, this report names the setting:

```sh
kubectl get configmap krateo-withheld-report -n krateo-system -o yaml
```

## 4. Raise a request

1. In the portal, open **Service desk** and select **Raise a request**.
2. Choose the type and the priority, and describe what happened. Check the text for passwords before you send it.
3. Select **Raise a request** and confirm.

The page of the request shows the number of the ticket once Zendesk has it. With `kubectl` you see the same:

```sh
kubectl get zendeskrequests -n zendesk-acme \
  -o custom-columns='NAME:.metadata.name,TICKET:.status.id,STATUS:.status.status'
```

To read the answers, open the request, select **Show replies** and confirm. You do this once for each request. With **Reply** you send an answer of your own.

## If a request isn't filed

Ask Krateo for the reason:

```sh
kubectl describe zendeskrequests -n zendesk-acme
```

The most likely causes are a token that has expired and a field that end users can't edit in Zendesk. Repair the cause, and Krateo tries again by itself.

## What we tested

We tested these steps with a simulated Zendesk that answers as Zendesk documents it: raising a request, reading an answer, replying, and deleting the request in the cluster. Not tested: a real Zendesk account, the renewal of the token, and how long later answers take.

## Components

- [Zendesk provider](/components/clouds/zendesk): files the requests and reads the answers
- [Portal](/components/self-service/portal): brings the page
