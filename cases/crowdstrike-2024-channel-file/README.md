---
title: CrowdStrike: the 21st input
org: CrowdStrike
year: 2024
kind: incident
status: unread
order: 3
---
# CrowdStrike: the 21st input

> A security content update made a Windows kernel driver read past the end of an array, and millions of machines crashed at boot, where no remote fix could reach them.

## Context

CrowdStrike's Falcon sensor runs partly in the Windows kernel. Sensor releases were tested and customers could stage them. "Rapid Response Content", the detection data in channel files, was updated separately and went to all online machines without that control.†

## Failure or decision

On 19 July 2024 at 04:09 UTC,† CrowdStrike released a new version of Channel File 291. Windows machines that loaded it crashed and went into reboot loops. The file was reverted at 05:27 UTC, 78 minutes later.†

The revert only protected machines that had not crashed yet. Microsoft estimated 8.5 million affected devices.† Many needed someone to boot them into safe mode and delete the file, and BitLocker recovery keys slowed that down.†

## Mechanism

1. A template type defined 21 input fields, but the sensor code supplied only 20.
2. Earlier content used a wildcard for the 21st field, so nothing read it and the mismatch stayed hidden.†
3. The July content was the first to match on the 21st field. The interpreter read beyond the 20-entry array.
4. The Content Validator should have caught this, but its own logic had a bug, so it passed the file.
5. An invalid memory read in kernel mode crashes the operating system. The driver loads at boot, so each restart crashed again.

## Lesson

A validator is one layer, not a guarantee, because it can share the wrong assumption with the code it protects. Staged rollout works even for the bugs nobody imagined.

It also matters where code runs. If a failure stops the machine from booting, you lose the remote access you would use to fix it. Such code needs the slowest rollout, not the fastest.

## Would this hit us?

- [ ] Which third-party agents on our hosts update themselves? Can we pin or stage them?
- [ ] Do we run privileged DaemonSets, kernel modules or eBPF agents? Do they roll out one node pool at a time?
- [ ] If 30% of our hosts would not boot, how would we fix them? How many per hour?
- [ ] Are disk encryption keys and break-glass credentials stored somewhere that does not depend on those hosts?

**My notes:**

## Themes

- `config-is-deployment`: content updates bypassed the staging that sensor releases had.
- `blast-radius`: every online machine received the file, and a kernel crash took the whole host with it.
- `fail-safe-input`: the interpreter had no bounds check because it trusted the validator.
- `practise-failure`: recovery needed hands on millions of machines, which few companies had rehearsed.

## Flashcards

**Q:** What was the technical bug in the 2024 CrowdStrike outage?
**A:** Content referred to a 21st input while the sensor supplied only 20, causing an out-of-bounds read in the kernel.
**Q:** Why didn't reverting CrowdStrike's channel file fix machines that had already crashed?
**A:** They crashed at boot, before they could fetch the revert, so many needed manual recovery.
**Q:** Why is a content validator not a substitute for a canary?
**A:** The validator can have bugs or share the code's wrong assumptions. A canary catches failures nobody predicted.

## Links

- [Root cause analysis, August 2024 (PDF)](https://crowdstrike.com/wp-content/uploads/2024/08/Channel-File-291-Incident-Root-Cause-Analysis-08.06.2024.pdf) (original)
- [CrowdStrike remediation hub](https://www.crowdstrike.com/blog/statement-on-falcon-content-update-for-windows-hosts/)
- [TechTarget on the root cause analysis](https://www.techtarget.com/cybersecurity/news/366602392/CrowdStrike-details-errors-that-led-to-mass-IT-outage)

**Checked (2026-12-25):** 21 versus 20 inputs, out-of-bounds read and validator bug, from search excerpts of the root cause analysis. TechTarget reports more than 8 million systems. † marks details from Claude's background knowledge.
