---
title: CrowdStrike: the 21st input
org: CrowdStrike
year: 2024
kind: incident
order: 3
difficulty: intermediate
topics: security, delivery, resilience
technologies: Windows, Kernel drivers, Endpoint agents
problem: A security content update made a kernel component read past the end of an array, which crashed Windows.
decision: Detection content was delivered separately from the sensor software, without staged deployment.
takeaway: A validator can share the assumption that is wrong. Only a staged rollout catches what nobody imagined.
---
# CrowdStrike: the 21st input

> A security content update made a Windows kernel component read past the end of an array, and an estimated 8.5 million machines crashed.

## Background and architecture

CrowdStrike's Falcon sensor protects computers from attacks. Part of it runs in the Windows **kernel**, so it can see everything and start before malware does.

The sensor receives two kinds of update:

| | Sensor Content | Rapid Response Content |
|---|---|---|
| What it is | Code, shipped in sensor releases | Configuration data in "channel files" |
| How often | With each release | Several times a day |
| Customer control | Could stay one or two versions behind | None that was comparable |

Rapid Response Content is not code. It fills in the fields of a **Template Type**, which is a kind of detection that *is* built into the sensor. A **Content Interpreter** inside the sensor reads the data and applies it.

```mermaid
flowchart LR
  TT["Template Type<br/>defines 21 fields"] --> V["Validator<br/>expects 21,<br/>passes the file"]
  V --> CF["Channel<br/>File 291"]
  CF --> CI["Interpreter<br/>in the kernel"]
  S["Sensor code<br/>supplies 20"] --> CI
  CI --> X["Reads<br/>input 21:<br/>crash"]
  classDef bad stroke:#d1493f,stroke-width:2.5px
  class S,X bad
```

*The type definition said 21. The code supplied 20. The validator checked the content against the wrong number.*

## The engineering problem

Attackers adopt new techniques in hours, and sensor releases take much longer. Separate content lets CrowdStrike respond quickly without shipping new code. This update targeted malicious *named pipes*, a Windows mechanism that attack tools use to communicate.

The cost of that speed is easy to miss: content that is "only data" still decides what kernel code does.

## What failed or was decided

| Date (2024) | Event |
|---|---|
| 28 February | Sensor 7.11 is released with a new Template Type for named pipes. |
| 5 March | It passes a stress test. The first content that uses it goes to production. |
| 8 to 24 April | Three more pieces of content are deployed. All work. |
| 19 July, 04:09 UTC | Two more are deployed. One contains problematic data, and passes validation. |
| 19 July, 05:27 UTC | The file is reverted, 78 minutes later. |

Affected machines were Windows hosts with sensor 7.11 or later that were online in those 78 minutes and received the file. Mac and Linux hosts were not affected.

## Root cause and mechanism

1. The Template Type **defined 21 input fields**, but the sensor code **supplied only 20**.
2. Tests and all earlier content used a *wildcard* for field 21. A wildcard means "match anything", so nothing ever read that input. The mismatch stayed hidden for almost five months.
3. The July content was the first to use a real value for field 21. The interpreter had to read the 21st entry of a 20-entry array.
4. There was no bounds check. The interpreter did check for a null pointer, but the value it found there was not null. It was garbage.
5. Reading an invalid address in kernel mode crashes the whole operating system. Ordinary error handling cannot catch it.

**Why the validator passed it.** The Content Validator assumed that 21 inputs would be supplied. It checked the content against the type definition, and the *definition* was what the code did not match.

**Why testing missed it.** The automated test used 12 cases, and all of them had a wildcard in field 21. The July content was not tested in the interpreter. It shipped on the strength of the March stress test, trust in the validator, and earlier deployments that had gone well.

## Impact

- Microsoft estimated **8.5 million Windows devices**, less than one percent of all Windows machines.
- The effect was far larger than that share suggests, because CrowdStrike is used by enterprises that run critical services.
- Sensors were back to more than 97% of their previous number by 24 July, and to about 99% by 29 July.

## Diagnosis and resolution

The published documents do not say how CrowdStrike found the cause within 78 minutes.

**The revert was the easy part.** A machine that keeps crashing may not stay online long enough to download the good file. CrowdStrike's guidance had steps, in this order:

1. **Reboot, preferably on a wired connection.** Some machines fetched the corrected file before crashing again.
2. **Boot from a recovery image.**
3. **Repair by hand:** find the files matching `C-00000291*.sys` and delete them. Encrypted disks may need a BitLocker recovery key first.

For cloud VMs, that meant detaching the system disk, attaching it to a healthy machine, deleting the file and reattaching it. The alternative was to roll back to an earlier snapshot.

From 22 July, CrowdStrike also used cloud-side techniques that could rescue some machines automatically.

## Lessons

**The authors' findings and fixes:**

| Finding | Fix |
|---|---|
| The number of fields was not checked when the sensor was compiled | A compile-time check |
| No bounds check at run time | Bounds checks added on 25 July |
| Tests did not cover enough kinds of matching | Automated tests with non-wildcard values for every field |
| Logic error in the Content Validator | Corrected and extended |
| New content was not tested inside the interpreter | Every new piece of content now is |
| No staged deployment | Canary, then wider rings with time to observe, plus customer control over delivery |

**Our reading:**

- *Past success was weak evidence.* Four deployments worked because none of them used the broken path.
- *Independent checks must be independent.* The validator and the test data shared one blind spot.
- *Consider how you would recover before deciding how fast to deploy.* Code that can stop a machine from starting deserves the slowest rollout, not the fastest.

## Trade-offs and alternatives

| Option | What you gain | What it costs |
|---|---|---|
| Content to everyone at once | The fastest protection | No chance to stop a bad file |
| **Rings with time to observe** | Most machines never see a bad file | Later rings are protected later |
| Customers choose their ring | Critical systems can wait | Some customers will always be behind |
| Run in user space, not the kernel | A crash affects one process, not the machine | Less visibility and weaker protection today |

CrowdStrike chose rings and customer control. On the last row, it says Windows needs significant work before a strong security product could avoid the kernel.

## What to learn from this

You should be able to:

- Explain the difference between a type definition, the code that implements it and the data that uses it, and how these can drift apart.
- Say why wildcards in test data can hide a missing input.
- Explain why a kernel crash is different from an application crash.
- Describe how you would recover a fleet of machines that do not stay online.

## Would this hit us?

- [ ] Which third-party agents on our hosts update themselves? Can we pin or stage them? *Look at:* security, monitoring and backup agents, and their *content* updates as well as their versions.
- [ ] Do privileged workloads roll out one node pool at a time? *Look at:* the `updateStrategy` of DaemonSets, plus kernel modules, CNI plugins and eBPF agents.
- [ ] If 30% of our hosts would not boot, how would we repair them, and how many per hour? *Try:* time one repair, then multiply.
- [ ] Are disk encryption keys and break-glass credentials stored somewhere that does not depend on those hosts?
- [ ] Do our test fixtures use defaults or wildcards for fields that real data fills in? *Look at:* the last three "it worked in staging" incidents.

**My notes:**

## Themes

- `config-is-deployment`: content updates bypassed the staging that sensor releases had.
- `blast-radius`: there were no rings, and a crash in the kernel takes the whole machine with it.
- `fail-safe-input`: the interpreter read an input without checking that it existed.
- `practise-failure`: some machines needed repair by hand, a path worth timing before you need it.

## Related cases

- `cloudflare-2025-feature-file`: a different consumer, crashed by data of an unexpected shape.
- `cloudflare-2019-regex`: the same conflict between fast protection and safe rollout.
- `netflix-chaos-engineering`: one way to find out how well you recover, before you must.

## Flashcards

**Q:** What was the technical bug in the 2024 CrowdStrike outage?
**A:** Content referred to a 21st input while the sensor supplied only 20, causing an out-of-bounds read in the kernel.
**Q:** Why didn't reverting CrowdStrike's channel file fix machines that had already crashed?
**A:** They had to stay online long enough to download the good file. Some managed it after a reboot. Others kept crashing and needed manual repair.
**Q:** Why is a content validator not a substitute for a canary?
**A:** The validator can have bugs or share the code's wrong assumptions. A canary catches failures nobody predicted.

## Sources

- **Original, read in full:** [Root cause analysis, 6 August 2024 (PDF)](https://www.crowdstrike.com/wp-content/uploads/2024/08/Channel-File-291-Incident-Root-Cause-Analysis-08.06.2024.pdf). Start here.
- **Original, read in full:** [Preliminary post-incident review](https://www.crowdstrike.com/en-us/blog/falcon-content-update-preliminary-post-incident-report/). Has the clearest timeline.
- **Original, read in full:** [Remediation and guidance hub](https://www.crowdstrike.com/falcon-content-update-remediation-and-guidance-hub/). The recovery steps.
- **Original, read in full:** [Microsoft on the outage](https://blogs.microsoft.com/blog/2024/07/20/helping-our-customers-through-the-crowdstrike-outage/). The source of the 8.5 million figure.
- **Secondary, read in full:** [TechTarget on the root cause analysis](https://www.techtarget.com/cybersecurity/news/366602392/CrowdStrike-details-errors-that-led-to-mass-IT-outage).

## Evidence

Every fact was checked against CrowdStrike's and Microsoft's own documents on 2026-12-26.

An earlier version of this page said that no remote fix could reach crashed machines. That was wrong: CrowdStrike's first recovery step was a reboot. The documents do not say how many machines recovered that way and how many needed manual work. That content was not staged is inferred from the findings and fixes.
