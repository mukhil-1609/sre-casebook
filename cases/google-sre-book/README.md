---
title: Google: error budgets and toil
org: Google
year: 2016
kind: practice
status: unread
order: 5
---
# Google: error budgets and toil

> Google's SRE book turned "how reliable should this be?" into a number that both developers and operators agree to be bound by.

## Context

Developers are rewarded for shipping and operators for stability, so they argue about every release. Google's answer was to staff operations with software engineers and to replace the argument with a shared measurement. The book describing this came out in 2016, and a more practical workbook followed in 2018.

## Failure or decision

Three decisions carry most of the weight:

- **100% is the wrong target.** Users cannot tell 99.99% from 100% when their own network is worse than that. Pick a target (SLO), and the remainder is an error budget you can spend.
- **Limit toil.** Each SRE should spend less than 50% of their time on toil: work that is manual, repetitive, automatable, tactical, without lasting value, and grows with the service.
- **Blameless postmortems.** Ask how the system made the mistake possible, not who made it.

## Mechanism

A 99.9% SLO over 30 days allows 0.1% of requests to fail. For a full outage, that is 43.2 minutes.

**Burn rate** is how fast you spend the budget. A rate of 1 uses it up in exactly 30 days. The workbook suggests alerting on several rates at once:

| Burn rate | Long window | Short window | Budget used | Action |
|---|---|---|---|---|
| 14.4 | 1 hour | 5 minutes | 2% | page |
| 6 | 6 hours | 30 minutes | 5% | page |
| 1 | 3 days | 6 hours | 10% | ticket† |

The long window shows the problem is real. The short one makes the alert stop soon after recovery.

The number only works if it has consequences. The workbook's example policy says that when a service uses up its four-week budget, releases stop except for P0 issues and security fixes. Any single incident that uses more than 20% of the budget needs a postmortem.

## Lesson

An SLO without an agreed consequence is only a dashboard. The value lies in deciding, before the incident, what everyone will do when the budget is gone.

## Would this hit us?

- [ ] Do our main services have an SLO that product owners have agreed to, in writing?
- [ ] What happened the last time we missed one? If the answer is "nothing", it is not an SLO.
- [ ] How many pages last month needed no action? Would burn-rate alerts have sent them?
- [ ] What share of last week was toil? Which single task would be worth automating?

**My notes:**

## Themes

- `measure-user-impact`: SLOs measure success as users see it, and settle the speed-versus-stability argument.
- `partial-failure`: some failure is planned for and budgeted.
- `small-team-leverage`: the cap on toil protects time for automation.
- `do-the-arithmetic`: burn-rate thresholds come from simple arithmetic on the budget.

## Flashcards

**Q:** How much full downtime does a 99.9% SLO allow in 30 days?
**A:** 43.2 minutes (0.1% of 43,200 minutes).
**Q:** What does a burn rate of 14.4 sustained for one hour mean for a 30-day budget?
**A:** 2% of the budget is gone. 14.4 × 1 hour ÷ 720 hours = 0.02.
**Q:** Why pair a long window with a short window in a burn-rate alert?
**A:** The long window shows the problem is significant. The short one clears the alert quickly after recovery.
**Q:** What are the marks of toil?
**A:** Manual, repetitive, automatable, tactical, no lasting value, and growing in line with the service.
**Q:** In the SRE Workbook's example policy, what happens when the four-week error budget is spent?
**A:** Changes and releases stop, except for P0 issues and security fixes, until the service is back within its SLO.

## Links

- [Site Reliability Engineering](https://sre.google/sre-book/table-of-contents/) (free online)
- [Eliminating Toil](https://sre.google/sre-book/eliminating-toil/)
- [Alerting on SLOs](https://sre.google/workbook/alerting-on-slos/)
- [Example error budget policy](https://sre.google/workbook/error-budget-policy/)

**Checked (2026-12-25):** toil definition and 50% cap, both paging tiers' burn rates and windows, and the policy, from search excerpts. † marks details from Claude's background knowledge. The arithmetic was worked out here.
