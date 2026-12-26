---
title: Figma: sharding Postgres without leaving it
org: Figma
year: 2024
kind: architecture
order: 9
difficulty: advanced
topics: databases, architecture, distributed-systems
technologies: PostgreSQL, Amazon RDS, PgBouncer, Go, Logical replication
problem: Some tables grew too large for the biggest database machine available, with only months of headroom left.
decision: Shard the existing Postgres behind a custom proxy, changing the logic first and moving the data second.
takeaway: Prove that the application works with shards before you move a single row.
---
# Figma: sharding Postgres without leaving it

> Figma's database grew almost 100 times in four years, and the team sharded Postgres by changing how the application sees the data before moving the data itself.

## Background and architecture

In 2020 Figma ran on a single Postgres database on Amazon RDS. Traffic was growing about three times a year, and CPU use had passed 65% at peak.

They bought time with standard steps, in this order:

1. A larger machine, up to the largest available.
2. Read replicas.
3. New databases for new features.
4. PgBouncer, to pool thousands of connections.
5. **Vertical partitioning**: moving groups of related tables to their own databases.

By the end of 2022 they had caching, replicas and a dozen vertically partitioned databases.

```mermaid
flowchart TB
  A["Application"] --> P["DBProxy<br/>parses, plans and routes queries"]
  P --> B1["PgBouncer"] --> D1[("Physical shard 1")]
  P --> B2["PgBouncer"] --> D2[("Physical shard 2")]
  T["Topology<br/>table to key,<br/>logical to physical"] -.->|"updates in<br/>under a second"| P
  classDef good stroke:#2f9e6e,stroke-width:2.5px
  class P good
```

*The structure after horizontal sharding. The application talks to a proxy that knows where everything is.*

## The engineering problem

Vertical partitioning has a limit: **the smallest thing you can move is one table**. Some of Figma's tables held several terabytes and billions of rows. Three limits were approaching:

- **Vacuum.** Postgres must clean up old row versions regularly, or it runs out of transaction IDs and stops. On the largest tables, vacuums had begun to affect reliability.
- **IOPS.** The busiest tables would soon need more disk operations per second than RDS supports.
- **CPU**, on the busiest databases.

Only **horizontal sharding** helps: splitting the rows of one table across several databases. That breaks things which Postgres normally guarantees, such as joins, unique indexes and transactions that span all the data.

And there were only months of runway left.

## What failed or was decided

**They kept Postgres.** They evaluated CockroachDB, TiDB, Spanner and Vitess. Each would have required a complex migration between two different databases, plus rebuilding years of operational knowledge about RDS. NoSQL stores would have meant rewriting almost the whole backend.

**They built only what they needed.** They did not write a general sharding product. For example, they gave up atomic transactions across shards, because the application could deal with such failures.

**They split the risk in two**: logical sharding first, physical sharding second. The first sharded table went live in September 2023, after about nine months.

## Root cause and mechanism

### Colos: tables that travel together

There was no single key by which to split every table. Adding one would have meant large, expensive changes. Figma chose a few keys instead, such as user ID, file ID and organisation ID.

Tables with the same key form a **colo**, and are split in the same way. Within a colo, joins and full transactions still work, as long as the query is about one key value.

Keys are **hashed** before routing. New IDs are sequential, so without hashing most of the data could collect on one shard. The price is that range scans over the key become less efficient.

### Logical sharding, then physical sharding

```mermaid
flowchart LR
  A["1. One table<br/>one database"] -->|"logical:<br/>add views"| B["2. Looks sharded<br/>data has not moved"]
  B -->|"physical:<br/>move data"| C["3. Really sharded<br/>across databases"]
  B -->|"undo in<br/>seconds"| A
  C -->|"undo is<br/>complex"| B
  classDef good stroke:#2f9e6e,stroke-width:2.5px
  class B good
```

*Step 2 is rolled out by percentage, and undone with a configuration change. It lets you find mistakes while going back is still easy.*

A **logical shard** is a Postgres view over the original table:

```sql
CREATE VIEW table_shard1 AS
SELECT * FROM table
WHERE hash(shard_key) >= min_shard_range
  AND hash(shard_key) < max_shard_range;
```

The application reads and writes through the views, exactly as if the table were split. The data is still on one machine.

### DBProxy

DBProxy is a service written in Go that sits between the application and PgBouncer. It:

1. **parses** the SQL,
2. finds which **logical shards** it needs, and
3. maps those to **physical databases** and rewrites the query.

If a query contains the shard key, it goes to one shard. If not, DBProxy sends it to *every* shard and combines the results, which is called **scatter-gather**. That works, but each such query loads the system as if it had never been sharded.

## Impact

- The first horizontal failover caused **ten seconds** of partial availability on primaries, and none on replicas.
- The team saw no regressions in latency or availability afterwards.
- For comparison, each earlier *vertical* move caused about 30 seconds of partial impact, with about 2% of requests dropped.

## Diagnosis and resolution

**Which SQL must the proxy support?** They did not guess. A **shadow planning** framework ran the new planner on live production traffic, without using the result, and logged the plans for analysis. They then chose a query language that covered the most common 90% of queries and avoided the worst complexity.

**Are the views slow?** Load tests with real, sanitised queries showed little overhead in most cases, and less than 10% in the worst. They then compared live results with and without views.

**Can the copy finish in time?** Logical replication was slow, because Postgres updated indexes one row at a time. Removing the indexes first and rebuilding them afterwards cut the copy to a matter of hours.

**What if a failover stops halfway?** When one database becomes many, a new kind of failure appears: the operation can succeed on only *some* of them. The posts name the risk, but do not explain how it is handled.

## Lessons

**From the authors:**

- Prefer known, low-risk solutions to options that look easier but are much less certain.
- Start with a simple table that has a lot of traffic, to prove the approach early.
- The decision is not permanent. With more time available, they planned to look at other databases again.

**Our reading:**

- *Separate two questions.* "Does our code work with shards?" and "Did the data move correctly?" fail in different ways, so test them separately.
- *Measure your queries before designing the replacement.* Shadow planning turned an argument about features into a list.
- *Runway decides the architecture.* With two years left, the right answer might have been different.

## Trade-offs and alternatives

| Option | What you gain | What it costs |
|---|---|---|
| A larger machine | No changes at all | Ends when the largest one is full |
| Vertical partitioning | Easy to understand, few code changes | One table is the smallest unit |
| Distributed SQL (CockroachDB, TiDB, Spanner) | Sharding is built in | Risky migration and new operational knowledge |
| Vitess | A mature sharding layer | Would still have meant migrating to another database |
| NoSQL | Scales well | Rewriting almost the whole backend |
| **Sharding their own Postgres** | Known technology, gradual steps | A proxy to build and maintain, and restricted SQL |

## What to learn from this

You should be able to:

- List the steps to take *before* sharding, and say what each one runs out of.
- Choose a shard key for a system you know, and name three queries that would suffer.
- Explain logical and physical sharding, and why the order matters.
- Explain what scatter-gather is, and why too much of it cancels the benefit.
- Use shadow traffic to test a component before relying on it.

## Would this hit us?

- [ ] Which table will first outgrow its machine, and in how many months at the current growth? *Look at:* table size over the last six months.
- [ ] Which key would we shard it by, and which queries do not contain that key? *Look at:* `pg_stat_statements`.
- [ ] How close are we to limits other than disk? *Look at:* IOPS, connections, vacuum duration and the age of the oldest transaction ID.
- [ ] In our next migration, can we make the logical change first and move the data second?
- [ ] When did we last test a failover of our main database, and how many seconds of errors did it cause?

**My notes:**

## Themes

- `reversible-change`: logical sharding exposes problems while going back takes seconds.
- `boring-tech`: the team stayed on the database it already knew how to run.
- `protect-the-datastore`: DBProxy controls which queries reach Postgres, and can shed load.
- `boundaries`: colos state which tables may be joined.

## Related cases

- `discord-trillions-of-messages`: the opposite decision, with a compatible database that made changing cheap.
- `zerodha-common-sense`: another large Postgres, sharded in a simpler way.
- `shopify-modular-monolith`: keeping what you have, and adding structure to it.

## Flashcards

**Q:** What is the difference between vertical partitioning and horizontal sharding?
**A:** Vertical partitioning moves whole tables to other databases. Horizontal sharding splits the rows of one table across databases.
**Q:** What did Figma gain by doing logical sharding before physical sharding?
**A:** It tested sharded behaviour on real traffic while the data had not moved, so going back was a configuration change that took seconds.
**Q:** What is a "colo" at Figma?
**A:** A group of tables with the same shard key and layout, so joins and transactions still work within one key value.
**Q:** Why hash the shard key when IDs are sequential?
**A:** Without hashing, most of the data could collect on one shard and make it hot. The cost is less efficient range scans.

## Sources

- **Original, read in full:** [How Figma's databases team lived to tell the scale](https://www.figma.com/blog/how-figmas-databases-team-lived-to-tell-the-scale/). 2024, on horizontal sharding.
- **Original, read in full:** [The growing pains of database architecture](https://www.figma.com/blog/how-figma-scaled-to-multiple-databases/). 2023, on vertical partitioning.
- **Secondary, excerpts only:** [pganalyze on DBProxy](https://pganalyze.com/blog/5mins-postgres-figma-dbproxy-sharding-postgres).

## Evidence

Every fact was checked against Figma's two posts on 2026-12-26. The posts do not say how many shards there are, which table went first, or how a half-finished failover is repaired. As of March 2024, only relatively simple tables had been sharded.

An earlier version said DBProxy rejects queries it cannot route. In fact it sends them to every shard.
