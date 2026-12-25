---
title: Zerodha: scaling with common sense
org: Zerodha
year: 2020
kind: architecture
status: unread
order: 12
---
# Zerodha: scaling with common sense

> India's best-known discount broker runs on a tech team of roughly 30 people, open-source software and a habit of fixing the application before adding infrastructure.

## Context

A stockbroker's load is brutal and predictable. Almost everyone logs in just before the market opens at 9:15 AM,† and an outage at that moment costs customers real money.

Zerodha's tech team was reported at 30 to 35 people, with only about five hired in four years.

## Failure or decision

The team follows a few firm habits:

- **Run open-source software themselves.** Services such as PostgreSQL, Redis and ClickHouse are self-managed. They run on plain EC2 instances and in physical data centres, instead of as managed cloud products. "Self-hosted" here does *not* mean "not in the cloud".
- **Optimise the application first.** Exhaust the easy fixes before rebuilding or adding infrastructure.
- **Assume the database is the bottleneck,** because it usually is.
- **Few deadlines** and steady attention to technical debt.

## Mechanism

**The hot path stays in memory.** For the core trading flow, everything is served from in-memory stores, and no request touches disk. Databases sit behind that path, not in it.

**Large tables, simple queries.** Postgres holds hundreds of billions of rows, sharded in several ways. When a workload no longer fitted, they moved that workload and left the rest: more than 20 TB of back-office financial data went from Postgres to ClickHouse.

**Replacing tools for a reason.** Logging moved from ELK to ClickHouse and Vector. Monitoring uses Prometheus, Grafana and VictoriaMetrics. Workloads run on Nomad.

## Lesson

"Boring" does not mean "never change". The team has replaced its logging stack and moved major workloads. Each change answered a measured problem, and the team could operate the result themselves.

Small and boring go together. Thirty people can know a few tools well, but not forty tools.

## Would this hit us?

- [ ] What is our 9:15 AM? Do we load-test that shape, or only a gentle average?
- [ ] For our slowest endpoint, have we looked at the queries and indexes before discussing scaling?
- [ ] Does the critical path touch disk, or a third party, on every request?
- [ ] Which of our tools does nobody on the team understand well?

**My notes:**

## Themes

- `boring-tech`: a few open-source tools, known well and run by the team.
- `small-team-leverage`: about 30 people, few deadlines, and steady work on technical debt.
- `protect-the-datastore`: in-memory stores keep the hot path away from the databases.

## Flashcards

**Q:** What does "self-hosted" mean at Zerodha?
**A:** The team runs open-source software itself, on plain EC2 instances and in its data centres, instead of buying managed services. It does not mean avoiding the cloud.
**Q:** How does Zerodha keep its core trading flow fast?
**A:** Everything on the hot path is served from in-memory stores, so requests do not touch disk.
**Q:** According to Zerodha, what should you do before rebuilding or adding infrastructure?
**A:** Use up the easy application-level optimisations, starting with the database, which is usually the bottleneck.

## Links

- [Scaling with common sense](https://zerodha.tech/blog/scaling-with-common-sense/) (original, 2020)
- [Hello, World!](https://zerodha.tech/blog/hello-world/) (original)
- [Infrastructure monitoring at Zerodha](https://zerodha.tech/blog/infra-monitoring-at-zerodha/) (original)
- [Zerodha's infrastructure upgrades](https://zerodha.com/z-connect/business-updates/zerodhas-infrastructure-upgrades) (original)

**Checked (2026-12-25):** team size, principles, stack, EC2 hosting, the ClickHouse moves and Nomad, from search excerpts of Zerodha's posts and third-party summaries. † marks details from Claude's background knowledge.
