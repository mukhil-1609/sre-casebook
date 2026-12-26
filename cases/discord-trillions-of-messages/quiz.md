# Knowledge check: Discord: trillions of messages

## disc-1: root-cause, choice
A single popular channel slowed down requests for *other* channels. Why?

- [ ] All channels share one partition
  - Each channel and time window has its own partition.
- [x] The nodes holding it also serve other channels
  - With quorum reads, an overloaded node slows down every query that needs it.
- [ ] The API servers ran out of memory
  - The bottleneck was in the database nodes.
- [ ] Cassandra locks the whole table while it reads a large partition
  - It does not. The problem was load on particular nodes.

## disc-2: reasoning, choice
One channel contained a single message and took 20 seconds to load. Why?

- [ ] The message was extremely large
  - Size was not the problem.
- [ ] The channel's node was offline
  - The node was up, but busy with garbage collection.
- [x] Reads had to step over millions of deletions
  - Deletes in Cassandra write tombstones. They remain until compaction removes them.
- [ ] The channel covered too many time buckets for a single query
  - Empty buckets made it worse, but the markers were the cause.

## disc-3: architecture, choice
How does request coalescing differ from a cache?

- [ ] It stores results on disk instead of in memory, so they last longer
  - It does not store results at all.
- [x] It merges simultaneous requests, and keeps nothing
  - So there is no old data to invalidate. It also does not help with reads spread over time.
- [ ] It works only for writes
  - Discord uses it for reads.
- [ ] It needs a separate cluster
  - It runs inside the data service.

## disc-4: architecture, open
Discord put data services in front of Cassandra *before* migrating. Explain why that order was better than migrating first.

**Key points:**
- A new database alone does not remove hot partitions. {hot partition, not solve, not fix, still, new database, magic}
- Reducing the load made the old system stable enough to migrate from. {stable, reduce, load, relief, breathing, time, calmer}
- The layer gives one place through which all database access passes. {one place, single place, layer, interface, abstraction, behind}
- It could be kept, whichever database came next. {either, any database, both, whichever, reuse, independent}

**Model answer:** The hot partitions came from the shape of the traffic, and ScyllaDB can have them too. Coalescing attacked that shape directly. It also reduced the pressure on a cluster that needed constant care, and a migration out of a system on fire is far riskier. Finally, the services gave Discord one narrow place for all database access. In fact, the migrator was built by extending the same library.

## disc-5: scenario, open
You must copy 20 TB from one database to another while users keep writing. Describe your plan, including how you prove that the copy is correct.

**Key points:**
- Deal with writes made during the copy, by dual writes or change capture. {dual write, dual-write, both databases, change data, cdc, replication, capture}
- Split the work into ranges, with checkpoints, so that it can resume. {checkpoint, resume, range, chunk, restart, batch}
- Measure the real rate early, and calculate the duration. {measure, rate, per second, estimate, throughput, how long}
- Compare live reads from both databases. {compare, shadow, both, verify, checksum, sample, validate}
- Keep a way back until you trust the new one. {rollback, roll back, way back, fallback, reverse, old database}

**Model answer:** Start sending new writes to both databases, or replicate changes. Copy the old data in ranges, and store a checkpoint after each one. Test on 1%, measure the rate and calculate the total. Expect trouble in the odd corners, as Discord had with tombstones in the last 0.0001%. Send a small share of reads to both and compare the answers. Investigate every difference. Move reads gradually, then writes, and keep the old database up to date until you no longer need a way back.
