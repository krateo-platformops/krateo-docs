---
title: Incident runbook
description: A runbook for the people who operate your platform. Fill in your contacts, then follow it when an alert fires or somebody reports a fault.
sidebar_position: 9
type: how-to
---

Use this page when an alert fires on your platform, or when somebody reports that something doesn't work. It says what to do first, when to call somebody else, and when an incident is over.

Copy it, fill in the fields marked **[fill in]**, and keep the copy in a place that you can reach when the platform is down.

To learn how alerts and incidents work, read [Alerts and incidents](./alerts-and-incidents.md). To practise with a small example, follow [Handle incidents](./handle-incidents.md). Keep [Read SLOs and plan maintenance](./read-slos-and-plan-maintenance.md) at hand as well: it explains announced downtimes, and how to end one.

## Before the first incident

### Who does what

| Role | Task | Who |
|---|---|---|
| On duty | looks at new incidents, sets the level, takes the first steps, writes the notes | **[fill in, with a deputy]** |
| Owner of the component | finds the cause and repairs it | **[fill in]** |
| Decides | anything that can lose data, costs money or concerns security; decides who is informed | **[fill in]** |

One person leads an incident at any time. Whoever hands it over says so in the notes, with the time.

### Contacts

| For | How to reach them |
|---|---|
| Reports from users | **[fill in: mailbox or ticket system]** |
| The person on duty, and the deputy | **[fill in: phone]** |
| The person who decides | **[fill in: phone]** |
| Your infrastructure provider's support | **[fill in: contract number, phone, hours]** |
| Data protection | **[fill in]** |

Also write down the two addresses that you check when the portal seems to be down:

| Address | Yours |
|---|---|
| The portal | **[fill in, for example `https://portal.example.com`]** |
| The sign-in service | **[fill in, for example `https://authn.example.com`]** |

### Rights for the people on duty

Closing an incident needs the role `krateo-incident-responder`. After the installation, only administrators can close incidents. Give the people on duty this role, and the role that shows alerts and maintenance windows:

```sh
kubectl create clusterrolebinding on-duty-incidents \
  --clusterrole=krateo-incident-responder --group=<your group>
kubectl create clusterrolebinding on-duty-alerts \
  --clusterrole=krateo-alert-viewer --group=<your group>
```

Both apply to all namespaces. Write the group exactly as your identity provider sends it, for example `/on-duty` if it sends full paths. The first role also allows deleting an incident and running a repair that an incident proposes, so give it only to people who may do that.

To let the group open **Incidents** and **Alerts** in the portal, also add it to `krateo-values.yaml`. Keep `admins` in the lists of the two pages, because your list replaces the default:

```yaml
componentValues:
  portal:
    readerGroups: [<your group>]
  incidents-page:
    readerGroups: [admins, <your group>]
  alerts-page:
    readerGroups: [admins, <your group>]
```

If one of these lists already has entries in your installation, add to it. Then apply the file as in [Change a component's values safely](../08-administration/change-a-component-s-values-safely.md).

### If nobody can decide

Also agree on what happens when the person who decides can't be reached. A safe rule is to stop the damage, change nothing else, and wait.

### How you hear of an incident

Open **Incidents** and **Alerts** in the portal at the start of each day and after every change to the platform. Some alerts that measure a value, such as a disk filling up, show only under **Alerts** and open no incident. Handle them in the same way: set the level, write the notes, and follow the steps below.

Several incidents can be open at the same time. Note at each visit which ones you already know. A new one is one that isn't in your notes yet.

Also watch the portal's address from outside the cluster, with a service that doesn't depend on it.

### Words on this page

| Word | It means |
|---|---|
| Component | a part of Krateo itself, such as the portal. Most run in the namespace `krateo-system` |
| Composition | a service that somebody ordered, or one of Krateo's components |
| Definition | makes a blueprint available for ordering. Its resource is called `CompositionDefinition` |
| Maintenance window | an announced downtime. While it's open, and for a short time after it, most alerts open no incident. Some still do, for example those about certificates and access |
| Collectors, ClickHouse | the programs that collect logs and metrics, and the database that keeps them |

## The three levels

Set the level by the effect on people. The alert's own severity is only a first hint: `Critical` is 1, `High` is 2, `Medium` and `Low` are 3. If you can't find out who is affected, take the more urgent level. If you have checked that nobody is affected, no data is at risk and it isn't getting worse, take level 3, also when the alert says `High`. Note when you change the level, and why.

For example, if a new version of an application can't be started, but the old one still runs and people can work, that's level 3.

The times are a suggestion. Change them to what you have agreed with your users.

| Level | It means | Start within | Next note |
|---|---|---|---|
| **1, urgent** | the portal doesn't open for anybody, nobody can sign in or work, data is being lost or may be lost, or somebody may have seen data that isn't theirs | 15 minutes | every 30 minutes |
| **2, serious** | an important part doesn't work, or one team can't work; there is a way round it, or it gets worse with time | 1 hour | every 2 hours |
| **3, minor** | hardly anybody notices | next working day | when something changes |

**The portal is down for everybody: that's level 1,** also when the sign-in service still answers, when the applications that teams ordered still run, and when the alert says `High`.

A disk that is filling up is level 2. A disk that is almost full is level 1.

## First steps

The commands in steps 1 to 5 only read. They need the right to list incidents, alerts, maintenance windows, nodes, pods and events in the whole cluster. They show names of teams and applications, and messages of programs, so treat the output as internal. Step 7 also needs the right to read the logs of pods. The repairs need more: who repairs must be allowed to change the thing concerned.

1. **Open the incident** in the portal under **Incidents**. Or list all of them, the newest last:

   ```sh
   kubectl get incidents.observability.krateo.io -A --sort-by=.metadata.creationTimestamp
   ```

   If several are open, take the one that isn't in your notes yet. `STATE` shows which ones are over (`Closed`, `Resolved`), and `AGE` when each was opened. Note which ones were already open when you started. The list names the alert, but not the pod or application concerned. You find that in step 5.

   If the portal doesn't open, go on with step 3.

2. **Start the notes** with the [template](#the-note-afterwards): time, what was reported, your name. Save the events now, because Kubernetes usually keeps them for only an hour:

   ```sh
   kubectl events -A > events.txt
   ```

3. **Look at how far it goes.** Does the portal open? Can you sign in? Is it one service, one team or everybody?

   ```sh
   kubectl get nodes
   kubectl get pods -A | grep -vE 'Running|Completed'
   kubectl get pods -n krateo-system
   kubectl get alerts.observability.krateo.io -A | grep -vE ' OK '
   kubectl get maintenancewindows.observability.krateo.io
   ```

   You can check the portal and the sign-in service without a browser. Use your two addresses:

   ```sh
   curl -sS -m 10 -o /dev/null -w '%{http_code}\n' <address of the portal>/
   curl -sS -m 10 -o /dev/null -w '%{http_code}\n' <address of the sign-in service>/strategies
   ```

   Both must print `200`. `000` means that nothing answered. `200` shows that the page loads, not that people can work, so also let somebody sign in.

   In the list of nodes, every `STATUS` must be exactly `Ready`. `SchedulingDisabled` means that the node takes no new pods: [Pods that stay in Pending](#pods-that-stay-in-pending).

   A pod can be `Running` and still not be ready. So also compare the numbers in the column `READY`, and look at `RESTARTS`. Pods with an eight-digit number in their name, such as `report-29980510-5g29d`, belong to scheduled jobs. Look at the others first.

   In the list of alerts, `ALERT` in the column `STATE` means that the alert is firing. `OBSERVED` shows for how long its state has been the same. `False` in the column `INCIDENTS` means that it opens no incident now.

   - **Start from the incident, not from this list.** The incident's own alert can already be `OK` again, and others can be firing for other reasons. An incident normally stays open until a person closes it. If you use [Krateo's assistants](../11-agentiko/index.md), it can also become `Resolved` when its own check succeeds.
   - **Maintenance windows:** look at the column `PHASE`. `Active` and `Settling` mean that a downtime counts now, `Scheduled` that one is planned, `Ended` that it's over. `No resources found` means that none was announced.
   - **Everything looks healthy?** That doesn't mean that nothing happened. A broken pod may already be gone. Go on with step 5.

4. **Set the level** and note it. For level 1, [pass it on](#when-to-pass-it-on) now, before you go on.

5. **Ask what changed.** Most faults follow a change: an update, a new setting, planned work.

   ```sh
   kubectl events -A --types=Warning | grep -vE ' (Cron)?Job/| Pod/[^ ]*-[0-9]{8}-' \
     | awk '{match($0, / Warning +[^ ]+ +[^ ]+/); key[NR]=$1 substr($0,RSTART,RLENGTH); line[NR]=$0; last[key[NR]]=NR}
       END {for (i=1; i<=NR; i++) if (last[key[i]]==i) print line[i]}' | tail -40
   kubectl get pods -A --sort-by=.metadata.creationTimestamp \
     -o custom-columns='CREATED:.metadata.creationTimestamp,NAMESPACE:.metadata.namespace,NAME:.metadata.name,OWNER:.metadata.ownerReferences[0].kind,STATUS:.status.phase' \
     | grep -v ' Job ' | tail -20
   ```

   Both leave out jobs that run on a schedule, because their repeated failures hide everything else. The first one also shows only the newest of several warnings with the same reason about the same object. If the incident is about a job, see [A job that fails](#a-job-that-fails).

   Look for events from the time when the incident was opened. Older ones often have nothing to do with it. The second command shows what was created last, of what still exists.

   When you know which application or component it is, read all its events, not only the warnings:

   ```sh
   kubectl events -n <namespace> | grep <name>
   ```

   They show, for example, that a pod was replaced. Krateo usually also puts its own components back when somebody changes them by hand. Then the fault can be over although nobody repaired it. Still find out who made the change, and why.

   None of these commands shows who changed a setting. Look at **Audit** in the portal, and ask the people who work on the platform.

6. **Limit the damage before you look for the cause.** If a change caused it, undo that change. First ask the person who made it: see [A colleague's unfinished work](#a-colleagues-unfinished-work). [Repair it](#repair-it) says how, for each case. If the change updated a database or its storage, ask the owner of the component first: not every update can be undone.

7. **Read before you change.** Save the logs and the state of the parts concerned first, because a restart removes them. This shows the run before the last restart:

   ```sh
   kubectl logs <pod> -n <namespace> --previous
   ```

   If the pod has several containers, add `-c <container>`. If the container never restarted, leave out `--previous`.

   Logs can hold personal data. Keep them where only the people working on the incident can read them. Don't print Secrets.

8. **Change one thing at a time,** and note it before you do it.

### A colleague's unfinished work

Somebody paused a service, closed a node or stopped halfway through an update, and that causes the fault. Don't undo it on your own:

1. **Ask the person who did it.** Say what doesn't work, and ask whether it can be undone now.
2. **If they're still working on it,** they say when it's finished, or undo it themselves. Never open a node that somebody is repairing.
3. **If they say that you may undo it,** that is enough for undoing exactly their own change. Tell the person who decides what you undo, and when. Going back to an earlier version of Krateo always needs the person who decides as well.
4. **If they only say that it's finished, or don't answer within 15 minutes,** the person who decides says yes or no. At level 1, call both at the same time.
5. Note who said yes, and when. Then undo one part, check it, and only then undo the rest.

If you can't find out who it was, treat it as no answer.

### Never without the person who decides

- Delete data, volumes, namespaces or definitions.
- Restore a backup over running data.
- Switch off a security rule, or change who may do what.
- Open, close, empty, restart or remove a node, unless you only undo a colleague's change with their yes.
- Resume something that somebody paused, unless the person who paused it says yes.
- Finish somebody else's update.
- Restart or stop the telemetry database (ClickHouse) or the collectors. If the database has to stop, plan for less than 4 minutes, or ask the owner of the component first. Don't restart the collectors until it's running again.
- Change or delete audit data, or start one of the audit log's jobs by hand.

Don't change, pause or delete an alert during an incident. A changed rule can open a second incident for the same problem. Deleting an alert also closes its incidents after about 10 minutes, repaired or not.

## Repair it

Find what you see, and go to its section. Save the logs and the state first, as in step 7.

| You see | Go to |
|---|---|
| pods in `Pending`, or a node with `SchedulingDisabled` | [Pods that stay in Pending](#pods-that-stay-in-pending) |
| a node with `NotReady` | [A node that isn't ready](#a-node-that-isnt-ready) |
| pods with `ImagePullBackOff`, `CrashLoopBackOff`, `CreateContainerConfigError` or `OOMKilled` | [A pod that doesn't start, or stops again and again](#a-pod-that-doesnt-start-or-stops-again-and-again) |
| the portal or the sign-in doesn't answer | [The portal or the sign-in doesn't answer](#the-portal-or-the-sign-in-doesnt-answer) |
| a composition that isn't ready, or is paused | [A composition that isn't ready](#a-composition-that-isnt-ready) |
| an update of Krateo that got stuck or caused the fault | [An update of Krateo](#an-update-of-krateo) |
| a job that fails | [A job that fails](#a-job-that-fails) |
| a disk that is filling up | [A disk that is filling up](#a-disk-that-is-filling-up) |
| lost or damaged data | stop, pass it on, then [Backup and disaster recovery](./backup-and-disaster-recovery.md) |
| a repair that the incident proposes | read it first. Run it only if you understand every command, and if nothing in it needs the person who decides |
| nothing of this | pass it on to the owner of the component, with your notes and `events.txt` |

After each repair, check again what didn't work, with the commands of step 3. If a new incident opens during your repair and comes from it, it belongs in the same note.

### Pods that stay in Pending

The cluster finds no place for the pod. Its events say why:

```sh
kubectl events -n <namespace> --for pod/<pod>
```

| The message contains | It means | What to do |
|---|---|---|
| `were unschedulable` | nodes are closed to new pods, by a person or a tool | see below |
| `Insufficient cpu` or `Insufficient memory` | the nodes are full | find out what grew or was added last, in step 5. Reduce that, or ask the person who decides about another node, because it costs money |
| `unbound immediate PersistentVolumeClaims` or `volume node affinity conflict` | the pod's disk is missing, or can't be reached from a free node | your infrastructure provider's support, and the owner of the component. Don't delete the claim |
| `untolerated taint` | the nodes are marked, often because they have a fault | look at the nodes' `STATUS`, then [A node that isn't ready](#a-node-that-isnt-ready) |

**Nodes that are closed.** `SchedulingDisabled` is in the column `STATUS`:

```sh
kubectl get nodes
```

Pods that already run there go on running. But a pod that is restarted or moved finds no place. Find out since when the node has been closed:

```sh
kubectl get node <node> -o jsonpath='{range .spec.taints[*]}{.key} {.timeAdded}{"\n"}{end}'
kubectl events -A | grep NodeNotSchedulable
```

Look for a maintenance window too, because its `REASON` often says what the work is:

```sh
kubectl get maintenancewindows.observability.krateo.io
```

Then follow [A colleague's unfinished work](#a-colleagues-unfinished-work). Once you have the yes, open **one** node:

```sh
kubectl uncordon <node>
```

Within about a minute, the waiting pods start there, as far as there's room:

```sh
kubectl get pods -A | grep Pending
```

Check what didn't work. If it works again, open the other nodes one by one, as far as the yes covers them. If the work had a maintenance window, [end it](./read-slos-and-plan-maintenance.md#end-the-downtime).

### A node that isn't ready

```sh
kubectl get nodes
kubectl describe node <node> | sed -n '/^Conditions/,/^Addresses/p'
```

1. Call your infrastructure provider's support. Give them the node's name, since when, and the lines under `Conditions`.
2. After about 5 minutes, Kubernetes starts most of the node's pods on other nodes. The old ones stay in the list as `Terminating` until the node is back. That's normal. Until the new ones run, the portal can be down too. Pods with a disk of their own may have to wait for the node.
3. Check whether the pods got a place: `kubectl get pods -A | grep Pending`.

Don't remove the node, and don't force its pods to be deleted. Two copies of a database could then write at the same time.

### A pod that doesn't start, or stops again and again

```sh
kubectl events -n <namespace> --for pod/<pod>
kubectl logs <pod> -n <namespace> --previous
```

If the second command answers `previous terminated container … not found`, the program never ran. Then the events are all there is.

| You see | It means | What to do |
|---|---|---|
| `ImagePullBackOff`, `ErrImagePull` | the image can't be loaded. The event says `not found` if the name or version is wrong, and `denied`, `unauthorized` or `failed to authorize` if access is missing. Some registries also say that for an image that doesn't exist | put the old version back. If the version is right, and the image was loaded before, the registry may be down: wait, and tell its owner |
| `CreateContainerConfigError` | a Secret or ConfigMap is missing. The event names it | ask who removed it. The owner of the component creates it again |
| `OOMKilled` | the program needs more memory than it may use | give it more memory in its settings |
| `CrashLoopBackOff` | the program starts and stops again. Its log says why | if this began after a change, put the old setting back. Otherwise the owner of the component |

`OOMKilled` often shows only here:

```sh
kubectl get pod <pod> -n <namespace> -o jsonpath='{range .status.containerStatuses[*]}{.name}: {.lastState.terminated.reason}{"\n"}{end}'
```

Where you put a version or a setting back depends on what it is:

- **One of Krateo's components:** [Take a change back](../08-administration/change-a-component-s-values-safely.md#take-a-change-back). Don't edit the Deployment, because Krateo undoes that. The value that the setting had before is in your values file, `krateo-values.yaml`, or in the history of that file in Git. If you can't find it, remove the setting as that page describes: the component then uses its chart's default again.
- **A service that somebody ordered:** change the composition, in the portal or with `kubectl edit <kind> <name> -n <namespace>`. Its earlier settings are still there. Find its release, its revisions, and the settings of an older one:

  ```sh
  helm list -n <namespace>
  helm history <release> -n <namespace>
  helm get values <release> -n <namespace> --revision <number>
  ```

  The output can contain passwords, so treat it as internal. Leave out the part under `global`: Krateo writes that itself. Don't use `helm rollback`, because Krateo applies the composition again.

**A pod runs but doesn't answer,** and nothing was changed: save its log, then delete this one pod. Its Deployment starts a new one:

```sh
kubectl logs <pod> -n <namespace> > <pod>.log
kubectl delete pod <pod> -n <namespace>
```

Do this only for pods of a Deployment, never for a database or a collector.

### The portal or the sign-in doesn't answer

First look at the parts behind them:

```sh
kubectl get pods -n krateo-system | grep -E '^(frontend|snowplow|authn|keycloak)'
```

`frontend` is the portal's page, `snowplow` fills it with data, and `authn` is the sign-in. `keycloak` is there only if your platform runs its own.

- **A pod is missing, or isn't ready:** go to the section for what its `STATUS` says.
- **All are ready:** check the portal from inside the cluster, past the network in front of it:

  ```sh
  kubectl port-forward -n krateo-system service/frontend 8080:8080
  ```

  In a second window:

  ```sh
  curl -sS -m 10 -o /dev/null -w '%{http_code}\n' http://localhost:8080/
  ```

  If this prints `200`, the portal is fine and the way to it is broken: DNS, certificate, Gateway or load balancer. [Networking: if it doesn't work](../08-administration/networking-ingress-and-certificates.md#if-it-doesnt-work) goes through them, and your infrastructure provider can help.
- **The portal answers, but the sign-in address doesn't, although the pod of `authn` is ready:** look at `keycloak-0`, if your platform runs its own Keycloak. The sign-in service waits for it. If that pod isn't ready, go to the section for what its `STATUS` says. If you use another identity provider, ask the people who run it whether it has a fault.
- **The portal opens, but nobody can sign in with the company's account:** [Sign-in: if it doesn't work](../05-security/sign-in-with-your-identity-provider.md#if-it-doesnt-work). Ask the people who run your identity provider whether it has a fault.

### A composition that isn't ready

[Troubleshoot by Ready reason](./troubleshoot-by-ready-reason.md) leads from the composition to the part that causes it. This shows which ones aren't ready, or no longer take changes:

```sh
kubectl get compositions -A -o custom-columns='NAMESPACE:.metadata.namespace,KIND:.kind,NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,SYNCED:.status.conditions[?(@.type=="Synced")].status,REASON:.status.conditions[?(@.type=="Synced")].reason' \
  | awk 'NR==1 || $4!="True" || $5!="True"'
```

`ReconcilePaused` means that somebody paused it. Krateo then doesn't put back what was changed by hand. Follow [A colleague's unfinished work](#a-colleagues-unfinished-work), then [resume it](./troubleshoot-by-ready-reason.md#resume-a-paused-composition).

### An update of Krateo

1. Find out how far it got: [Check the result](../08-administration/upgrade-krateo.md#check-the-result).
2. If the release is `failed`, run the same upgrade again, as that page says.
3. If the new version causes the fault, [go back to the previous version](../08-administration/upgrade-krateo.md#go-back-to-the-previous-version). Ask the person who decides first. `helm rollback` doesn't do it.

### A job that fails

```sh
kubectl get jobs -n <namespace>
kubectl logs job/<job> -n <namespace> --tail=50
```

One failure that the next run repairs needs nothing more. If it keeps failing, the log says why. Once that's repaired, wait for the next run, or start one:

```sh
kubectl get cronjobs -n <namespace>
kubectl create job <cronjob>-again -n <namespace> --from=cronjob/<cronjob>
```

Don't start jobs of the audit log or of a backup by hand without the person who decides.

### A disk that is filling up

1. See which volume it is. The incident names it, and this lists all of them:

   ```sh
   kubectl get persistentvolumeclaims -A
   ```

2. Pass it on to the owner of the component now, not when it's full. Say how full it is, and how fast it grows.
3. Delete nothing to make room. A larger volume costs money, and some can't be made larger, so the person who decides and the owner of the component do this together.

## When to pass it on

| Situation | To whom | When |
|---|---|---|
| level 1 | the person who decides | at once, before you look for the cause |
| data lost, or somebody may have seen other people's data | the person who decides, and data protection | at once. Change nothing that isn't needed to stop it |
| level 2, and no cause found | the owner of the component | after 1 hour |
| level 3, and no cause found | the owner of the component | after 1 working day |
| nodes, network, storage or addresses | your infrastructure provider's support | as soon as you suspect it; go on in parallel |
| nobody answers | the deputy | after 15 minutes for level 1, after 1 hour for level 2 |

When you pass it on, say four things: what doesn't work, since when, what you have changed so far, and what you need.

**Informing people.** For level 1 and 2, tell the people affected what doesn't work, since when, and when the next news comes. Don't guess about the cause. Decide beforehand who sends this, and how: **[fill in]**. If the portal is down, a notice there reaches nobody.

## Close the incident

Close it only when all of these are true:

- [ ] A person has tried again what didn't work, and it works. If nobody noticed anything, check the application or component itself.
- [ ] The alert is back to `OK` and has stayed there for two of its intervals, and for at least 30 minutes. An alert with an interval of `1h` needs 2 hours. The command below shows both.
- [ ] Everything that was paused is running again, all nodes are `Ready` without `SchedulingDisabled`, and no maintenance window is `Active` or `Settling`.
- [ ] Temporary changes are undone, or have a task and an owner.
- [ ] The people who were informed know that it's over.

This shows the alert's `STATE`, in `OBSERVED` for how long it has been so, and its `INTERVAL`:

```sh
kubectl get alerts.observability.krateo.io <alert> -n <namespace>
```

Then check that the alert is being evaluated. This must print `True`:

```sh
kubectl get alerts.observability.krateo.io <alert> -n <namespace> \
  -o jsonpath='{.status.conditions[?(@.type=="Evaluating")].status}{"\n"}'
```

What to look at before you close depends on the kind of alert:

| The alert | Before you close |
|---|---|
| counts events or log lines, such as a crash or a failed job | look at the object itself: the pod is ready, the job has run again. If the pod is gone, look at the Deployment it belonged to, and at its image |
| measures a value, such as a disk or a response time | look at the current value, and check that the object is still there. If it was deleted, look at what replaced it. If the alert opened no incident, close your note instead |
| looks back over a day or longer | it can stay in `ALERT` for a day or more after the repair. Keep the incident open until it's `OK`. `OK` comes with time, so also check that the cause itself is repaired |
| fires when too little arrives | deal with this one first, then go through the other alerts again before you close anything |

Don't close while the alert is still in `ALERT`: a new incident opens soon after. One incident can cover several faults of the same kind, so look for others before you close it.

If your shift ends before you can close it, hand it over: tell the next person on duty what is repaired and which points of the list are still open, and write in the notes who leads the incident from now on.

Then close it, and note the time. On the incident's page in the portal, open the **⋯** menu, select **Close without verifying**, and confirm with **Close incident**. Or on the command line:

```sh
kubectl patch incidents.observability.krateo.io <name> -n <namespace> --type merge -p '{"spec":{"closed":true}}'
```

Closing is final: if the problem returns, a new incident opens. Don't use **Delete incident**, because it removes the record. Krateo itself removes closed and resolved incidents after 30 days, so copy what you need into your note.

## The note afterwards

Write one for every incident of level 1 and 2, within 3 working days. For level 3, only if it happened before. The note looks for causes, not for somebody to blame.

```text
Incident:            name of the incident object
Level:               1 / 2 / 3, and changes with the time
Led by:
Noticed:             time, and how (alert, person)
Started:             time, as far as known
Working again:       time, or "nothing stopped working"
Closed:              time

What people noticed:
What the cause was:  or "not found", and what was ruled out
What we did:         time and action, one line each
What helped, what cost time:
Would an alert have told us sooner?
Tasks:               what, who, by when
```

The notes can contain names and internal details, so keep them private. Write no passwords, tokens or logs with personal data into them.

## Practise it

Before you rely on this runbook, let somebody who didn't write it follow it on a test platform, with a clock. Correct every place where they had to guess.
