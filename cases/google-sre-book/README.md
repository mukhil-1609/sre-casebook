---
title: Google: error budgets and toil
org: Google
year: 2016
kind: practice
order: 5
difficulty: foundation
topics: reliability, observability, delivery
technologies: SLOs, Alerting, Prometheus
problem: Developers were judged on speed and operators on stability, so releases became a negotiation.
decision: Agree on a reliability target below 100%, and spend the difference on change.
takeaway: An SLO matters only if everyone has agreed what happens when it is missed.
---
# Google: error budgets and toil

> Google's SRE book turned "how reliable should this be?" into a number that developers and operators both agree to be bound by.

## Background and architecture

At Google, product developers are largely evaluated on how fast they ship, and Site Reliability Engineers (SREs) on how reliable the service is. Those goals pull in opposite directions. Each side also knows things the other does not, which the book says makes the tension worse.

The arrangement the book describes has three roles:

```mermaid
flowchart LR
  PM["Product management<br/>sets the SLO"] --> B["Error budget<br/>1 minus the SLO"]
  MON["Monitoring<br/>neutral measurement"] --> B
  B -->|"budget left"| REL["Release new features"]
  B -->|"budget spent"| FIX["Stop releases,<br/>work on reliability"]
  FIX -->|"service recovers"| B
  classDef good stroke:#2f9e6e,stroke-width:2.5px
  classDef bad stroke:#d1493f,stroke-width:2.5px
  class REL good
  class FIX bad
```

*The people who want to ship and the people who want stability read the same number, which neither of them controls.*

Three terms you need:

- **SLI**: a measurement, such as the share of requests that succeed.
- **SLO**: the target for it, such as 99.9% over 30 days.
- **Error budget**: what is left, here 0.1%.

Google usually measures *successful requests*, not uptime, because a global service is almost always at least partly up.

## The engineering problem

More reliability always sounds better, but it is not free. The book says one further step in reliability may cost **100 times more** than the step before.

At some point users stop noticing. Someone on a phone that is 99% reliable cannot tell a service at 99.99% from one at 99.999%.

Without an agreed target, every release is a debate about feelings. Whoever argues better wins, and nobody learns whether the risk was sensible.

## What failed or was decided

**1. 100% is the wrong target.** A target is both a minimum *and* a maximum. Being far more reliable than promised means you could have moved faster.

**2. Limit toil.** SREs aim to spend less than 50% of their time on **toil**, averaged over a few quarters. The rest is engineering that reduces future toil or improves the service. Toil is work that is:

- manual,
- repetitive,
- automatable,
- tactical (reacting, not planning),
- without lasting value, and
- growing in line with the service.

Not all toil has every mark. Meetings are not toil, they are *overhead*.

**3. Blameless postmortems.** Assume everyone acted with good intentions and the information they had. Then ask what allowed it to happen.

## Root cause and mechanism

### The arithmetic

An SLO of 99.9% over 30 days allows 0.1% failure. For a complete outage, that is 43.2 minutes. If only a tenth of requests fail, it lasts ten times as long.

### Burn rate

**Burn rate** is how fast you spend the budget. At a rate of 1, the budget lasts exactly 30 days. At 14.4, two percent is gone in one hour, because 14.4 × 1 ÷ 720 hours = 0.02.

The workbook recommends alerting on several rates at once. For a 99.9% SLO:

| Action | Long window | Short window | Burn rate | Budget used |
|---|---|---|---|---|
| Page | 1 hour | 5 minutes | 14.4 | 2% |
| Page | 6 hours | 30 minutes | 6 | 5% |
| Ticket | 3 days | 6 hours | 1 | 10% |

Both windows must exceed the rate before the alert fires:

- The **long window** shows that the problem is significant.
- The **short window**, 1/12 of the long one, shows that it is *still happening*. Without it, the first alert would keep firing for up to an hour after the repair. With it, it stops after about five minutes.

### Consequences

The workbook contains an example policy for a fictional service:

- **Within the SLO**: releases proceed.
- **Four-week budget spent**: all changes and releases stop, except P0 issues and security fixes, until the service is back within its SLO.
- **One incident uses more than 20%**: a postmortem is required, with at least one P0 action.
- **Disagreement**: the CTO decides.

It also has exceptions. For example, the team does not have to switch to reliability work if a company-wide network problem used the budget.

## Impact

- Google says that changes cause about **70% of its outages**, which is why the policy acts on releases.
- In Google's surveys, SREs spent about **33%** of their time on toil on average. Individuals ranged from 0% to 80%.
- The book credits its postmortem culture with fewer outages, but gives no figures.

## Diagnosis and resolution

There was no single incident here. The useful question is how to tell whether an SLO is working, and the workbook is candid about where its method breaks down:

| Situation | What goes wrong | Options |
|---|---|---|
| Very little traffic | At 10 requests an hour, one failure is a burn rate of 1,000 | Synthetic traffic, combining services, client retries or a lower SLO |
| A low target, such as 90% | A total outage burns too slowly to trigger the 2% page | Different thresholds |
| A very high target, such as 99.999% | A total outage spends the month's budget in 26 seconds | No alert is fast enough. Prevent it by design. |

**When to write a postmortem.** Agree on this beforehand. The book's triggers include visible downtime beyond a threshold, any data loss, an on-call engineer having to step in, slow resolution, and a problem that monitoring missed.

## Lessons

**From the authors:**

- Error budgets work only if SREs have the authority to stop launches when the SLO is broken.
- Failures of networks and data centres also use the budget. Everyone shares the uptime.
- The policy is not a punishment. It is permission to work on reliability when the data says so.
- A postmortem that nobody reviews might as well not exist.

**Our reading:**

- *The number is the easy part.* The agreement about consequences, made on a calm day, is the actual invention.
- *Alert on what users lose, not on what machines feel.* A CPU at 90% with happy users is not a page.

## Trade-offs and alternatives

| Option | What you gain | What it costs |
|---|---|---|
| Full freeze when the budget is spent | Clear and hard to argue with | May block harmless changes |
| Slow down or roll back as the budget runs low | Avoids sudden stops | Needs judgement, so the debate returns |
| Loosen the SLO | Honest, if users were happy anyway | Tempting for the wrong reasons |
| Threshold alerts on CPU, memory or errors | Simple to set up | Many pages that need no action |

The book describes the first three. Threshold alerts are the common starting point that burn rates replace.

## What to learn from this

You should be able to:

- Work out the downtime that an SLO allows, and the budget used by a partial outage.
- Explain to a developer why 99.9% can be better for them than 99.99%.
- Explain what the long and the short window each do.
- Sort last week's work into toil, overhead and engineering.
- Draft a half-page error budget policy with real consequences.

## Would this hit us?

- [ ] Do our main services have an SLO that product owners have agreed to, in writing?
- [ ] What happened the last time we missed one? If the answer is "nothing", it is a wish, not an SLO.
- [ ] How many of last month's pages needed no action? *Look at:* the alert history. Would burn-rate alerts have sent them?
- [ ] What share of last week was toil, and which task would be most worth automating? *Try:* keep a tally for five days.
- [ ] Who is allowed to stop a release, and has that person ever done it?

**My notes:**

## Themes

- `measure-user-impact`: SLOs measure success as users see it, and settle the speed-versus-stability argument.
- `partial-failure`: some failure is planned for and budgeted.
- `small-team-leverage`: the cap on toil protects time for automation.
- `do-the-arithmetic`: burn-rate thresholds come from simple arithmetic on the budget.

## Related cases

- `netflix-chaos-engineering`: another way to make reliability a measurable property, using a user-facing metric.
- `cloudflare-2019-regex`: an example of what a postmortem with eleven contributing causes looks like.
- `latency-numbers`: the same habit of doing the arithmetic before the argument.

## Flashcards

**Q:** How much full downtime does a 99.9% SLO allow in 30 days?
**A:** 43.2 minutes (0.1% of 43,200 minutes).
**Q:** What does a burn rate of 14.4 sustained for one hour mean for a 30-day budget?
**A:** 2% of the budget is gone. 14.4 × 1 hour ÷ 720 hours = 0.02.
**Q:** Why pair a long window with a short window in a burn-rate alert?
**A:** The long window shows the problem is significant. The short one shows it is still happening, so the alert clears soon after recovery.
**Q:** What are the marks of toil?
**A:** Manual, repetitive, automatable, tactical, no lasting value, and growing in line with the service.
**Q:** In the SRE Workbook's example policy, what happens when the four-week error budget is spent?
**A:** Changes and releases stop, except for P0 issues and security fixes, until the service is back within its SLO.

## Sources

- **Original, read in full:** [Embracing Risk](https://sre.google/sre-book/embracing-risk/). Error budgets, chapter 3 of the book.
- **Original, read in full:** [Eliminating Toil](https://sre.google/sre-book/eliminating-toil/). Chapter 5.
- **Original, read in full:** [Postmortem Culture](https://sre.google/sre-book/postmortem-culture/). Chapter 15.
- **Original, read in full:** [Alerting on SLOs](https://sre.google/workbook/alerting-on-slos/). From the workbook, with every step from bad alerts to good ones.
- **Original, read in full:** [Example error budget policy](https://sre.google/workbook/error-budget-policy/). Two pages worth copying.
- **Original, not read for this page:** [The whole book, free online](https://sre.google/sre-book/table-of-contents/).

## Evidence

Every fact was checked against these five chapters on 2026-12-26. The one exception is the year of the book, 2016, which is general knowledge and does not appear in them.

The chapters use different periods: a quarter in the book, 30 days for alerting and four weeks in the policy. The alert thresholds are described as reasonable starting numbers for a 99.9% SLO, not universal values.
