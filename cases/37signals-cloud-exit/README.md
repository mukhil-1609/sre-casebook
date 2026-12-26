---
title: 37signals: leaving the cloud
org: 37signals
year: 2023
kind: architecture
order: 13
difficulty: foundation
topics: cloud, architecture, delivery
technologies: AWS, Kubernetes, Kamal, Docker, KVM, Pure Storage
problem: A steady workload cost $3.2 million a year in the cloud, even after years of optimisation.
decision: Buy servers, put them into existing data-centre racks, and replace Kubernetes with a simpler deployment tool.
takeaway: Copy the arithmetic, not the conclusion.
---
# 37signals: leaving the cloud

> With steady workloads and an annual cloud bill of $3.2 million, 37signals bought servers and expects to save more than $10 million over five years.

## Background and architecture

37signals makes Basecamp and the email service HEY. It was never entirely in the cloud. The current Basecamp ran on the company's own servers, in two rented data-centre spaces. HEY and several older applications ran on AWS.

HEY used the typical modern set: Kubernetes (EKS), Aurora, ElastiCache and OpenSearch. This is what 2022 cost:

| Item | 2022 |
|---|---|
| S3 (about 8 PB) | $907,838 |
| EC2 and EKS | $759,983 |
| OpenSearch | $519,959 |
| RDS | $473,196 |
| ElastiCache | $123,852 |
| CloudFront | $66,742 |
| Other | $349,994 |
| **Total** | **$3,201,564** |

This was already after optimisation. The bill had once been twice as large.

## The engineering problem

The cloud's price includes the ability to grow and shrink at any moment. That is worth a lot if you need it. 37signals has stable growth and predictable traffic, so it was paying for flexibility it hardly used.

The second promise was less work. In their experience, managed services still needed management, and the operations team had not become smaller.

The question was whether they could leave *without* hiring more people or making the products less reliable.

## What failed or was decided

In October 2022, co-founder David Heinemeier Hansson (DHH) announced that they would leave. The plan:

- Buy Dell servers for the baseline load, with generous reserve.
- Put them into the racks they already rented.
- Move the applications without rewriting them, because they already ran in containers.
- **Drop Kubernetes** and build something simpler for deployment.

```mermaid
flowchart LR
  subgraph AWS["Before: HEY on AWS"]
    direction TB
    E["EKS"] --- A["Aurora"] --- EC["ElastiCache"] --- OS["OpenSearch"]
  end
  subgraph OWN["After: own servers, two sites"]
    direction TB
    K["Kamal deploys<br/>Docker containers"] --- V["KVM virtual<br/>machines"] --- M["MySQL and Redis,<br/>run by the team"]
  end
  AWS -->|"2023: apps<br/>and databases"| OWN
  S3[("S3, until the<br/>contract ends")] -->|"2025: files"| PS[("Pure Storage<br/>18 PB")]
```

*Applications and databases moved first. Files stayed until a contract ran out.*

## Root cause and mechanism

**Why it was cheaper.** Owning costs a fixed amount, whether or not you use the capacity. So the calculation depends on *steady* use. It also helped that the new servers fitted into racks and power limits they already paid for.

**What replaced Kubernetes.** **Kamal** connects to servers over SSH, starts Docker containers and switches traffic to the new version through a small proxy, with no downtime. It has no cluster to operate.

**How they stay available.** There are two sites, and each can carry the complete load.

**Why files moved last.** The S3 storage was under a **four-year contract** that ran until 30 June 2025. The other services were on one-year terms. The order of the migration followed the contracts, not the technology.

## Impact

| | Amount |
|---|---|
| Servers | about $700,000 in the end, recovered during 2023 |
| Cloud bill | from $3.2 million to $1.3 million a year by October 2024, all of it S3 |
| Projected savings, first estimate | $7 million over 5 years |
| Projected savings, October 2024 | more than $10 million over 5 years |
| Storage to replace S3 | about $1.5 million, plus a little under $1 million for five years of support |

DHH says that customers hardly noticed the move, and that the operations team is still the same size.

In May 2025 The Register reported that the move out of S3 had begun, and that AWS had waived $250,000 in transfer fees.‡

## Diagnosis and resolution

There was no failure to diagnose. The useful part is the order of the steps:

1. **October 2022**: decision announced. **January 2023**: the complete bill published.
2. **Early 2023**: Kubernetes is dropped from the plan, and Kamal is built.
3. **By April 2023**: half of the cloud applications have moved. HEY, the largest, is still to come.
4. **HEY moves in pieces**: databases, caches, mail services and application servers move independently, over a few weeks.
5. **June 2023**: the last application is out, after about six months.
6. **End of 2023**: the last one-year commitments end. 2024 is the first year with full savings.
7. **2025**: almost 6 PB of files are copied over a 40 Gbit/s link, which was expected to take at least three weeks. Missing the end of the contract would have cost $5,000 a day.

The posts report no serious problems. They were written by the people who made the decision, so remember that.

## Lessons

**From the authors:**

- Containers made leaving easy. The work done to *enter* the cloud paid off on the way out.
- They wish they had done the calculation a few years earlier.
- Buy the baseline and rent the spike.

DHH is also clear about when the cloud **is** right:

- You are very small, and it really does save you complexity.
- Your load regularly rises to 5 or 10 times the baseline, or more.
- You cannot predict demand. When HEY launched, they planned for 30,000 sign-ups in six months, and 300,000 came in three weeks.
- You need capacity on another continent today.

**Our reading:**

- *The conditions matter more than the conclusion.* Steady load, a large bill, existing racks and a team that could already run hardware. Remove one, and calculate again.
- *Contracts are architecture.* A four-year commitment decided the order of this migration.
- *Portability is an option you pay for in advance.* Containers and open-source equivalents made it cheap here.

## Trade-offs and alternatives

| Option | What you gain | What it costs |
|---|---|---|
| Stay, and optimise | No migration | They had already done most of it |
| Stay, with longer commitments | Lower prices | Less flexibility, which was the reason to be there |
| **Own servers in rented racks** | The lowest cost for steady load | Purchase up front, a week or more for new hardware, your own spare capacity |
| Own the baseline, rent the peaks | The best of both on paper | Two environments to operate |
| Kubernetes on own servers | Standard tools | A cluster to run. They judged it more than they needed. |

## What to learn from this

You should be able to:

- Name the four conditions that made this work, and say which of them your company meets.
- Build a five-year comparison that includes people, space, spare parts and the cost of moving.
- Explain what Kamal does, and what Kubernetes offers that it does not.
- Argue against this decision, using DHH's own exceptions.

## Would this hit us?

- [ ] What is our ratio of peak to average load? *Look at:* a month of CPU or requests. Close to 1 means that we pay for flexibility we do not use.
- [ ] What are the five largest lines on our bill, and have we right-sized them and used commitment discounts? *Look at:* Cost Explorer or its equivalent.
- [ ] Which proprietary services would be hardest to replace, and what is the open-source equivalent?
- [ ] What would it cost to move our data out, in money and in days? *Try:* divide the amount of data by the real bandwidth.
- [ ] When do our commitments and contracts end? Is that date in anybody's calendar?

**My notes:**

## Themes

- `do-the-arithmetic`: the decision rests on a comparison of five-year costs.
- `boring-tech`: ordinary servers and containers over SSH, without Kubernetes.
- `small-team-leverage`: a simpler deployment tool, so that the same team could run it all.
- `reversible-change`: applications moved one at a time, and HEY moved piece by piece.

## Related cases

- `zerodha-common-sense`: also runs its own software, but mostly on AWS servers.
- `latency-numbers`: another case of doing the arithmetic before the debate.
- `whatsapp-small-team`: few, large machines and a small team.

## Flashcards

**Q:** What kind of workload benefits most from leaving the cloud?
**A:** One that is steady, predictable and large, run by a team that can already operate hardware.
**Q:** What is Kamal?
**A:** 37signals' tool for deploying containers to ordinary servers over SSH with no downtime, without Kubernetes.
**Q:** Why was S3 the last thing 37signals moved?
**A:** It was under a four-year contract that ran until 30 June 2025. The other services had one-year commitments.

## Sources

- **Original, read in full:** [Why we're leaving the cloud](https://world.hey.com/dhh/why-we-re-leaving-the-cloud-654b47e0). October 2022.
- **Original, read in full:** [Our cloud spend in 2022](https://dev.37signals.com/our-cloud-spend-in-2022/). The bill, line by line.
- **Original, read in full:** [The hardware we need for our cloud exit has arrived](https://world.hey.com/dhh/the-hardware-we-need-for-our-cloud-exit-has-arrived-99d66966). April 2023.
- **Original, read in full:** [We have left the cloud](https://world.hey.com/dhh/we-have-left-the-cloud-251760fb). June 2023.
- **Original, read in full:** [The Big Cloud Exit FAQ](https://world.hey.com/dhh/the-big-cloud-exit-faq-20274010). Answers to the usual objections.
- **Original, read in full:** [Our cloud-exit savings will now top ten million over five years](https://world.hey.com/dhh/our-cloud-exit-savings-will-now-top-10-million-over-five-years-c7d9b5bd). October 2024.
- **Original, read in full:** [It's five grand a day to miss our S3 exit](https://world.hey.com/dhh/it-s-five-grand-a-day-to-miss-our-s3-exit-b8293563). March 2025.
- **Secondary, read in full:** [The Register on the S3 move](https://www.theregister.com/2025/05/09/37signals_cloud_repatriation_storage_savings). May 2025.
- **Code, read in part:** [Kamal source](https://github.com/basecamp/kamal).

## Evidence

Every unmarked fact was checked against 37signals' own posts on 2026-12-26. "Other" in the bill is calculated from the total. The size of the operations team and the fees for the data centres are not published, so nobody outside can recalculate the savings. DHH is a strong advocate of this decision.

An earlier version said that files moved last because of their size and the transfer fees. The posts say it was the contract. The sources used here do not confirm that the S3 move was completed.
