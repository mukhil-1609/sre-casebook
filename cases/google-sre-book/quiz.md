# Knowledge check: Google: error budgets and toil

## sre-1: reasoning, choice
Your SLO is 99.9% over 30 days. For how long can 10% of requests fail before the budget is spent?

- [ ] 4.3 minutes
  - A partial outage lasts longer than a full one, not shorter.
- [ ] 43 minutes
  - That is the limit for a *complete* outage.
- [x] About 7.2 hours
  - 43.2 minutes ÷ 0.1 = 432 minutes, which is 7.2 hours.
- [ ] 3 days
  - That would use the budget ten times over.

## sre-2: architecture, choice
What does the *short* window add to a burn-rate alert?

- [ ] It makes the alert fire sooner
  - Both windows must exceed the threshold, so it cannot make the alert earlier.
- [ ] It catches problems that are too small for the long window
  - Small problems are the job of the lower burn rates.
- [x] It makes the alert stop soon after recovery
  - It confirms that the problem is still happening. Without it, the one-hour window would stay above the threshold long after the repair.
- [ ] It reduces the amount of data to store
  - It adds a query. Storage is not the reason.

## sre-3: scenario, choice
Your service has used its whole error budget. The product manager asks for one more release, with a popular feature. Under the workbook's example policy, what happens?

- [ ] It goes out, because the feature is popular
  - Popularity is not one of the exceptions.
- [x] It waits until the service is back within its SLO
  - Only P0 issues and security fixes are exempt. The agreement is valuable because it was made before the disagreement.
- [ ] It goes out if the SRE on call approves it and stays available
  - In the example policy, disagreements go up to the CTO, not down to the person on call.
- [ ] It waits for the next quarter
  - The rule is tied to the SLO, not to the calendar.

## sre-4: architecture, open
Write a short error budget policy for a service you know. What must it contain so that it still works during an argument?

**Key points:**
- An SLO based on something users notice, with a period. {slo, 99, availability, latency, user, target, period, days, window}
- A clear consequence when the budget is spent. {freeze, stop, halt, no release, consequence, pause}
- Exceptions, written down in advance. {exception, security, p0, except, unless}
- A named person who decides when people disagree. {decide, escalat, cto, owner, who, manager}
- Agreement by product *and* engineering before it is needed. {agree, product, sign, both, advance, before}

**Model answer:** For example: "99.9% of checkout requests succeed within 1 second, over 28 days. When the budget is spent, only security fixes and P0 repairs are released until we are back within the target. An incident that uses more than 20% of the budget needs a postmortem with at least one P0 action. Outages of the payment provider do not trigger the freeze. The head of engineering decides disputes. Agreed by product and platform on this date." The exceptions and the signature are what make it survive a bad day.

## sre-5: scenario, open
Your team of six receives 40 pages a week. Most resolve themselves. What do you do, and how do you know that it worked?

**Key points:**
- Measure first: how many pages needed any action? {measure, count, how many, categor, review, action}
- Delete or downgrade alerts that nobody acts on. {delete, remove, downgrade, ticket, silence, tune}
- Alert on symptoms that users feel, using burn rates, not on causes such as CPU. {burn, slo, symptom, user, error budget}
- Automate the repetitive fixes, which are toil. {automat, toil, script, self-heal}
- Track the result: pages per shift and incidents missed. {track, compare, per week, per shift, missed, after}

**Model answer:** Label every page from the last month: needed action, resolved itself, or duplicate. Remove or turn into tickets the ones nobody acts on. Replace threshold alerts on CPU and memory with multi-window burn-rate alerts on two or three SLOs. Automate the most frequent manual fix. Then compare pages per shift, and check that no real incident was missed. If users report a problem before an alert does, your symptoms are incomplete.
