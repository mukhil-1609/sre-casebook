---
title: Zerodha: scaling with common sense
org: Zerodha
year: 2020
kind: architecture
order: 12
difficulty: intermediate
topics: architecture, databases, observability, performance
technologies: PostgreSQL, Redis, Go, Python, ClickHouse, Nomad, AWS
problem: A stock broker sees tenfold bursts of traffic within seconds, and has to serve them with a small team.
decision: Keep the most-read data in memory, run open-source software themselves, and fix the application before adding infrastructure.
takeaway: Use up the simple improvements first. Most slow systems have a slow query, not too few servers.
---
# Zerodha: scaling with common sense

> India's largest stock broker runs on a tech team of about 30 people, open-source software and a habit of fixing the application before adding infrastructure.

## Background and architecture

Zerodha has been India's largest stock broker since 2019. In April 2020 its tech team had 30 people, in a company of about 1,200. In 2023 the CTO spoke of 33.‡

The infrastructure is a hybrid. Physical racks hold the leased lines to the stock exchanges, and AWS runs most of the rest. On AWS they mostly use plain servers and manage databases such as PostgreSQL and Redis themselves.

```mermaid
flowchart LR
  U["Kite trading app"] --> K["Kite API"]
  K -->|"reads"| R[("Redis, in memory<br/>ready-made answers")]
  F["Separate service<br/>fills the cache"] --> R
  PG[("PostgreSQL<br/>and others")] --> F
  K -->|"orders"| O["Order management<br/>on physical racks"] --> X["Stock exchanges"]
  classDef good stroke:#2f9e6e,stroke-width:2.5px
  class R good
```

*A simplified picture, based on several posts. What the app shows comes from memory, and databases stay behind it.*

## The engineering problem

Trading traffic is spiky. Zerodha says that a **tenfold burst within ten seconds** is quite common on a trading platform. Automatic scaling cannot start servers that quickly, so capacity and efficiency have to be there already.

Some figures show the scale:

| | 2020 | 2024 |
|---|---|---|
| Clients | about 2 million | about 14 million |
| Market ticks sent per second, at the peak | about 16 million | about 175 million |
| Order management servers | 13 | 58 |

## What failed or was decided

Zerodha's posts return to a few habits:

- **Open source first**, and run it yourself. Tools must be easy to manage in the long term.
- **A fixed order for scaling**: optimise the software, then use a larger machine, and only then add more machines, because that brings the difficulties of networks with it.
- **Know when to rewrite.** The market data ticker is on its seventh complete rewrite in nine years.
- **Freeze features** when needed, to build the technology properly.

"Boring" would be the wrong word if it means "few tools". The list from 2020 already has more than twenty languages and tools. The rule is *the right tool for the job*, chosen by people who will run it themselves.

## Root cause and mechanism

### Reads never wait for a database

Everything Kite displays comes from a "hot" Redis cache. An answer is stored as ready-made bytes, so most requests need one lookup and no computation. A separate service fills the cache in the background.

Two details are worth copying:

- **Persistence is off** on these Redis instances. The cache can be rebuilt, so writing it to disk would add only risk and delay.
- API responses carry an **ETag**. If nothing has changed, the server answers "304 Not Modified" with no body. This saves terabytes of bandwidth every month.

### Making Postgres do unusual work

In 2021 the reporting database held close to 20 TB, partitioned by month and spread over four nodes. The current financial year is on the main node, and older years are on smaller ones. Some of what they learned:

- Use `EXPLAIN ANALYZE` for every change, and index only what is actually queried.
- Partition by *month*, not by day. Daily partitions made inserts faster and range queries slower.
- `work_mem` applies to *each operation of each connection*. A generous value multiplied by many connections can bring down the server.
- A **second Postgres works as a disposable cache** for reports. Each report becomes its own table. That is tens of millions of tables a day, and all are thrown away at night.
- They turn off automatic vacuuming *only* because their data is loaded in nightly batches, and run it themselves afterwards. On a normal transactional database, that would be dangerous.

## Impact

| Change | Before | After |
|---|---|---|
| Financial data moved from Postgres to ClickHouse | 20 TB | 4 TB |
| Logs moved from Elasticsearch to ClickHouse | 28 billion lines in about 13 TB | about 30 billion lines in 2.5 TB |
| Producing 1.5 million contract notes (PDF) | 8 hours | about 25 minutes |

The financial data took two years to move. These are Zerodha's own figures.

## Diagnosis and resolution

**The logging system that collapsed at peak.** After 2020, Elasticsearch took in logs too slowly at peak times. They tested Loki, but most of their queries timed out. They chose ClickHouse, with Vector to collect the logs.

Then the *new* system failed too: at peak, ClickHouse tables became read-only. The cause was their own use of it. They were inserting rows in many small pieces, while ClickHouse is designed for large ones. Collecting logs into batches first solved it.

**A slow dependency that becomes worse.** Zerodha describes a spiral that many teams know. An upstream service slows down. Requests wait, so your connection pool grows. More connections reach the slow service, and it slows down further.

**Adding shards without a new product.** They split Postgres across nodes with built-in features (snapshots and foreign data wrappers), in less than two hours and outside market hours. They rejected Citus, because it would have meant rewriting hundreds of queries.

## Lessons

**From the authors:**

- Common-sense principles beat complex technologies and methods.
- Most database problems come from poor indexes, poor queries or poor schemas.
- Do not copy other companies' numbers. Comparisons are almost always meaningless.
- Kubernetes would probably not be a sensible trade-off for a small organisation.

**Our reading:**

- *They changed tools often, but never for fashion.* Each replacement in the posts answers a measured problem.
- *Separate data that can be lost from data that cannot.* The disposable cache is fast because losing it does not matter.
- *New tools bring new failure modes.* The logging project needed a second round of learning.

They did change their minds in public. In 2020 they had begun using Kubernetes to make deployments uniform. By 2023 their posts describe Nomad. In 2021 they had no intention of leaving Postgres. By 2024 large workloads had moved. The posts do not explain either change.

## Trade-offs and alternatives

| Option | What you gain | What it costs |
|---|---|---|
| **Run open-source software yourself** | Control, lower fees, deep knowledge | Your team is the support contract |
| Managed databases | Backups, failover and patches included | Higher price, less control and the provider's limits |
| **Serve reads from memory** | Fast and predictable | Memory costs, and data can be slightly old |
| **Optimise first, scale later** | Lasting savings | Needs engineers who understand the database |
| Add servers first | Quick relief | The slow query is still there, now on more machines |

## What to learn from this

You should be able to:

- Explain why autoscaling does not solve a burst that lasts seconds.
- Put these in order, and justify it: larger machine, better index, more machines, cache.
- Describe the connection-pool spiral and name two ways to stop it.
- Say when it is safe to turn off persistence, and when it is not.

## Would this hit us?

- [ ] When does our sharpest burst come, and do we load-test *that shape* or only a gentle average? *Look at:* requests per second at one-second resolution.
- [ ] For our slowest endpoint, have we looked at the query plan and indexes before discussing scaling? *Try:* `EXPLAIN ANALYZE` on the worst one.
- [ ] Do the most common reads touch disk, or a third party, every time?
- [ ] When a dependency slows down, do our connection pools and retries make it worse? *Look at:* pool limits, timeouts and circuit breakers.
- [ ] Which of our tools does nobody on the team understand well?
- [ ] What do our logs cost per month, and who reads them?

**My notes:**

## Themes

- `boring-tech`: open-source tools chosen because the team can run them for years.
- `small-team-leverage`: about 30 people serving millions of clients.
- `protect-the-datastore`: in-memory answers keep the most common reads away from the databases.

## Related cases

- `37signals-cloud-exit`: running your own software, taken one step further to your own hardware.
- `figma-postgres-sharding`: a more elaborate way to shard Postgres.
- `whatsapp-small-team`: a small team with a narrower set of tools.

## Flashcards

**Q:** What does "self-hosted" mean at Zerodha?
**A:** The team runs open-source software itself, on plain EC2 instances and in its data centres, instead of buying managed services. It does not mean avoiding the cloud.
**Q:** How does Zerodha keep its trading app fast to read?
**A:** What the app displays comes from an in-memory Redis cache of ready-made answers, filled in the background. Databases stay behind it.
**Q:** According to Zerodha, what should you do before rebuilding or adding infrastructure?
**A:** Use up the easy application-level optimisations, starting with the database, which is usually the bottleneck.
**Q:** Why does a growing connection pool make a slow dependency worse?
**A:** Waiting requests open more connections, which put more load on the dependency that is already slow.

## Sources

- **Original, read in full:** [Scaling with common sense](https://zerodha.tech/blog/scaling-with-common-sense/). 2020. The best one to begin with.
- **Original, read in full:** [Hello, World!](https://zerodha.tech/blog/hello-world/). 2020, on the team and the stack.
- **Original, read in full:** [Working with PostgreSQL](https://zerodha.tech/blog/working-with-postgresql/). 2021.
- **Original, read in full:** [Logging at Zerodha](https://zerodha.tech/blog/logging-at-zerodha/). 2023, including the mistakes.
- **Original, read in full:** [Infrastructure monitoring at Zerodha](https://zerodha.tech/blog/infra-monitoring-at-zerodha/). 2020.
- **Original, read in full:** [Zerodha's infrastructure upgrades](https://zerodha.com/z-connect/business-updates/zerodhas-infrastructure-upgrades). 2024.
- **Secondary, read in full:** [Business Today on the team](https://www.businesstoday.in/latest/corporate/story/human-decency-no-other-formula-zerodha-cto-kailash-nadh-on-how-they-retain-employees-372857-2023-03-10). 2023.

## Evidence

Every unmarked fact was checked against Zerodha's own posts on 2026-12-26. The stack changed between posts, so dates matter.

An earlier version said that no request in the trading flow touches disk. The posts say this only about data the app *displays*, and do not describe how orders are placed. Claims about a 9:15 AM login rush and about hiring were removed, because the posts do not contain them.
