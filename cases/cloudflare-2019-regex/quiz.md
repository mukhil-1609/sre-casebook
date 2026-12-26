# Knowledge check: Cloudflare: one regex, every CPU

## cf19-1: root-cause, choice
The rule was deployed in simulate mode, which blocks nothing. Why did it still cause an outage?

- [ ] Simulate mode was switched off by mistake halfway through the rollout
  - The mode worked as designed. It never blocked a request.
- [x] The rule was still evaluated, and that was the cost
  - Dry-run modes remove the effect of a change. They do not remove its cost.
- [ ] Logging every match filled the disks of the edge servers
  - The exhausted resource was CPU, not disk.
- [ ] Simulated rules were run twice, once for each mode
  - Nothing in the postmortem says so. One evaluation was already too expensive.

## cf19-2: reasoning, choice
Which input is worst for the pattern `.*.*=.*` in a backtracking engine?

- [ ] A short string with one `=` near the start
  - The engine finds a match quickly and stops.
- [ ] A long string with many `=` characters
  - Plenty of ways to match means it succeeds early.
- [x] A long string with no `=` at all
  - The engine must try every way of splitting the text before it can report failure. Cloudflare counted 4,067 steps for only 20 characters.
- [ ] An empty string
  - There is nothing to split, so it fails at once.

## cf19-3: architecture, choice
Your security team says WAF rules must reach production within minutes. Which release process fits best?

- [ ] Everything goes global at once, after a more thorough test suite in CI
  - Better tests help, but they only catch problems somebody thought of.
- [ ] Every rule waits a day in a canary region
  - This gives up the speed that active attacks require.
- [x] Staged by default, fast path for active attacks
  - This is what Cloudflare moved to. The change that broke 2019 was not an emergency.
- [ ] Only senior engineers may push rules globally
  - The 2019 change was reviewed and approved. Seniority does not reveal CPU cost.

## cf19-4: scenario, open
It is 14:00. CPU is at 100% on every edge server in the world, and customers see 502 errors. You suspect a WAF rule that was released 18 minutes ago, but you cannot log in to the control panel, because login depends on the platform that is down. What do you do, in what order, and why?

**Key points:**
- Mitigate before you understand: switch off the rule, or the whole WAF. {kill switch, disable, turn off, switch off, roll back, rollback, revert, terminate}
- Use a break-glass path that does not depend on the failing platform. {break-glass, break glass, bypass, out-of-band, out of band, emergency access, direct access, console}
- Confirm recovery with user-facing signals such as traffic, errors and CPU. {monitor, metric, confirm, verify, error rate, traffic, dashboards}
- Keep customers informed while you work. {status page, communicat, customers, inform}
- Re-enable carefully: test the fix in one place first. {canary, one location, one city, one region, staged, gradual}

**Model answer:** Accept being without a WAF for a while, because the outage is certain and an attack is only possible. Use the emergency access that does not go through your own platform, and turn off the WAF everywhere. Watch traffic and CPU return to normal. Cloudflare did this in two minutes once people had access. Only then study the rule. Test the fix in one location without important traffic, then re-enable. Afterwards, ask why login depended on the edge and when the bypass was last practised.

## cf19-5: root-cause, open
Someone writes in the postmortem: "Root cause: an engineer wrote a bad regex." Explain why that is not good enough, and give at least three other causes.

**Key points:**
- A single cause hides the conditions that made the mistake possible. {single, one cause, system, condition, blame, allowed, contribut}
- The regex engine had no guaranteed limit on its running time. {engine, pcre, linear, re2, guarantee, backtrack}
- A CPU protection had been removed by mistake weeks earlier. {protection, refactor, removed, safeguard, limit}
- The tests did not measure CPU cost. {test, cpu cost, performance, profil}
- A non-emergency rule could go global with no staged rollout. {staged, canary, global, rollout, at once}

**Model answer:** The engineer's mistake was ordinary. The system turned it into a global outage. Cloudflare listed eleven contributing causes, among them an engine with no complexity guarantee, a CPU protection lost in a refactor, tests that checked only correctness, a procedure that allowed a non-emergency change to go global, a slow rollback, and internal tools behind the failing platform. If you fix only the regex, the next expensive rule causes the same outage.
