---
title: WhatsApp: a few dozen engineers
org: WhatsApp
year: 2014
kind: architecture
order: 11
difficulty: advanced
topics: performance, distributed-systems, reliability
technologies: Erlang, FreeBSD, Mnesia, TCP
problem: Hundreds of millions of phones stay connected at the same time, and the team was tiny.
decision: Run a few very large servers, and tune one unusual stack from the kernel upwards.
takeaway: Operational work grows with the number of moving parts, so remove parts before you add people.
---
# WhatsApp: a few dozen engineers

> WhatsApp served about 450 million users with 32 to 35 engineers, by keeping the product small and tuning one stack down to the kernel.

## Background and architecture

When Facebook announced its purchase of WhatsApp for $19 billion in February 2014, the service had about 450 million active users.‡

How many engineers? High Scalability reported 32,‡ and WIRED 35.‡ The often-quoted "50 engineers" is from 2015, at about 900 million users.‡ Around ten people worked on the Erlang servers, and they did both development and operations.‡

In 2014 the system ran on about 550 servers, plus standby machines:‡

```mermaid
flowchart LR
  P["Phones<br/>147 million connected<br/>at the peak"] --> CH["About 150<br/>chat servers<br/>about 1 million<br/>connections each"]
  CH --> Q["One queue per<br/>destination"]
  Q --> DB[("Database nodes<br/>in pairs, 512 GB RAM")]
  P --> MM["About 250<br/>multimedia servers"]
```

*A simplified picture of the parts in 2014.‡*

Each connection is handled by one Erlang process. An Erlang process is far lighter than an operating system thread, so one machine can run millions.

## The engineering problem

A chat service is unusual. Phones stay connected for hours and are mostly silent. The scarce resource is not computing power but **the number of open connections** per server.

In early 2012 a server handled about 200,000 connections. Two things worried the team:

- Growth would require many more servers, and in their experience operational complexity grows with the number of *servers*, not with the number of cores.
- The cluster was brittle: failures and overload in one place spread to others.

A football match alone could raise the outgoing message rate by 35%, exactly at the daily peak.‡

## What failed or was decided

- **Do one thing.** No ads, no gimmicks, no games.‡
- **Use few, large servers**, and push each one very hard.
- **Buy more hardware than needed**, on purpose, to absorb peaks.‡
- **Fix the platform.** The team patched FreeBSD and the Erlang virtual machine (BEAM) instead of working around their limits.

This was not a team of Erlang veterans. Rick Reed, who led much of the tuning, described himself as new to Erlang, with a background in C on FreeBSD and Linux.

## Root cause and mechanism

### From 200,000 to 2 million connections

The work was a loop: put load on a server, find what limits it, fix that, repeat.

| Connections on one server (2012) | |
|---|---|
| Starting point | about 200,000 |
| First bottleneck | 425,000 |
| About a month after 1 million | 2 million |
| Highest value reached | 2.8 million |

Nearly every step had the same cause. Reed's slides say: "From 200k to 2M were all **contention** fixes."

**Lock contention** means that threads wait for each other instead of working. The clue at 425,000 connections was a mismatch: Erlang's schedulers were 95% busy, while the CPU was only 35 to 45% used.‡ The machine was not out of power. It was queueing.

Their most valuable tool was BEAM's lock counter. They also tested with copies of *real traffic*, because synthetic load had little value for a service with such varied users.

### Why they later ran at half of 2 million

By 2014 the servers ran at about 1 million connections, well below the record. There were three reasons:‡

1. Users had become more active, so each connection cost more.
2. Functions from other servers had been moved onto these ones.
3. They wanted more headroom for peaks.

### Containing failures

- Data is divided into 2 to 32 partitions, and nodes work in pairs.‡
- Each destination has its **own queue**. If one node has problems, only messages for that node pile up.‡
- The length of a queue is the main health signal. An alert fires when a backlog passes a limit.‡

## Impact

Reported for early 2014:‡

- 147 million connections at the same time.
- 19 billion messages received and 40 billion delivered per day.
- More than 11,000 CPU cores in total.

## Diagnosis and resolution

**Doubling the servers made it slower.** After adding hosts, throughput *fell*. A hash table inside the system had lists of over 2,000 entries, where about 7 was the target, so each lookup was slow. A change of two lines improved performance by a factor of four.‡

**A dispatcher became the bottleneck.** One process handed work to many workers. When the workers were fast enough, the dispatcher was not. The answer was several dispatchers.‡

**The outage of 22 February 2014.** WhatsApp was down for 210 minutes, days after the acquisition was announced. The cause was not load:‡

1. A router lost a VLAN, so many nodes disconnected and reconnected at once.
2. The cluster did not settle, and message queues went from zero to four million within seconds.
3. The team had to stop everything and restart it.
4. Afterwards they found a module (`pg2`) whose number of messages grew with the *cube* of the number of nodes in such an event.

A flaw like that is invisible in normal operation. Only a mass reconnection reveals it.

## Lessons

**From the talks:**

- Tight coupling causes failures to spread.‡
- Complexity grows with the number of nodes, not the number of cores.‡
- Make disruptive changes slowly, on a small part of the traffic, because nobody can simulate traffic at this scale.‡

**Our reading:**

- *A record is not an operating point.* They proved 2.8 million, and ran at about a third of it.
- *High utilisation and low throughput together mean waiting.* Look for locks before you buy machines.
- *Ask how each part behaves when everybody reconnects at once.*

## Trade-offs and alternatives

| Option | What you gain | What it costs |
|---|---|---|
| **Few, large servers** | Less to operate | Each failure is larger, and tuning needs deep knowledge |
| Many small servers | Small failures, standard skills | More coordination and more to operate |
| **Erlang** | Built for many light, concurrent tasks | Hard to hire for. Facebook Chat gave it up for that reason.‡ |
| **Patching the kernel and the VM** | Removes limits nobody else will remove for you | You maintain the patches |
| Managed services | Somebody else operates them | Their limits are yours, and so is the bill |

## What to learn from this

You should be able to:

- Explain lock contention, and recognise it from scheduler and CPU figures.
- Say why the team measured queue length instead of only CPU.
- Explain why adding servers can reduce throughput.
- Argue both sides: few large servers, or many small ones?

## Would this hit us?

- [ ] How many languages, databases and queues do we run per engineer on call? *Try:* make the list. It is usually longer than expected.
- [ ] What limits our busiest server, and do we know what fails first? *Look at:* the last load test that went to the point of failure.
- [ ] What headroom do we run with, and can we lose a zone without exceeding it?
- [ ] What happens when every client reconnects in the same minute? *Look at:* load balancer restarts, node drains, token refresh and cache warm-up.
- [ ] Do we alert on queue length or lag, or only on CPU and memory?
- [ ] Which system could we switch off this quarter?

**My notes:**

## Themes

- `small-team-leverage`: a small product and few servers kept the operating load low.
- `boring-tech`: one stack, used everywhere and understood down to the kernel.
- `do-the-arithmetic`: capacity was measured per server, then set well below the record.
- `blast-radius`: separate queues and partitions keep one node's trouble from reaching the rest.

## Related cases

- `zerodha-common-sense`: another small team, with quite different tools and similar habits.
- `discord-trillions-of-messages`: messaging again, with the database as the bottleneck.
- `37signals-cloud-exit`: owning the stack as a business decision.

## Flashcards

**Q:** Why does Erlang suit a chat server?
**A:** It runs huge numbers of very light processes, so every connection can have its own.
**Q:** WhatsApp proved 2 million connections per server. Why did it later run at about 1 million?
**A:** Users were more active, more functions had moved onto those servers, and the team wanted headroom for peaks.
**Q:** Roughly how many engineers did WhatsApp have at its 2014 acquisition, and how many users?
**A:** 32 to 35 engineers, depending on the source, and about 450 million users. The "50 engineers" figure is from 2015, at about 900 million users.
**Q:** Schedulers are 95% busy but the CPU is only 40% used. What does that suggest?
**A:** Lock contention. Threads are waiting for each other instead of working. This was WhatsApp's first bottleneck, at 425,000 connections.

## Sources

- **Original, read in full:** [Rick Reed's Erlang Factory slides, 2012 (PDF)](https://www.erlang-factory.com/upload/presentations/558/efsf2012-whatsapp-scaling.pdf). The tuning work in the engineer's own words.
- **Secondary, read in full:** [The WhatsApp Architecture Facebook Bought For $19 Billion](https://highscalability.com/the-whatsapp-architecture-facebook-bought-for-19-billion/). 2014.
- **Secondary, read in full:** [How WhatsApp Grew to Nearly 500 Million Users](https://highscalability.com/how-whatsapp-grew-to-nearly-500-million-users-11000-cores-an/). Detailed notes on Reed's talk of 2014.
- **Secondary, read in full:** [WIRED: Why WhatsApp Only Needs 50 Engineers](https://www.wired.com/2015/09/whatsapp-serves-900-million-users-50-engineers/). 2015.
- **Original, blocked automated access:** [1 million is so 2011](https://blog.whatsapp.com/1-million-is-so-2011). WhatsApp's own short post.

## Evidence

Checked on 2026-12-26. The tuning work in 2012 comes from the original slides. Almost everything about 2014 comes from detailed write-ups by others, and is marked ‡. High Scalability itself says that not much is known about the overall architecture.

An earlier version said the record was 2 million and that the team knew Erlang deeply from the start. The slides contradict both. No source proves that the small scope is what *caused* the small team.
