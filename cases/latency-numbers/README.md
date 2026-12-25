---
title: Jeff Dean: latency numbers
org: Google
year: 2010
kind: practice
status: unread
order: 14
---
# Jeff Dean: latency numbers

> A short table of how long basic operations take, which lets you reject a bad design on paper.

## Context

Peter Norvig first published a table like this, and Google's Jeff Dean made it famous in talks around 2010. Jonas Bonér's gist is the version most people have seen. The values date from about 2012.

## Failure or decision

The decision is to estimate before building. Learn the orders of magnitude, then multiply.

| Operation | Time | If 1 ns were 1 second |
|---|---|---|
| L1 cache reference | 0.5 ns | half a second |
| Main memory reference | 100 ns | 1.7 minutes |
| Send 1 KB over a 1 Gbps network | 10 µs | 2.8 hours |
| Random 4 KB read from SSD | 150 µs | 1.7 days |
| Read 1 MB sequentially from memory | 250 µs | 2.9 days |
| Round trip within a data centre | 500 µs | 5.8 days |
| Read 1 MB sequentially from SSD | 1 ms | 11.6 days |
| Disk seek | 10 ms | 3.8 months |
| Read 1 MB sequentially from disk | 20 ms | 7.6 months |
| Round trip, California to the Netherlands | 150 ms | 4.8 years |

## Mechanism

**What has changed:** SSDs and networks are much faster now. An NVMe read takes tens of microseconds, and a round trip within a zone is often well below 500 µs.† Measure your own systems.

**What has not changed:** the speed of light. No upgrade will make California to the Netherlands quick.

**A worked example.** A page makes 40 database queries, one after another, at 0.5 ms per round trip. That is 20 ms of waiting, which nobody notices. Move the database to another continent, at 150 ms per round trip, and it becomes 6 seconds. The code did not change. This is how a "simple" region failover makes an application unusable.

## Lesson

Count round trips first. In most services they matter more than anything the CPU does. Batch them, run them in parallel, or move the data closer.

The table gives best cases for a single operation. Queues, contention and retries make the 99th percentile far worse.

## Would this hit us?

- [ ] How many sequential network calls does our most important request make?
- [ ] What is the actual round-trip time between our zones, and between our regions? Measure it.
- [ ] If we fail over to another region, does anything still call back to the old one?
- [ ] Before our next design review, can we write down expected latency and bandwidth on one page?

**My notes:**

## Themes

- `do-the-arithmetic`: a few multiplications can rule out a design before it is built.
- `protect-the-datastore`: round trips to the database usually dominate the time a request takes.
- `measure-user-impact`: the table is a starting point, and your own 99th percentile is what users feel.

## Flashcards

**Q:** Roughly how long is a main memory reference, and a round trip within a data centre, in the classic table?
**A:** 100 ns and 500 µs. The network trip is 5,000 times longer.
**Q:** How long is a round trip from California to the Netherlands, and why won't it improve much?
**A:** About 150 ms. The speed of light sets a floor.
**Q:** 40 sequential queries take 0.5 ms each. What happens if the database moves to 150 ms away?
**A:** Waiting grows from 20 ms to 6 seconds. Batch the calls, run them in parallel, or keep the data close.
**Q:** Which parts of the classic latency table are most out of date?
**A:** SSD and network figures, which are much faster now. Distance-bound latency is unchanged.

## Links

- [Latency Numbers Every Programmer Should Know](https://gist.github.com/jboner/2841832) (Jonas Bonér's gist, since extended with 2026 LLM figures)
- [Peter Norvig's original table](http://norvig.com/21-days.html#answers)

**Checked (2026-12-25):** every value in the table and the credits, read directly from the gist. The right-hand column and the worked example were calculated here. † marks details from Claude's background knowledge.
