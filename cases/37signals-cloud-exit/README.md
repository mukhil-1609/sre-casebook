---
title: 37signals: leaving the cloud
org: 37signals
year: 2023
kind: architecture
status: unread
order: 13
---
# 37signals: leaving the cloud

> With steady workloads and an annual cloud bill of $3.2 million, 37signals bought servers and expects to save more than $10 million over five years.

## Context

37signals makes Basecamp and HEY. Its products have steady, predictable traffic, and the company already had an operations team and space in data centres.† In 2022 its cloud bill came to $3,201,564.

## Failure or decision

In autumn 2022, co-founder David Heinemeier Hansson (DHH) announced the move, and in 2023 the applications came home.

| | Figure |
|---|---|
| Cloud bill, 2022 | $3.2 million |
| Dell servers | about $700,000 (first estimate $600,000) |
| Projected savings, first estimate | $7 million over 5 years |
| Projected savings, October 2024 | more than $10 million over 5 years |
| S3 bill | just under $1.5 million a year |
| Replacement storage | about $1.5 million for 18 PB of Pure Storage, plus just under $1 million of support over 5 years |

DHH says the server cost was recovered during 2023, and that the operations team stayed the same size.

## Mechanism

**The cloud charges for flexibility.** That is good value when load is unpredictable or the company is young. For a flat load, you pay for flexibility you never use.

**The exit had to be cheap to operate.** Instead of running Kubernetes, the team built **Kamal**, which deploys containers to ordinary servers over SSH, with a proxy that switches traffic without downtime.

**Data came last.** Applications moved first and storage much later, because moving petabytes is slow and egress is expensive. AWS waived about $250,000 in egress fees.

## Lesson

Do not copy the conclusion, copy the arithmetic. It worked here because of four conditions: steady load, a large bill, people who could already run hardware, and few dependencies on proprietary services. Remove one, and the answer may change.

These figures come from the company itself, and DHH argues for this publicly. Treat them as an honest account by an enthusiast.

## Would this hit us?

- [ ] What is our ratio of peak to average load? Close to 1 means we pay for flexibility we do not use.
- [ ] What are the five largest lines on our bill? Have we tried right-sizing and committed-use discounts first?
- [ ] Which proprietary services would be hardest to replace?
- [ ] What would it cost to move our data out, in money and in days?

**My notes:**

## Themes

- `do-the-arithmetic`: the decision rests on a comparison of five-year costs, not on principle.
- `boring-tech`: ordinary servers and containers over SSH, without Kubernetes.
- `small-team-leverage`: they built Kamal so that the same team could run it all.
- `reversible-change`: applications moved first, and petabytes of data much later.

## Flashcards

**Q:** What kind of workload benefits most from leaving the cloud?
**A:** One that is steady, predictable and large, run by a team that can already operate hardware.
**Q:** What is Kamal?
**A:** 37signals' tool for deploying containers to ordinary servers over SSH with no downtime, without Kubernetes.
**Q:** Why was S3 the last thing 37signals moved?
**A:** Petabytes are slow to move, egress is expensive, and replacement storage needed a large separate purchase.

## Links

- [Our cloud-exit savings will now top ten million over five years](https://world.hey.com/dhh/our-cloud-exit-savings-will-now-top-10-million-over-five-years-c7d9b5bd) (original, 2024)
- [The Big Cloud Exit FAQ](https://world.hey.com/dhh/the-big-cloud-exit-faq-20274010) (original)
- [It's five grand a day to miss our S3 exit](https://world.hey.com/dhh/it-s-five-grand-a-day-to-miss-our-s3-exit-b8293563) (original, 2025)
- [The Register on the S3 move](https://www.theregister.com/2025/05/09/37signals_cloud_repatriation_storage_savings)
- [Kamal source](https://github.com/basecamp/kamal)

**Checked (2026-12-25):** all figures, from search excerpts of DHH's posts and press coverage, plus the Kamal README. † marks details from Claude's background knowledge.
