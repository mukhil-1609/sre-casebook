---
title: Fastly: one customer's valid setting
org: Fastly
year: 2021
kind: incident
status: unread
order: 4
---
# Fastly: one customer's valid setting

> A bug shipped in May sat unnoticed until June, when one customer made a valid configuration change that triggered it and 85% of Fastly's network returned errors.

## Context

Fastly is a content delivery network that sits in front of many large sites. Customers change their own configuration, and those changes reach the edge within seconds. That speed is a selling point.

## Failure or decision

On 12 May 2021, Fastly began a software deployment containing a bug. It needed a specific customer configuration, in specific circumstances, to appear.

On 8 June at 09:47 UTC, a customer pushed a valid change that met those conditions. 85% of the network returned errors. Services began to recover at 10:36, 49 minutes later. A permanent fix began rolling out that afternoon.†

## Mechanism

The deployment looked healthy for 27 days, because it was healthy for every configuration that existed at the time. The trigger arrived through a different channel, customer config, and that channel reached the shared edge globally.

Two safe-looking things combined: code that had passed its rollout, and input that was valid. Neither review would have found the problem alone.

Fastly has not published the technical details of the bug itself.†

## Lesson

A canary proves that a release works with *today's* inputs. It says nothing about inputs that do not exist yet.

In a multi-tenant system, one tenant's valid request must not be able to harm the others. That calls for isolation, and for a quick way to find and disable the triggering tenant.

## Would this hit us?

- [ ] Can one tenant's configuration crash a process that serves other tenants?
- [ ] Do we fuzz or property-test the code that parses customer configuration?
- [ ] During an incident, can we list every change in the past hour, *including customer changes*?
- [ ] Can we disable one tenant or one config version without a deployment?

**My notes:**

## Themes

- `config-is-deployment`: a customer's settings change was, in effect, a global production change.
- `blast-radius`: one tenant's input affected 85% of a shared network.
- `fail-safe-input`: valid input can still reach a state nobody tested.

## Flashcards

**Q:** Why did a staged rollout not prevent Fastly's 2021 outage?
**A:** The bug only appeared with a customer configuration that did not exist during the rollout, 27 days earlier.
**Q:** What triggered Fastly's June 2021 outage?
**A:** A valid configuration change by one customer, which hit a latent bug and made 85% of the network return errors.
**Q:** In a multi-tenant incident, which change log is easy to forget?
**A:** Changes made by customers, as opposed to your own deployments.

## Links

- [Summary of June 8 outage](https://www.fastly.com/blog/summary-of-june-8-outage) (original)
- [ThousandEyes analysis](https://www.thousandeyes.com/blog/inside-the-fastly-outage-analysis-and-lessons-learned)

**Checked (2026-12-25):** dates, times, 85% and the trigger, from search excerpts of the original. † marks details from Claude's background knowledge.
