---
title: Jeff Dean: latency numbers
org: Google
year: 2010
kind: practice
order: 14
difficulty: foundation
topics: performance, networking, architecture
technologies: Networking, Storage, Memory
problem: Teams build a design, and discover only afterwards that it could never have been fast enough.
decision: Learn how long basic operations take, and multiply before building.
takeaway: Count the round trips first. In most services they matter more than anything the CPU does.
---
# Jeff Dean: latency numbers

> A short table of how long basic operations take, which lets you reject a bad design on paper.

## Background and architecture

The table is known as "Latency Numbers Every Programmer Should Know". The widely shared version credits Google's Jeff Dean, and says the original was by Peter Norvig. Its values date from about 2012.

It covers the layers through which data travels, from the processor to another continent:

```mermaid
flowchart LR
  CPU["CPU<br/>cache<br/>0.5 ns"] --> RAM["Memory<br/>100 ns"] --> SSD["SSD<br/>read<br/>150 µs"] --> DC["Same data<br/>centre<br/>500 µs"] --> DISK["Disk<br/>seek<br/>10 ms"] --> WAN["Another<br/>continent<br/>150 ms"]
```

*From left to right, the time grows by a factor of 300 million.*

## The engineering problem

People are bad at imagining very small amounts of time. "Fast" could mean 100 nanoseconds or 10 milliseconds, and those differ by a factor of 100,000.

Without numbers, a design discussion compares opinions. With them, a few multiplications can show that an idea cannot work, before anyone writes code.

## What failed or was decided

The practice is to **estimate before building**. Learn the orders of magnitude and multiply.

| Operation | Time | If 1 ns were 1 second |
|---|---|---|
| L1 cache reference | 0.5 ns | half a second |
| Branch mispredict | 5 ns | 5 seconds |
| L2 cache reference | 7 ns | 7 seconds |
| Mutex lock or unlock | 25 ns | 25 seconds |
| Main memory reference | 100 ns | 1.7 minutes |
| Compress 1 KB with Zippy | 3 µs | 50 minutes |
| Send 1 KB over a 1 Gbps network | 10 µs | 2.8 hours |
| Random 4 KB read from SSD | 150 µs | 1.7 days |
| Read 1 MB sequentially from memory | 250 µs | 2.9 days |
| Round trip within a data centre | 500 µs | 5.8 days |
| Read 1 MB sequentially from SSD | 1 ms | 11.6 days |
| Disk seek | 10 ms | 3.8 months |
| Read 1 MB sequentially from disk | 20 ms | 7.6 months |
| Round trip, California to the Netherlands | 150 ms | 4.8 years |

## Root cause and mechanism

Three rules of thumb follow from the table.

**1. Memory is far away from the network.** A round trip within a data centre takes as long as 5,000 memory references.

**2. Sequential beats random.** Reading 1 MB from an SSD in one go takes 1 ms. Fetching the same megabyte in 256 random reads of 4 KB takes about 38 ms, if they run one after another.

**3. Distance is a floor.** Light in fibre travels at roughly 200,000 km per second.† California and the Netherlands are roughly 9,000 km apart,† so a round trip needs about 90 ms even with perfect equipment. No upgrade removes that.

**What has changed since 2012.** SSDs and data-centre networks are much faster today. An NVMe read takes tens of microseconds, and a round trip within a zone is often well below 500 µs.† The ratios between the layers are more stable than the values. Measure your own systems.

## Impact

**A worked example.** A page makes 40 database queries, one after another.

| Where the database is | One round trip | Waiting time for 40 |
|---|---|---|
| Same data centre | 0.5 ms | 20 ms |
| Another continent | 150 ms | 6 seconds |

Nobody notices the first. Nobody waits for the second. **The code did not change.**

This is how a "simple" failover to another region makes an application unusable, although every health check is green.

## Diagnosis and resolution

When something is slow, use the numbers to decide where to look:

1. **Count the sequential round trips.** A distributed trace that looks like a staircase shows them.
2. **Multiply by the round-trip time.** Compare the result with the measured latency.
3. **If they agree**, the network is your problem. Make fewer trips: batch them, run them in parallel, cache, or move the data closer.
4. **If the measured time is much higher**, something is waiting. Look for queues, locks, connection pools and retries.

The second case is common, because the table describes a single operation on an idle system. Under load, requests queue.

## Lessons

The table itself draws no conclusions. These are ours:

- *Round trips dominate.* In most services they matter more than anything the CPU does.
- *A number that is roughly right beats an argument.* You need the order of magnitude, not three digits.
- *Numbers age, ratios last longer, physics does not change.*

## Trade-offs and alternatives

| To reduce waiting | What you gain | What it costs |
|---|---|---|
| Batch calls | Far fewer round trips | Larger, more complex requests |
| Run calls in parallel | Total time close to the slowest call | More load at once, harder error handling |
| Cache | No trip at all | Old data, and a new way to fail |
| Move the data closer | Short trips | Replication, and questions of consistency |
| Estimate only | Minutes of work | Misses queueing and contention |
| Load test | Real answers | Days of work |

Estimate first and test later. The estimate tells you what is worth testing.

## What to learn from this

You should be able to:

- Recall five numbers: memory 100 ns, SSD 150 µs, data-centre round trip 500 µs, disk seek 10 ms and intercontinental round trip 150 ms.
- Estimate the latency of a request from its number of round trips.
- Explain why a failover to another region can break performance without breaking anything else.
- Say which parts of the table are out of date.

## Would this hit us?

- [ ] How many sequential network calls does our most important request make? *Look at:* one trace in Jaeger, Tempo, X-Ray or similar.
- [ ] What is the actual round-trip time between our zones, and between our regions? *Try:* measure it with `ping`, or `curl` with timing output.
- [ ] If we fail over to another region, does anything still call back to the old one? *Look at:* databases, authentication, licence servers and feature flags.
- [ ] Can we write down the expected latency and bandwidth of our next design on one page before the review?
- [ ] Which of our alerts or timeouts are shorter than the round trip they must cover?

**My notes:**

## Themes

- `do-the-arithmetic`: a few multiplications can rule out a design before it is built.
- `protect-the-datastore`: round trips to the database usually dominate the time a request takes.
- `measure-user-impact`: the table is a starting point, and your own 99th percentile is what users feel.

## Related cases

- `google-sre-book`: more arithmetic that settles arguments, this time about reliability.
- `discord-trillions-of-messages`: real latency percentiles, before and after a migration.
- `zerodha-common-sense`: keeping the most common reads in memory.

## Flashcards

**Q:** Roughly how long is a main memory reference, and a round trip within a data centre, in the classic table?
**A:** 100 ns and 500 µs. The network trip is 5,000 times longer.
**Q:** How long is a round trip from California to the Netherlands, and why won't it improve much?
**A:** About 150 ms. The speed of light sets a floor.
**Q:** 40 sequential queries take 0.5 ms each. What happens if the database moves to 150 ms away?
**A:** Waiting grows from 20 ms to 6 seconds. Batch the calls, run them in parallel, or keep the data close.
**Q:** Which parts of the classic latency table are most out of date?
**A:** SSD and network figures, which are much faster now. Distance-bound latency is unchanged.

## Sources

- **Secondary, read in full:** [Latency Numbers Every Programmer Should Know](https://gist.github.com/jboner/2841832). The widely shared version, extended in 2026 with figures for language models.
- **Original, blocked automated access:** [Peter Norvig's table](https://norvig.com/21-days.html#answers). Read it in your browser.

## Evidence

All values were read from the shared table on 2026-12-26. The table does not say how they were measured, or whether they are typical or best cases. The year on this page is approximate.

The "1 second" column, the worked example and the reasoning are calculated or argued here. The speed of light in fibre, the distance and the remarks about modern hardware are general knowledge and marked †.
