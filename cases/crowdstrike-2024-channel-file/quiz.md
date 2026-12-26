# Knowledge check: CrowdStrike: the 21st input

## crowd-1: root-cause, choice
The mismatch between 21 defined inputs and 20 supplied ones existed from February. Why did nothing fail until July?

- [ ] Most of the affected machines had not yet installed the new sensor version
  - The sensor was in use, and content for it was deployed in March and April.
- [x] Earlier content never read field 21
  - It used a wildcard there, which matches anything and needs no value. The July content was the first that needed one.
- [ ] A bounds check was removed in July
  - There was no bounds check before, either. It was added afterwards.
- [ ] Windows changed its memory protection in July
  - Nothing of the kind is mentioned.

## crowd-2: reasoning, choice
What does this incident show about validators?

- [ ] They are not worth building
  - They catch many mistakes. They just cannot be the only layer.
- [ ] They must run on the customer's machine, not on the vendor's build servers
  - Where it runs does not matter if its assumption is wrong.
- [x] They can share a wrong assumption with the code
  - The validator expected 21 inputs, like the definition. The code supplied 20.
- [ ] They should be written by a different vendor
  - Independence helps, but the real check is to run the content in the real interpreter.

## crowd-3: architecture, choice
Which measure would have limited the damage even though nobody knew about the bug?

- [ ] An additional test with a real, non-wildcard value in field 21
  - It would have found the bug, but only because we now know where to look.
- [ ] A more thorough code review
  - This, too, depends on somebody noticing.
- [x] Releasing content to a small ring first
  - The only option here that needs no knowledge of the fault.
- [ ] A faster way to revert the file
  - The revert took 78 minutes. Even a quick one would not have helped machines that kept crashing.

## crowd-4: scenario, open
A security agent on 4,000 of your Linux nodes has received a bad update, and about a third of them no longer boot. Describe your first two hours.

**Key points:**
- Stop the spread: block or pin the update for nodes that still work. {block, pin, stop the, pause, disable update, prevent, spread}
- Set priorities: restore the most important services first. {priorit, critical, important, triage, tier}
- Replace nodes instead of repairing them, where possible. {replace, recreate, new node, autoscal, reimage, image, rebuild, terraform}
- For nodes that must be repaired, work out a tested procedure and automate it. {automat, script, rescue, recovery, detach, snapshot, procedure, runbook}
- Check access to disk encryption keys and break-glass credentials. {key, credential, encrypt, break-glass, break glass, access}

**Model answer:** First protect the healthy two thirds: block the update at the source or the network. Then sort the broken nodes by what they run. Stateless Kubernetes nodes should be replaced from a clean image without the agent's update, not repaired. For nodes with local data, test a repair on one machine, for example detach the disk, delete the file and reattach it. Time it, multiply by the number of machines, and automate. Check early that disk keys and credentials are available without those machines. Report progress in services restored, not in machines.

## crowd-5: architecture, open
Your team wants *fast* updates for detection rules and *safe* updates. Propose a process that provides both, and say what you give up.

**Key points:**
- Rings: internal machines first, then a small share, then the rest. {ring, canary, staged, stages, phased, internal}
- Automatic promotion and rollback, based on health signals from real machines. {health, automatic, metric, rollback, roll back, telemetry, heartbeat}
- Time in each ring that is long enough to notice a crash loop. {bake, soak, wait, time to, observe, minutes, hours}
- Let owners of critical systems choose a later ring. {customer, opt, choose, control, later ring}
- The cost: later rings are protected later. {slower, delay, later, cost, trade, exposed}

**Model answer:** Release to your own machines, then to 1%, then in growing rings. Promote automatically if machines keep reporting, and roll back if heartbeats drop. That last signal matters, because a crashed machine sends no error. Give owners of critical systems a later ring, with an emergency path for active attacks that still includes the first ring. What you give up is some hours of protection for the last ring. Compare that with the cost of a crashed fleet.
