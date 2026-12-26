---
title: Plan the migration
description: Move from Krateo 3 to a new cluster with Krateo 4, one service after the other, with a way back at every step.
sidebar_position: 2
type: explanation
---

You move from Krateo 3 to Krateo 4 on a **new cluster**. There's no upgrade in place, on the cluster that runs Krateo 3: Krateo 4 is installed in another way, and it doesn't take over what `krateoctl` installed.

A second cluster has advantages, too. Your teams keep working on the old platform while you set up the new one. You move one service after the other. And until you switch the old platform off, you can go back.

## What moves, and how

| What you have | How it moves | Work |
|---|---|---|
| Blueprints (CompositionDefinitions) | Export, and apply on the new cluster | Small |
| Compositions | Export, and apply on the new cluster. Krateo creates their resources there | Small |
| Generated providers (RestDefinitions) | Export, and apply. The kinds they generate may get another version | Small |
| Things outside the cluster, such as repositories and cloud resources | They stay where they are. The new platform can take them over, if its provider recognizes them | Check each provider first |
| Portal pages | Most widgets have changed. You rewrite the pages | The largest part |
| RESTActions | Unchanged in our test | Small |
| People and their rights | Set up sign-in again, then apply your roles | Depends on you |
| Data in databases and on volumes | With the tools of the database or of your storage | Depends on the data |

**A new composition starts with empty volumes.** Exporting a composition copies its settings, not its data. For anything that stores data, first decide how the data gets to the new cluster.

## The order

1. [Install Krateo 4](./move-to-the-installer-chart.md) on a new cluster.
2. [Move blueprints and compositions](./compositions-and-compositiondefinitions.md), one service first, as a trial.
3. [Rewrite your portal pages](./portal-pages-and-widgets.md).
4. Move the other services, one after the other. Then point your users and DNS names to the new cluster.
5. Switch the old platform off when nobody has needed it for some time.

## What to be careful with

**Never let both platforms manage the same thing outside the cluster.** If a repository or a database in a cloud is described on both, each platform changes it to what its own description says. And if you delete the composition on the old platform, the real thing is deleted, although the new platform needs it. [The guide](./compositions-and-compositiondefinitions.md#3-hand-over-what-is-outside-the-cluster) stops the old controllers first.

**Check how each provider recognizes its resources.** If it can't find an existing one, it creates a second. The same guide shows how to check this before you start.

**Don't clean up the old platform by deleting compositions.** Stop its controllers, and delete the whole cluster at the end.

## Plan the downtime

Services that keep no data can run on both clusters at the same time. Their downtime is the time in which you change the DNS name or the load balancer.

For services with data, the downtime is as long as the last copy of the data takes: stop writing on the old side, copy, start on the new side. Measure it with a trial run before you announce it.

## The way back

As long as the old cluster exists, going back means:

1. Stop the controllers on the new platform for the services concerned.
2. Start the controllers on the old one again.
3. Point DNS back to the old cluster.

Data that was written on the new side in the meantime doesn't come along.

We have tested moving accounts, blueprints, compositions, generated providers and portal pages. We haven't tested the way back, or moving data in databases and on volumes. Try both with something you can lose before you rely on them.

## Next step

- [Move to the installer chart](./move-to-the-installer-chart.md)
