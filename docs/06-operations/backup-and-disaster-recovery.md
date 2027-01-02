---
title: Backup and disaster recovery
description: Back up the sign-in database, keep a second copy in storage with a lock time, and restore it after a mistake or after losing the cluster.
sidebar_position: 4
type: how-to
capability: '5.3'
---

:::warning
**Restoring accounts and sign-in:** These steps are being revised; test them on a copy before you rely on them.
:::

If you run Krateo's own Keycloak, all accounts, passwords and groups are in one PostgreSQL database. This page shows how to back it up, and how to get it back in two cases: somebody made a mistake, or the whole cluster is gone.

```mermaid
flowchart LR
  subgraph cluster[Your cluster]
    kc[Keycloak] --> db[(Sign-in database)]
    copy[Copy job]
  end
  db -- "daily backup and change log" --> b1[(Bucket 1)]
  b1 --> copy
  copy -- "every 30 minutes" --> b2[(Bucket 2: with a lock time)]
  b2 -. restore .-> db
```

## What is backed up, and what isn't

| Data | How it's protected |
|---|---|
| Accounts, passwords, groups and sign-in settings in Keycloak | The features on this page |
| Compositions, blueprints and all other Kubernetes objects | Not by these features. Keep your definitions in Git, and use your Kubernetes provider's backup |
| Audit records, logs, metrics, traces and dashboards | Not by these features |
| The data of the apps and databases that you create with Krateo | Not by these features. Each service needs its own backup |

If your people sign in with your company's identity provider and you don't run Krateo's Keycloak, this page doesn't concern you.

## Before you start

You need:

- **A running Krateo with the `keycloak` feature.** See [Choose what to install](../08-administration/choose-what-to-install.md).
- **Two buckets in an object store that speaks the S3 protocol, outside the cluster.** Put the second one in another location or another account. Switch on *Object Lock* for it, with a default retention such as 35 days. The storage then refuses to delete a copy during this time. How strict the lock is depends on your provider and the mode you choose: ask who can lift it, and choose the mode in which nobody can.
- **Four keys for the buckets,** each with only the rights it needs:

| Key | Bucket | Rights |
|---|---|---|
| Backup | 1 | Read, write, list, delete |
| Copy, reading | 1 | Read, list |
| Copy, writing | 2 | Read, write. No list, no delete |
| Restore | 2 | Read, list |

Keep the restore key outside the cluster. You need it when the cluster is gone.

## Switch the backups on

Do this at a quiet time: the database restarts once, and nobody can sign in while it does.

1. Create the Secrets for the first three keys:

   ```sh
   kubectl create secret generic backup-store -n krateo-system \
     --from-literal=ACCESS_KEY_ID='<backup key>' --from-literal=ACCESS_SECRET_KEY='<its secret>'
   kubectl create secret generic copy-source -n krateo-system \
     --from-literal=ACCESS_KEY_ID='<copy key, reading>' --from-literal=ACCESS_SECRET_KEY='<its secret>'
   kubectl create secret generic copy-destination -n krateo-system \
     --from-literal=ACCESS_KEY_ID='<copy key, writing>' --from-literal=ACCESS_SECRET_KEY='<its secret>'
   ```

2. Add this to your `krateo-values.yaml`. Keep what's already there, and replace the addresses and the bucket names:

   ```yaml
   features:
     keycloak: true
     cnpgBackups: true
     backupCopy: true
   valuesOwnedFeatures:
     - keycloak
     - cnpgBackups
     - backupCopy
   componentValues:
     keycloak:
       db:
         cloudnativepg:
           backup:
             objectStore:
               enabled: true
               destinationPath: s3://krateo-backups/keycloak
               endpointURL: https://s3.example.com
               retentionPolicy: 30d
               s3:
                 accessKeyId: {name: backup-store, key: ACCESS_KEY_ID}
                 secretAccessKey: {name: backup-store, key: ACCESS_SECRET_KEY}
     backup-copy:
       jobs:
         - name: keycloak
           schedule: "*/30 * * * *"
           layout: barman
           source:
             endpoint: https://s3.example.com
             bucket: krateo-backups
             prefix: keycloak/keycloak-db
             credentialsSecretRef: {name: copy-source}
             egress: {publicInternet: true}
           destination:
             endpoint: https://s3.example.org
             bucket: krateo-backups-copy
             prefix: keycloak/keycloak-db
             forbiddenIsAbsent: true
             credentialsSecretRef: {name: copy-destination}
             egress: {publicInternet: true}
   ```

   `forbiddenIsAbsent` is needed because the writing key may not list the bucket. If your object store has a private address, use `egress: {cidrs: [<its address>/32]}` instead of `publicInternet`.

3. Apply the file with the version you already run:

   ```sh
   VERSION=$(helm list -n krateo-system -f '^installer$' -o json | sed -E 's/.*"chart":"installer-([^"]+)".*/\1/')
   helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
     --version $VERSION --namespace krateo-system --timeout 30m \
     -f krateo-values.yaml
   ```

4. Wait until the database has restarted with its backup helper, a second container in the same pod:

   ```sh
   until kubectl get pod keycloak-db-1 -n krateo-system | grep -q '2/2'; do sleep 5; done
   ```

5. Take the first backup now. The automatic one that starts with the setting fails, because the helper isn't there yet:

   ```sh
   kubectl apply -f - <<'EOF'
   apiVersion: postgresql.cnpg.io/v1
   kind: Backup
   metadata:
     name: keycloak-db-first
     namespace: krateo-system
   spec:
     method: plugin
     cluster:
       name: keycloak-db
     pluginConfiguration:
       name: barman-cloud.cloudnative-pg.io
   EOF
   kubectl wait backup.postgresql.cnpg.io/keycloak-db-first -n krateo-system \
     --for=jsonpath='{.status.phase}'=completed --timeout=10m
   ```

From now on there's a full backup every day at 02:00, by the clock of the cluster. In between, the database sends its change log at least every 5 minutes while something changes.

## Check the copy

Start the copy job once by hand and read its result:

```sh
kubectl create job copy-now -n krateo-system --from=cronjob/backup-copy-keycloak
kubectl wait job/copy-now -n krateo-system --for=condition=Complete --timeout=10m
kubectl logs -n krateo-system job/copy-now | tail -1
```

```json
{"event":"krateo.backup.copy","job":"keycloak","result":"ok","reason":"none","copied":6,"skipped":0,"bytes":91293431, ...}
```

`"result":"ok"` means that every object arrived and was checked. With a run every 30 minutes, the second copy is at most about 35 minutes behind.

Two alerts watch the job from now on: `backup-copy-keycloak-failed`, and `backup-copy-keycloak-missing` if there's no successful run for two hours.

## Save what a new cluster needs

A backup doesn't help if you can't read it. Keep these four things outside the cluster, in a password safe:

- your `krateo-values.yaml` and the version of Krateo that you run
- the **restore key** for the second bucket
- the database's image, because a restore needs the same major version of PostgreSQL:

  ```sh
  kubectl get cluster.postgresql.cnpg.io keycloak-db -n krateo-system -o jsonpath='{.status.image}'
  ```

- the two Secrets with which Krateo signs in to Keycloak:

  ```sh
  for s in keycloak-bootstrap-admin keycloak-bootstrap-service; do
    kubectl get secret $s -n krateo-system \
      -o go-template='{{printf "---\napiVersion: v1\nkind: Secret\nmetadata:\n  name: %s\n  namespace: %s\ndata:\n" .metadata.name .metadata.namespace}}{{range $k, $v := .data}}{{printf "  %s: %s\n" $k $v}}{{end}}'
  done > keycloak-secrets.yaml
  ```

  This file gives full access to Keycloak. Move it to the password safe, and delete it from your disk.

## Case 1: undo a mistake

:::warning
These steps are being revised; test them on a copy before you rely on them.
:::

Somebody deleted an account or a group by mistake. You restore the database as it was at a certain moment, next to the running one. Nothing changes for your users until you switch over.

1. Create a file `restore.yaml` with the database's image and the moment to go back to. The moment must be after your first backup and at least 5 minutes ago, and it needs a time zone:

   ```yaml
   componentValues:
     keycloak:
       db:
         cloudnativepg:
           recovery:
             enabled: true
             clusterName: keycloak-db-restored
             imageName: ghcr.io/cloudnative-pg/postgresql:18.6-system-trixie
             target:
               time: "2026-12-25T09:30:00+00:00"
             archive:
               enabled: true
   ```

   `archive` makes the restored database send its own change log, to a folder of its own.

2. Apply it together with your values file, and wait for the second database:

   ```sh
   helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
     --version $VERSION --namespace krateo-system --timeout 30m \
     -f krateo-values.yaml -f restore.yaml
   until kubectl get cluster.postgresql.cnpg.io keycloak-db-restored -n krateo-system 2>/dev/null; do sleep 5; done
   kubectl wait cluster.postgresql.cnpg.io/keycloak-db-restored -n krateo-system \
     --for=condition=Ready --timeout=30m
   ```

3. Check that it holds what you're missing. This lists the accounts of the realm `krateo`:

   ```sh
   kubectl exec -n krateo-system keycloak-db-restored-1 -c postgres -- psql -d keycloak -c \
     "select username, enabled from user_entity where realm_id = (select id from realm where name = 'krateo') order by 1"
   ```

4. Switch Keycloak over. In `restore.yaml`, add `serve: recovery` on the line above `recovery:`, at the same depth, and apply again. **Everything that was changed in Keycloak after the chosen moment is then missing,** also new accounts and new passwords. Nobody can sign in for about a minute.

   ```sh
   helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
     --version $VERSION --namespace krateo-system --timeout 30m \
     -f krateo-values.yaml -f restore.yaml
   until kubectl get keycloak.k8s.keycloak.org keycloak -n krateo-system \
     -o jsonpath='{.spec.db.host}' | grep -q restored; do sleep 5; done
   kubectl rollout status statefulset/keycloak -n krateo-system --timeout=10m
   ```

   To go back, set `serve: main` and apply again. The old database is still there.

5. Check that the restored database gets a full backup of its own. From 0.3.1118 on, Krateo takes the first one by itself, and then one every day:

   ```sh
   kubectl get backups.postgresql.cnpg.io -n krateo-system
   ```

   Run the command again until the line that starts with `keycloak-db-restored-objectstore` says `completed`. Until then the restored database has no full backup of its own, so don't rely on restoring it. If it says `failed`, start one by hand, as in step 5 of [Switch the backups on](#switch-the-backups-on), with `keycloak-db-restored` as the name of the cluster and a new name for the backup.

   **Did you create the schedule `keycloak-db-restored` by hand, with an earlier version of this page?** Delete it once the new backup says `completed`. Otherwise the database is backed up twice a day. The backups that it made disappear from the list above, but their files stay in the bucket:

   ```sh
   kubectl delete scheduledbackup.postgresql.cnpg.io keycloak-db-restored -n krateo-system
   ```

6. Put the contents of `restore.yaml` into your `krateo-values.yaml`, so that the next upgrade keeps them. In both `prefix` lines of the copy job, change `keycloak-db` to `keycloak-db-restored`, and apply the file.

## Case 2: the cluster is gone

:::warning
These steps are being revised; test them on a copy before you rely on them.
:::

You install Krateo on a new cluster and restore the database from the second bucket. In our test with a very small database, everybody could sign in again 5 to 6 minutes after the installation started. A large database takes longer.

1. Create the new cluster. Then create the namespace, the two saved Secrets, and one with the restore key:

   ```sh
   kubectl create namespace krateo-system
   kubectl apply -f keycloak-secrets.yaml
   kubectl create secret generic restore-store -n krateo-system \
     --from-literal=ACCESS_KEY_ID='<restore key>' --from-literal=ACCESS_SECRET_KEY='<its secret>'
   ```

2. Create the Secrets `backup-store`, `copy-source` and `copy-destination` as in [Switch the backups on](#switch-the-backups-on).

3. In your `krateo-values.yaml`, give the new cluster **a new folder** for its backups, so that it can't touch the old ones: change `destinationPath` to `s3://krateo-backups/keycloak-2`, and both `prefix` lines to `keycloak-2/keycloak-db-2`.

4. Create a file `recover.yaml` that names the source of the restore:

   ```yaml
   componentValues:
     keycloak:
       db:
         cloudnativepg:
           serve: recovery
           recovery:
             enabled: true
             clusterName: keycloak-db-2
             imageName: ghcr.io/cloudnative-pg/postgresql:18.6-system-trixie
             archive:
               enabled: true
             source:
               serverName: keycloak-db
               store:
                 enabled: true
                 destinationPath: s3://krateo-backups-copy/keycloak
                 endpointURL: https://s3.example.org
                 s3:
                   accessKeyId: {name: restore-store, key: ACCESS_KEY_ID}
                   secretAccessKey: {name: restore-store, key: ACCESS_SECRET_KEY}
   ```

   `serverName` is the folder in the second bucket that belongs to the lost database. If you restored it once before, that's `keycloak-db-restored`.

5. Install the version you ran before, and wait for Keycloak:

   ```sh
   helm install installer oci://ghcr.io/krateo-platformops/charts/installer \
     --version <your version> --namespace krateo-system --timeout 30m \
     -f krateo-values.yaml -f recover.yaml
   until kubectl get keycloak.k8s.keycloak.org keycloak -n krateo-system 2>/dev/null; do sleep 5; done
   kubectl wait keycloak.k8s.keycloak.org/keycloak -n krateo-system --for=condition=Ready --timeout=60m
   kubectl wait keycloak.k8s.keycloak.org/keycloak -n krateo-system --for=condition=RollingUpdate=False --timeout=10m
   kubectl wait keycloak.k8s.keycloak.org/keycloak -n krateo-system --for=condition=Ready --timeout=10m
   ```

   Keycloak restarts once shortly after its first start. The last two commands wait for this restart.

6. Sign in. All accounts have the passwords they had at the last copy.

7. Wait for the rest of the platform, which takes a few minutes longer. Use the commands in [Check the result](../08-administration/upgrade-krateo.md#check-the-result), and use them again five minutes later.

8. Check that the new database gets its first full backup, as in step 5 of case 1. Here the line starts with `keycloak-db-2-objectstore`. Then put the contents of `recover.yaml` into your `krateo-values.yaml`.

Your compositions and blueprints aren't in this backup. Create them again from Git, or restore them with your Kubernetes provider's tool.

## Test the restore every week

A backup that was never restored is only a hope. The `restoreCheck` feature restores the second copy every Sunday at 03:20 UTC into a throwaway database, reads it completely, checks its indexes and deletes it again. It never touches the running database.

1. Give it the restore key, in two namespaces:

   ```sh
   kubectl create namespace restore-check-scratch --dry-run=client -o yaml | kubectl apply -f -
   for ns in krateo-system restore-check-scratch; do
     kubectl create secret generic restore-check-s3-reader -n $ns \
       --from-literal=ACCESS_KEY_ID='<restore key>' --from-literal=ACCESS_SECRET_KEY='<its secret>'
   done
   ```

2. Add this to your `krateo-values.yaml` and apply the file:

   ```yaml
   features:
     restoreCheck: true
   valuesOwnedFeatures:
     - restoreCheck
   componentValues:
     restore-check:
       enabled: true
       sets:
         keycloak:
           enabled: true
           objectStore:
             destinationPath: s3://krateo-backups-copy/keycloak
             endpointURL: https://s3.example.org
           serverName: keycloak-db
           source: {namespace: krateo-system, clusterName: keycloak-db}
           database: keycloak
   ```

   The throwaway database has to reach the Kubernetes API, by default on port 6443. Look up the port and the addresses of your cluster's API server:

   ```sh
   kubectl get endpointslices -n default -l kubernetes.io/service-name=kubernetes \
     -o jsonpath='{.items[0].ports[0].port} {.items[*].endpoints[*].addresses[*]}{"\n"}'
   ```

   If it isn't 6443, add the port under `restore-check`. For port 443 you also have to name every address that the command prints, each with `/32`:

   ```yaml
   networkPolicy:
     keycloak:
       apiServerEgress: address
       apiServerCIDRs: ["<address>/32"]
       apiServerPorts: [443]
   ```

   We haven't tried other ports than 6443 on a managed cluster yet. So run the test once by hand, as in the next step.

3. Don't wait for Sunday. Run it once:

   ```sh
   until kubectl get cronjob restore-check -n krateo-system 2>/dev/null; do sleep 5; done
   kubectl create job restore-check-now -n krateo-system --from=cronjob/restore-check
   kubectl wait job/restore-check-now -n krateo-system --for=condition=Complete --timeout=60m
   kubectl logs -n krateo-system job/restore-check-now | grep '"krateo.backup.restore_check"'
   ```

   ```json
   {"event":"krateo.backup.restore_check","set":"keycloak","result":"ok","reason":"none", ... "rto_seconds":56,"rpo_seconds":691,"data_checksums":"on", ...}
   ```

   `rto_seconds` is how long the restore took. `rpo_seconds` is how old the newest backup was.

After every restore, change `serverName` and `clusterName` here too. Otherwise this check goes on testing the old database's backup.
