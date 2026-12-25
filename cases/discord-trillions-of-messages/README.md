---
title: Discord: trillions of messages
org: Discord
year: 2023
kind: architecture
status: unread
order: 8
---
# Discord: trillions of messages

> Discord moved trillions of messages from Cassandra to ScyllaDB in nine days, but first it put a service in front of the database to absorb the traffic spikes.

## Context

Discord began on MongoDB and moved to Cassandra in 2017.† By early 2022 the messages cluster had 177 Cassandra nodes and trillions of messages, and it needed constant attention.

Messages are partitioned by channel and time bucket.† A small group of friends and a server with hundreds of thousands of members therefore each get partitions of the same kind.

## Failure or decision

When a big channel got an `@everyone`, thousands of people opened the same messages at once. The nodes holding that partition slowed down, and the delay spread to unrelated queries on those nodes.† Garbage-collection pauses and a backlog of compactions made it worse.†

Discord made two changes, in this order:

1. It put **data services**, written in Rust, between the API and the database.
2. It moved to ScyllaDB, a Cassandra-compatible database in C++ with no garbage collector.

The cluster went from 177 nodes to 72.

## Mechanism

**Request coalescing.** If a hundred users ask for the same row at once, the first request starts a query and the other ninety-nine wait for its result. The database sees one query.

This works best when identical requests reach the same process, so the API routes by channel ID using consistent hashing.†

**The migration.** The off-the-shelf migrator estimated three months. The team wrote its own in Rust, with checkpoints in SQLite. It reached up to 3.2 million records per second and finished in nine days.

It then stalled at 99.9999%. The last token ranges held huge numbers of tombstones, which are markers for deleted rows. Compacting that range fixed it.

## Lesson

A faster database does not fix a hot partition. Reducing duplicate reads before they arrive does, and it helps whichever database you run.

The second lesson is about tooling. A purpose-built migrator turned a three-month risk window into nine days.

## Would this hit us?

- [ ] What is our most popular key, and what share of reads does it get?
- [ ] When a cached item expires, how many requests reach the database at once?
- [ ] Would `singleflight` (Go) or an equivalent help in front of our busiest query?
- [ ] For our next data migration: what is the measured rate, and how do we resume after a crash?

**My notes:**

## Themes

- `protect-the-datastore`: coalescing turns a spike of identical reads into one query.
- `boundaries`: a narrow data service hides the database, so it could be replaced.
- `reversible-change`: checkpoints made a huge migration restartable.

## Flashcards

**Q:** What is request coalescing?
**A:** Concurrent requests for the same data share one database query. The first starts it and the rest wait for the result.
**Q:** Why does consistent-hash routing make request coalescing more effective?
**A:** Requests for the same key reach the same process, so there are more duplicates to merge.
**Q:** What stalled Discord's migration at 99.9999%?
**A:** Large ranges of tombstones (markers for deleted rows) in the last token ranges. Compacting them fixed it.
**Q:** Why doesn't adding nodes fix a hot partition?
**A:** One key's traffic still lands on the same few replicas, however large the cluster is.

## Links

- [How Discord Stores Trillions of Messages](https://discord.com/blog/how-discord-stores-trillions-of-messages) (original, 2023)
- [How Discord Stores Billions of Messages](https://discord.com/blog/how-discord-stores-billions-of-messages) (2017)
- [The New Stack on the migration](https://thenewstack.io/how-discord-migrated-trillions-of-messages-to-scylladb/)

**Checked (2026-12-25):** node counts, nine days, migration rate, the tombstone stall and coalescing, from several secondary sources and ScyllaDB's own material. Published latency figures disagree between sources, so they are left out. † marks details from Claude's background knowledge.
