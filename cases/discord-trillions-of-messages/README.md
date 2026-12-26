---
title: Discord: trillions of messages
org: Discord
year: 2023
kind: architecture
order: 8
difficulty: advanced
topics: databases, distributed-systems, performance
technologies: Cassandra, ScyllaDB, Rust, gRPC, MongoDB
problem: A few very popular channels overloaded the database nodes that held them, and slowed down everyone else.
decision: Put a service in front of the database to merge identical reads, then move to a faster database.
takeaway: Reduce the load before it reaches the database. A new database alone does not fix a hot partition.
---
# Discord: trillions of messages

> Discord moved trillions of messages from Cassandra to ScyllaDB, but first it put a service in front of the database to absorb the traffic spikes.

## Background and architecture

Discord's messages have lived in three databases:

| Period | Database | Why it ended |
|---|---|---|
| Early 2015 | MongoDB, a single replica set | At 100 million messages, data and index no longer fitted in memory |
| Late 2015 or 2016 to 2022 | Cassandra, from 12 nodes to 177 | Hot partitions, garbage collection and constant maintenance |
| May 2022 onwards | ScyllaDB, 72 nodes | |

The Cassandra data model explains much of the story. The primary key is:

```
((channel_id, bucket), message_id)
```

- The first part, the **partition key**, decides *which nodes* hold a row. All messages in one channel and one time window live together.
- `message_id` contains a timestamp, so messages are stored in order of time.
- The **bucket** is a window of about 10 days, chosen in the original design to keep a partition below 100 MB.

Every partition has three replicas. Reads and writes use a *quorum*, so two of the three must answer.

## The engineering problem

A group of friends and a server with hundreds of thousands of members use the same data model. Their traffic is not remotely the same.

Imagine an announcement in a huge server that notifies `@everyone`. Thousands of people open the app and read *the same* messages. All of those reads go to the same three nodes. This is a **hot partition**.

It does not stay a private problem. Those nodes also hold other channels, and with quorum reads, every query that needs them has to wait.

Two properties of Cassandra made it worse:

- **Compaction.** Reads are more expensive than writes, because data is spread over several files until a background job merges them. The team kept falling behind.
- **Garbage collection.** Cassandra runs on the Java virtual machine. Its pauses caused latency spikes, some so long that an operator had to restart a node by hand.

Engineers performed what they called the "gossip dance": take a node out, let it compact without traffic, put it back, let it catch up, repeat.

## What failed or was decided

By 2020, Discord had moved every database except this one to ScyllaDB, which is compatible with Cassandra, written in C++ and has no garbage collector.

The team did not start with the largest one. They had learned that a new database would not make everything magically better, and that hot partitions could happen in ScyllaDB too. So they made two changes, in this order:

1. **Data services**: a layer in Rust between the API and the database.
2. **The migration** to ScyllaDB.

## Root cause and mechanism

### Request coalescing

```mermaid
flowchart LR
  U1["User 1"] --> API["API"]
  U2["User 2"] --> API
  U3["User 3"] --> API
  API -->|"same channel,<br/>same instance"| DS["Data service<br/>one task per row"]
  DS -->|"one query"| DB[("ScyllaDB")]
  classDef good stroke:#2f9e6e,stroke-width:2.5px
  class DS good
```

*Many people ask, and the database answers once.*

The first request for a row starts a task. Later requests for the same row *subscribe* to that task instead of starting their own query. When the row arrives, everyone gets it.

This works only if equal requests meet in the same place. The API therefore uses **consistent hashing** on the channel ID: all requests for one channel go to the same instance of the service.

The services have about one gRPC endpoint per database query and deliberately contain **no business logic**.

### The migration

- ScyllaDB's own Spark migrator estimated three months.
- In one afternoon, the team extended their Rust library to migrate data. It read ranges of tokens, stored checkpoints in SQLite, and wrote to ScyllaDB at up to **3.2 million messages per second**. The new estimate was nine days.
- They checked the result by sending a small share of reads to both databases and comparing the answers.

## Impact

| p99 latency | Cassandra | ScyllaDB |
|---|---|---|
| Fetch historical messages | 40 to 125 ms | 15 ms |
| Insert a message | 5 to 70 ms | 5 ms |

- 177 nodes became 72. Each new node has more disk, 9 TB instead of about 4 TB.
- Weekends became quiet for the people on call.
- During the World Cup final at the end of 2022, goals and other events showed up as nine separate spikes in message traffic. The database handled them without trouble.

## Diagnosis and resolution

Three problems on this journey are worth knowing.

**The channel with one message.** About six months after the move to Cassandra, one channel took 20 seconds to load, and a node paused for 10 seconds at a time. The channel contained *a single message*. Its owner had deleted millions through the API.

Cassandra does not remove a deleted row at once. It writes a marker, a **tombstone**, and every read has to step over it. The team shortened the lifetime of tombstones from 10 days to 2, and made the code remember empty buckets and skip them.

**The migration that stopped at 99.9999%.** The migrator timed out on the last few ranges. They were full of tombstones that had never been compacted. The team compacted that range, and the migration finished seconds later.

**Coalescing was not enough.** After the data services went live, hot partitions still occurred, only less often. That bought time to finish the migration properly.

## Lessons

**From the authors:**

- A new database does not solve everything by itself.
- If you control how much concurrent traffic reaches a hot partition, you can protect the database.

**Our reading:**

- *Fix the shape of the load, then the engine.* The order matters. A migration carried out under constant overload is a much riskier project.
- *Deletes are writes.* In databases of this family, deleting a lot can make reading slow.
- *Tooling changes the plan.* Three months would have needed a complicated period with two active databases. Days did not.

## Trade-offs and alternatives

| Option | What you gain | What it costs |
|---|---|---|
| Add nodes | More total capacity | Does not help one hot key, which still lives on the same replicas |
| Smaller time buckets | Smaller partitions | Quiet channels need to query many buckets |
| A cache | Absorbs repeated reads | Invalidation, and a rush to the database when an entry expires |
| **Request coalescing** | One query for many equal reads, no old data | Helps only with reads that happen at the same moment |
| Shard MongoDB | Keep the first database | Discord considered it complicated and not known for stability |

For the migration, they first planned to write new data to both databases and move old data behind it. They dropped that plan when the faster migrator made it unnecessary.

## What to learn from this

You should be able to:

- Look at a primary key and say which queries are cheap, and which key could become hot.
- Explain request coalescing, and how it differs from caching.
- Explain what a tombstone is and why it can slow down reads.
- Say why the data services came before the migration.
- Plan the validation step of a data migration.

## Would this hit us?

- [ ] What is our most popular key, and what share of reads does it get? *Look at:* partition or shard metrics, or the top keys in Redis.
- [ ] When a popular cached item expires, how many requests reach the database at once? *Look at:* whether anything merges them, such as `singleflight` in Go.
- [ ] Which tables see many deletes, and what does that do to reads? *Look at:* tombstones in Cassandra-like systems, or dead rows and vacuum in Postgres.
- [ ] For our next data migration: what is the measured rate, how do we resume after a crash, and how do we prove the copy is correct?
- [ ] Does one slow shard slow down requests that do not need it? *Look at:* shared connection pools and thread pools.

**My notes:**

## Themes

- `protect-the-datastore`: coalescing turns a spike of identical reads into one query.
- `boundaries`: a narrow data service with no business logic sits between the API and the database.
- `reversible-change`: a comparison of live reads from both databases checked the copy.
- `measure-user-impact`: success was judged by p99 latency for reading and sending messages.

## Related cases

- `figma-postgres-sharding`: the opposite decision, to keep the database and add a layer above it.
- `whatsapp-small-team`: another messaging system in which queues and overload shaped the design.
- `latency-numbers`: background for judging what 15 ms at p99 means.

## Flashcards

**Q:** What is request coalescing?
**A:** Concurrent requests for the same data share one database query. The first starts it and the rest wait for the result.
**Q:** Why does consistent-hash routing make request coalescing more effective?
**A:** Requests for the same key reach the same process, so there are more duplicates to merge.
**Q:** What stalled Discord's migration at 99.9999%?
**A:** Large ranges of tombstones (markers for deleted rows) in the last token ranges. Compacting them fixed it.
**Q:** Why doesn't adding nodes fix a hot partition?
**A:** One key's traffic still lands on the same few replicas, however large the cluster is.

## Sources

- **Original, read in full:** [How Discord Stores Trillions of Messages](https://discord.com/blog/how-discord-stores-trillions-of-messages). 2023.
- **Original, read in full:** [How Discord Stores Billions of Messages](https://discord.com/blog/how-discord-stores-billions-of-messages). 2017, about the move from MongoDB to Cassandra.
- **Secondary, excerpts only:** [The New Stack on the migration](https://thenewstack.io/how-discord-migrated-trillions-of-messages-to-scylladb/).

## Evidence

Every fact was checked against Discord's two posts on 2026-12-26. Nine days was an *estimate*. The post says only that the migration ended "several days later", so an earlier claim that it took nine days has been corrected.

The post does not say how much of the improvement came from ScyllaDB, from coalescing or from newer disks. The advice about adding nodes and caching is ours.
