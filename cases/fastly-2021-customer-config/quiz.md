# Knowledge check: Fastly: one customer's valid setting

## fastly-1: root-cause, choice
What is the most accurate description of the cause?

- [ ] A customer entered an invalid configuration
  - The configuration was valid. Fastly said so clearly.
- [ ] A deployment on 8 June introduced a bug
  - The deployment with the bug began on 12 May.
- [x] An older bug was triggered by a valid change
  - Both conditions were necessary. The bug was the fault, and the change was the trigger.
- [ ] A monitoring failure let a small problem grow into a large one
  - Monitoring detected the disruption within one minute.

## fastly-2: reasoning, choice
Fastly detected the problem in 1 minute, took 39 to find the trigger and 9 to begin recovery. Which investment would shorten such an incident most?

- [ ] Faster alerting
  - At most, it saves one minute.
- [x] A searchable record of all changes
  - It must include changes by customers. Diagnosis was by far the longest phase. "What changed just before 09:47?" is the question to speed up.
- [ ] More engineers on call, so that several can search at once
  - Without the right data, more people do not search faster.
- [ ] Faster deployments
  - Disabling the configuration was enough to recover. The fix came hours later.

## fastly-3: architecture, choice
Which change would most directly stop one customer's configuration from affecting all the others?

- [ ] Review customer configurations by hand before they go live
  - It is too slow, and the configuration looked fine.
- [ ] Deploy software more slowly
  - The bug had been in production for weeks.
- [x] Split customers into separate cells
  - The failure would still happen, but only in one cell.
- [ ] Add more edge locations
  - If all of them load the same configuration, all of them fail.

## fastly-4: scenario, open
At 09:47 most of your shared ingress layer returns errors. Your team has not deployed anything for two weeks. Where do you look, and in what order?

**Key points:**
- Changes by others: tenants, customers and other teams, not only your own. {tenant, customer, other team, user change, config change, ingress}
- Correlate the exact start time with every change log you have. {timeline, start time, correlat, just before, log, audit}
- Remember that an old deployment can contain a bug that has only now been triggered. {old deploy, latent, earlier, weeks ago, previous release, dormant}
- Remove the trigger first, and fix the bug afterwards. {trigger, disable, remove, revert, mitigat, roll back}
- Compare working and failing instances to find the difference. {compare, difference, working, healthy, some nodes, unaffected}

**Model answer:** "We changed nothing" is only true of *your* changes. Take the exact start time and search every source of change around it: tenant configuration, certificates, DNS, feature flags, other teams. In Kubernetes, look at Ingress objects and annotations modified shortly before. Compare an instance that works with one that fails. Once you find the likely trigger, disable it, even before you know why it causes harm. Then look for the bug, which may have been deployed weeks ago.

## fastly-5: reasoning, open
A colleague says: "Our canary was healthy for a week, so this release is safe." How do you answer?

**Key points:**
- A canary only exercises the traffic and configuration that exist now. {today, current, existing, only, that exist, seen}
- New inputs can reach untested code later. {new input, later, future, untested, rare, new config}
- It is still valuable: it finds many problems at small scale. {still, valuable, useful, catches, reduces, small}
- Combine it with isolation, fuzzing or a quick off switch. {isolat, fuzz, kill switch, cell, property, off switch, rollback}

**Model answer:** The canary shows that the release works with this week's inputs, and that is worth a lot. It says nothing about a configuration that a customer creates next month. Fastly's bug was triggered 27 days after its deployment began. So keep the canary, and add measures that do not depend on having seen the input: isolation between tenants, fuzzing of the parser, and the ability to disable a feature or a configuration quickly.
