# Knowledge check: Figma: sharding Postgres without leaving it

## figma-1: reasoning, choice
Why could vertical partitioning not solve Figma's problem any longer?

- [ ] It had caused too much downtime
  - Each operation had about 30 seconds of partial impact.
- [x] Single tables were outgrowing a machine
  - A table is the smallest unit it can move. To go further, the *rows* of one table must be split.
- [ ] RDS does not allow more than a dozen databases
  - No such limit is mentioned.
- [ ] Its queries could not be routed
  - Routing whole tables is simple.

## figma-2: architecture, choice
What is the main benefit of *logical* sharding before *physical* sharding?

- [ ] It makes queries faster straight away, before any data has moved
  - The data is still on the same machine, so there is no gain in speed.
- [ ] It reduces the size of the tables
  - Nothing has moved yet.
- [x] Mistakes appear while undoing takes seconds
  - The application is tested with sharded behaviour before any data moves. That separates mistakes in the code from mistakes in moving data.
- [ ] It avoids the need for a proxy
  - DBProxy is what makes both steps possible.

## figma-3: reasoning, choice
A query without the shard key is sent to every shard. When does this become a problem?

- [ ] Never, because the shards work in parallel
  - The answer may be quick, but every shard has to do work for it.
- [x] When such queries are frequent
  - Every shard then carries the full load of those queries, so for them the system scales no better than before sharding.
- [ ] Only if the shards are in different regions
  - It costs capacity even within one region.
- [ ] Only for writes
  - Reads have the same problem.

## figma-4: architecture, open
Choose a shard key for a system you know, or for a multi-tenant SaaS application. Defend your choice, and name what becomes harder.

**Key points:**
- The key appears in most of the important queries. {most queries, common, appear, where clause, access pattern, frequent}
- It spreads data and traffic evenly, or you have a plan for very large tenants. {even, spread, balanced, large tenant, hot, skew, big customer}
- Tables that are joined should share the key. {join, colo, together, same key, same shard}
- What becomes harder: transactions, unique indexes and reports across shards. {transaction, unique, report, cross-shard, aggregate, analytics, harder}

**Model answer:** For a SaaS application, the tenant ID is usually the best start. Nearly every query has it, and a tenant's tables stay together, so joins and transactions still work. The weakness is skew: one enormous customer can fill a shard, so you need the option to give that customer a shard of its own. Reports across all tenants become scatter-gather queries, and belong in a separate analytics database. Uniqueness across tenants, for example of email addresses, needs a separate lookup table.

## figma-5: scenario, open
Your Postgres primary is at 70% CPU at peak, and traffic triples every year. A colleague proposes moving to a distributed SQL database. What do you want to know, and what do you try first?

**Key points:**
- How many months of headroom are left. {month, runway, headroom, how long, time left, growth}
- Which limit comes first: CPU, IOPS, connections, storage or vacuum. {iops, connection, vacuum, storage, which limit, bottleneck, disk}
- Cheaper steps first: queries and indexes, pooling, replicas, caching, a larger machine. {index, query, replica, cache, pool, larger, bigger, partition}
- The cost and risk of a migration, including new operational knowledge. {migration, risk, learn, expertise, operat, knowledge}
- A small trial with real queries before deciding. {trial, test, proof, poc, shadow, benchmark, load test}

**Model answer:** At three times a year, 70% leaves only a few months, so timing decides a lot. Find out what is actually limiting you. Then take the cheap steps, which often win a year: fix the worst queries, pool connections, move reads to replicas, use a larger machine, move busy tables to their own database. Use that time to test the candidates with real queries. A new database might be right, but moving to one that nobody can operate, under time pressure, combines two risks.
