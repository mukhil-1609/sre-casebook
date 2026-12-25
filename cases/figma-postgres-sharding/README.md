---
title: Figma: sharding Postgres without leaving it
org: Figma
year: 2024
kind: architecture
status: unread
order: 9
---
# Figma: sharding Postgres without leaving it

> Figma's database grew almost 100 times in four years, and the team sharded Postgres by separating the risky step from the irreversible one.

## Context

In 2020 Figma ran on one Postgres instance, on the largest machine AWS offered. The team first bought time with caching, replicas and **vertical partitioning**, which moves groups of related tables to their own databases.

That has a limit. A single table can outgrow a machine, and then only **horizontal sharding**, which splits one table's rows across databases, will help.

## Failure or decision

The team looked at CockroachDB, TiDB, Spanner and Vitess. They chose to shard their existing Postgres on RDS. Moving to a new database would have meant a risky data migration *and* learning to operate a new system, against a tight growth deadline.†

The first sharded table went live in September 2023, after about nine months of work.

## Mechanism

**Colos.** There was no single shard key that suited every table, so Figma uses a few, such as user ID, file ID and organisation ID. Tables with the same key form a "colo" and are split the same way. Within a colo, joins and full transactions still work for a single key value.

**Hashed keys.** Routing uses a hash of the key, which prevents new, sequential IDs from all landing on one shard.

**DBProxy.** This service sits between the application and Postgres. It parses each query, works out which shard it needs, and rewrites it. Queries it cannot route well are rejected.†

**Logical before physical.** This is the most useful idea in the case:

1. *Logical sharding:* the application behaves as if the table were split, using Postgres views, while the data stays on one machine. It is rolled out by percentage and can be undone in moments.
2. *Physical sharding:* once that has proved itself, the data actually moves.

## Lesson

Separate "does our code work with shards?" from "did the data move correctly?". The first question holds most of the bugs, and logical sharding answers it while rollback is still cheap.

## Would this hit us?

- [ ] Which table will first outgrow its machine? In how many months, at the current growth rate?
- [ ] Which key would we shard it by? Which queries do not include that key?
- [ ] How close are we to limits other than disk, such as IOPS, connections, vacuum or transaction ID wraparound?
- [ ] In our next migration, can we make the logical change first and move data second?

**My notes:**

## Themes

- `reversible-change`: logical sharding exposes the bugs while rollback is still instant.
- `boring-tech`: the team stayed on the database it already knew how to run.
- `protect-the-datastore`: DBProxy controls which queries reach Postgres.
- `boundaries`: colos state which tables may be joined, and the proxy enforces it.

## Flashcards

**Q:** What is the difference between vertical partitioning and horizontal sharding?
**A:** Vertical partitioning moves whole tables to other databases. Horizontal sharding splits the rows of one table across databases.
**Q:** What did Figma gain by doing logical sharding before physical sharding?
**A:** It tested sharded behaviour on real traffic while the data had not moved, so rollback was fast and cheap.
**Q:** What is a "colo" at Figma?
**A:** A group of tables with the same shard key and layout, so joins and transactions still work within one key value.
**Q:** Why hash the shard key when IDs are sequential?
**A:** Without hashing, all the new rows go to the same shard and make it hot.

## Links

- [How Figma's databases team lived to tell the scale](https://www.figma.com/blog/how-figmas-databases-team-lived-to-tell-the-scale/) (original, 2024)
- [The growing pains of database architecture](https://www.figma.com/blog/how-figma-scaled-to-multiple-databases/) (vertical partitioning, 2023)
- [pganalyze on DBProxy](https://pganalyze.com/blog/5mins-postgres-figma-dbproxy-sharding-postgres)

**Checked (2026-12-25):** growth, alternatives, colos, keys, DBProxy, logical and physical phases and dates, from secondary coverage of the original. † marks details from Claude's background knowledge.
