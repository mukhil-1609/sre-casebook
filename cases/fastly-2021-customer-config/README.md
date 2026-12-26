---
title: Fastly: one customer's valid setting
org: Fastly
year: 2021
kind: incident
order: 4
difficulty: foundation
topics: networking, delivery, observability
technologies: CDN, Edge computing, Multi-tenancy
problem: A bug that had been in production for weeks was triggered by one customer's valid configuration change.
decision: Many customers share the same edge network, so they also share its failures.
takeaway: Valid input can still reach a state nobody tested, and customers change production too.
---
# Fastly: one customer's valid setting

> A bug shipped in May sat unnoticed until June, when one customer made a valid configuration change that triggered it and 85% of Fastly's network returned errors.

## Background and architecture

Fastly is a content delivery network (CDN). Many customers share its edge servers, and each controls its own configuration.

So there are **two streams of change** into the same production system: Fastly's software and its customers' settings.

```mermaid
flowchart LR
  D["Fastly deploys software<br/>12 May"] --> E["Shared edge network"]
  C["One customer changes<br/>a setting, 8 June"] --> E
  E --> R["Bug triggered<br/>85% of the network<br/>returns errors"]
  classDef bad stroke:#d1493f,stroke-width:2.5px
  class R bad
```

*Either change alone was harmless. The failure needed both.*

## The engineering problem

A bug that appears only under a specific configuration is very hard to find by testing, because the number of possible configurations is enormous. In a shared system the consequences do not stay with the customer who has that configuration.

The problem is therefore twofold: finding such combinations earlier, and making sure that one customer's combination cannot hurt everyone.

## What failed or was decided

On 12 May 2021, Fastly began a software deployment that contained a bug. It needed a specific customer configuration under specific circumstances to appear.

This is the complete published timeline for 8 June, in UTC:

| Time | Event |
|---|---|
| Early that day | A customer pushes a valid configuration change |
| 09:47 | Global disruption begins |
| 09:48 | Fastly's monitoring detects it |
| 09:58 | A status post is published |
| 10:27 | Engineers identify the customer configuration |
| 10:36 | Services begin to recover |
| 11:00 | Most services have recovered |
| 12:35 | The incident is mitigated |
| 17:25 | Deployment of a permanent bug fix begins |

## Root cause and mechanism

Fastly says that an undiscovered software bug was triggered by a **valid** customer configuration change. Two conditions had to meet: the new code, and a configuration with the right circumstances.

The post gives no technical detail of the bug. It does not say which component failed, or why one customer's setting could affect 85% of the network. Treat any more detailed explanation you find with care, unless it names a source.

What we can reason about is the general pattern, a **latent bug**:

1. A change introduces a fault that nothing exercises yet.
2. Time passes. Dashboards stay green, and confidence grows.
3. An unrelated, legitimate action reaches the faulty path.
4. Investigators look at recent changes, but the faulty one is weeks old.

## Impact

- 85% of Fastly's network returned errors.
- Within 49 minutes, 95% of the network was operating normally.
- Fastly described the outage as broad and severe.

## Diagnosis and resolution

The times in the table teach a lesson of their own:

| Phase | Duration |
|---|---|
| Detect the problem | 1 minute |
| Find the configuration that triggered it | 39 minutes |
| Disable it and begin to recover | 9 minutes |
| From onset to the start of the permanent fix | 7 hours 38 minutes |

*These durations are calculated from the published times.*

Detection was excellent. **Finding the cause took most of the outage.** Buying better monitoring would not have shortened it much. A quicker way to answer "what changed?" might have.

Fastly also separated two jobs. It disabled the *trigger* first, which ended the outage. Hours later, it fixed the *bug*.

## Lessons

**The authors' commitments:**

- Deploy the fix across the network as quickly and safely as possible.
- Carry out a complete postmortem of what they did during the incident.
- Find out why testing did not detect the bug.
- Look for ways to shorten the time to recovery.
- In the longer term, use the isolation features of WebAssembly and its Compute@Edge platform to become more resilient.

Fastly did not blame the customer. It wrote that even with such specific conditions, "we should have anticipated it."

**Our reading:**

- *A rollout only tests the inputs that exist today.* A new input can arrive long after the release was declared healthy.
- *In a multi-tenant system, isolation is a safety feature,* not only a security feature.
- *Your change log is incomplete* if it lists only what your own team changed.

## Trade-offs and alternatives

This comparison is ours, because the post does not discuss alternatives.

| Option | What you gain | What it costs |
|---|---|---|
| Everything shared (most efficient) | High utilisation, simple operation | One tenant's trigger can affect all of them |
| Cells: groups of customers on separate capacity | A failure stays within one cell | Spare capacity in each cell, more to operate |
| Isolation per tenant (sandbox or process) | The smallest blast radius | Overhead on each request |
| Staged rollout of customer changes | Catches triggers at small scale | Customers wait longer for their changes |
| Fuzzing the configuration parser | Finds combinations nobody thought of | Finds crashes better than wrong behaviour |

## What to learn from this

You should be able to:

- Explain what a latent bug is, and why "we changed nothing today" does not rule out your own code.
- Tell the difference between the trigger of an incident and its cause, and say which to deal with first.
- Split any incident into detection, diagnosis and recovery, and say which part to improve.
- Argue for or against giving each tenant its own cell.

## Would this hit us?

- [ ] Can one tenant's configuration crash a process that serves others? *Look at:* shared ingress controllers. One bad Ingress or annotation may affect every host on them.
- [ ] During an incident, can we list every change of the past hour, *including changes made by customers or other teams*? *Try:* do it now, with a stopwatch.
- [ ] Can we disable one tenant, or one version of a configuration, without a deployment?
- [ ] Do we fuzz or property-test the code that reads user-supplied configuration? *Look at:* admission webhooks and templating as well.
- [ ] For our last three incidents, how long were detection, diagnosis and recovery? *Look at:* which was longest.

**My notes:**

## Themes

- `config-is-deployment`: a customer's settings change was, in effect, a production change.
- `blast-radius`: one tenant's input affected 85% of a shared network.
- `fail-safe-input`: valid input can still reach a state nobody tested.

## Related cases

- `cloudflare-2019-regex`: a change made by the provider itself, where the trigger was minutes old.
- `cloudflare-2025-feature-file`: an old assumption that broke when something unrelated changed.
- `stripe-api-versioning`: how to deal with customers who depend on many different behaviours.

## Flashcards

**Q:** Why can a healthy rollout still leave a serious bug in production?
**A:** A rollout only exercises the inputs that exist at the time. At Fastly, a deployment from 12 May failed on 8 June, when a customer's change met the conditions.
**Q:** What triggered Fastly's June 2021 outage?
**A:** A valid configuration change by one customer, which hit a latent bug and made 85% of the network return errors.
**Q:** In a multi-tenant incident, which change log is easy to forget?
**A:** Changes made by customers, as opposed to your own deployments.
**Q:** Which phase took longest before recovery began in Fastly's 2021 outage?
**A:** Diagnosis. Detection took 1 minute, finding the configuration took 39, and disabling it took 9.

## Sources

- **Original, read in full:** [Summary of June 8 outage](https://www.fastly.com/blog/summary-of-june-8-outage). Short, and published the same day.
- **Secondary, excerpts only:** [ThousandEyes analysis](https://www.thousandeyes.com/blog/inside-the-fastly-outage-analysis-and-lessons-learned).

## Evidence

Every fact was checked against Fastly's post on 2026-12-26. The post is a brief same-day summary, so much of this page is analysis and is labelled as such.

An earlier version said the May deployment had passed a staged rollout. The post does not say how it was rolled out, so that claim and its flashcard were corrected.
