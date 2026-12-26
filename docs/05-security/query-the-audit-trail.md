---
title: Query the audit trail
description: See what Krateo records, search the records on the Audit page, and query them with SQL.
sidebar_position: 12
type: how-to
---

The audit trail tells you who changed what through Krateo, when, and with which result. You can search it in the portal, or query it in the database.

## Before you start

- You need Krateo with its observability components, as in the [quickstart](../01-get-started/quickstart.md).
- For the setting and the queries you need `kubectl` and `helm`, with administrator rights in Krateo's namespace, `krateo-system`.

## What is recorded

The trail holds sign-ins, and changes and exports that people make in the portal. You don't have to set anything for this. It needs the Audit page and the observability components, which are part of the default installation.

This is the default from installer 0.3.1080 on. If you upgrade from an earlier version, the records of portal changes start with the upgrade, unless you had already switched them on. Earlier changes aren't added.

To switch the records of portal changes off, add this to the values file of your installation. Keep the quotes, or the installer refuses the value:

```yaml title="krateo-values.yaml"
componentValues:
  snowplow:
    env:
      OTEL_LOGS_ENABLED: "false"
```

If the file already has `componentValues`, add only the lines below it. Then apply the file, with the version you have installed:

```sh
VERSION=$(helm list -n krateo-system -f '^installer$' -o json | sed -E 's/.*"chart":"installer-([^"]+)".*/\1/')
helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
  --version "$VERSION" --namespace krateo-system \
  -f krateo-values.yaml --timeout 30m
```

An upgrade doesn't change a value that you have set. To see which one applies, run this command. It can take a minute until it shows a change:

```sh
kubectl get configmap snowplow -n krateo-system \
  -o jsonpath='{.data.OTEL_LOGS_ENABLED}{"\n"}'
```

## Search in the portal

Open **Audit** in the menu, under **Observability**. Choose a time range of up to 30 days, and filter by namespace, user or result. To search for a name, type it and press Enter.

**View record** shows the details of one record. **Open trace** shows what happened inside the platform during that request, as long as the trace is kept.

You see the records of the namespaces where you may `list` the resource `auditrecords` in the API group `audit.krateo.io`. If you have that right nowhere, the page says so.

## Query the database

The records are in the table `krateo_audit` in ClickHouse. Define the command `ask` from [Query the data](../06-operations/observability-data-model.md#query-the-data), and note the warning there: the account `analyst` reads the records of all namespaces. It can only read, and a query stops after 30 seconds, so always give a time range.

The names of the table and the keys can change with a new version of Krateo; the release notes say so. For regular use, take the Audit page.

The details of a record are in the column `LogAttributes`:

| Key | What it holds |
|---|---|
| `user.name` | Who did it. Empty if a sign-in was refused |
| `krateo.audit.affected_user.name` | The account a sign-in was tried with, if it's known |
| `krateo.audit.verb` | What was done, such as `create`, `patch` or `delete` |
| `k8s.namespace.name`, `k8s.resource.resource`, `k8s.resource.name` | The object |
| `outcome` | The result: `success`, `failure` or `denied` |
| `http.response.status_code` | The code of the answer, such as `200` or `403` |
| `krateo.audit.dry_run` | `true` for a trial run that changed nothing |
| `krateo.audit.denial_reason` | Why a sign-in was refused |
| `krateo.request.uri` | The path that was called |

If Kubernetes refuses a change, for example because the person lacks the right, the result is `failure` with the code `403`. `denied` means that Krateo itself refused. To find refused changes, search for both.

One click can leave several records. If a change needs a second sign-in step, for example, the first attempt is a `failure` and the second one a `success`.

Who changed a composition in the last 7 days, without failed attempts and trial runs:

```sh
ask "
  SELECT Timestamp,
    LogAttributes['user.name'] AS user,
    LogAttributes['krateo.audit.verb'] AS verb
  FROM krateo_audit
  WHERE Timestamp > now() - INTERVAL 7 DAY
    AND LogAttributes['k8s.namespace.name'] = 'demo-system'
    AND LogAttributes['k8s.resource.name'] = 'my-game'
    AND LogAttributes['outcome'] = 'success'
    AND LogAttributes['krateo.audit.dry_run'] != 'true'
  ORDER BY Timestamp DESC LIMIT 50
  FORMAT PrettyCompact"
```

Which sign-ins were refused in the last day:

```sh
ask "
  SELECT Timestamp,
    LogAttributes['krateo.audit.affected_user.name'] AS account,
    LogAttributes['krateo.audit.denial_reason'] AS reason
  FROM krateo_audit
  WHERE Timestamp > now() - INTERVAL 1 DAY
    AND startsWith(LogAttributes['krateo.action'], 'authn.login')
    AND LogAttributes['outcome'] = 'denied'
  ORDER BY Timestamp DESC LIMIT 50
  FORMAT PrettyCompact"
```

To save the result as a file, replace `PrettyCompact` with `CSVWithNames` and add `> records.csv` after the closing quote. The file contains names of people, so store it where only the right people can read it.

## What isn't in the trail

- Changes made directly in Kubernetes, for example with `kubectl`. For those, use the audit log of the Kubernetes API server, which your infrastructure provider or your cluster administrator switches on.
- What people only looked at. Opening a page leaves no record; exports do.

A missing record is no proof that nothing happened. For investigations, also use the audit log of the Kubernetes API server.

## Next steps

- [What Krateo stores, and how to query it](../06-operations/observability-data-model.md)
- [Security model](./security-model.md)
