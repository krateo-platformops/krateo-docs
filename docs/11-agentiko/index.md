---
title: Meet Agentiko
description: What Krateo's AI assistant can do, who stays in control, and what you need to use it.
slug: /agentiko
sidebar_position: 1
sidebar_label: Meet Agentiko
type: explanation
---

Agentiko is Krateo's AI assistant. You ask in plain words, in the portal. It passes your question to the specialist that knows that part of the platform, looks things up there, and answers with its sources.

<AgentikoPath />

## What it helps you with

- **Understand what's wrong.** Ask why something isn't ready. It reads the state, the events and the logs, and tells you the likely cause.
- **Work through an alert.** When an [alert opens an incident](../06-operations/alerts-and-incidents.md), a specialist looks for the cause and writes a plan: a check, the fix, a check that it worked, and the way back.
- **Write a blueprint.** Describe the service. It drafts the chart, renders it, checks the result against the schemas, and opens it as a preview. When you press **Publish**, it becomes a change request in your Git repository. The blueprint is published once somebody has reviewed and merged it.
- **Find your way.** It looks things up in Krateo's documentation and source code, and names the files it used.

## You stay in control

- **It reads first.** In a default installation, the assistants' own tools only read. Repairing something from an incident is a step that a person runs.
- **It asks before it changes something.** A change goes through the portal, where you confirm it first. Opening a page, setting a filter or editing a draft happens without a question.
- **Access has rules.** The agent gateway checks your sign-in. You can limit which assistants and which tools each group of people may use.
- **It shows its sources.** Above each answer that needed a lookup, you see what it checked. Open the line to see each step. An assistant can be wrong: check the sources before you act.

## The specialists

| Specialist for | Ask it about |
|---|---|
| Blueprints | Blueprints, compositions, and why an order isn't ready |
| Installation | Installing, changing and upgrading the platform |
| Sign-in | Sign-in methods, users and groups, and their settings |
| Portal | Pages, forms and widgets |
| Portal data | What the portal loads, and with whose permissions |
| Logs and metrics | Finding logs, traces and measurements |
| Incidents | The cause of an alert, and a plan to repair it |

## What you need

- **An AI model.** You choose which one. The agent gateway passes the questions to the provider you set, or you use a model of your own through Ollama. Choose a model that can call tools.
- **The agent gateway.** The installer refuses to install the assistants without it.
- **Switches in the installer's values.** `features.agentGateway` and `features.coreAgents` bring Agentiko and the specialists for blueprints, installation and incidents. `features.specialistAgents` adds the ones for sign-in, portal, portal data, and logs and metrics. It also adds the parts that open an incident from an alert.

## Know before you start

- **It's optional.** Krateo works without it, and it's off by default.
- **Your questions leave the cluster** if the model runs at a provider. So does what the assistants read to answer them. With a model of your own, you decide where it goes.
- **Models cost money.** Your provider bills what the assistants use.
