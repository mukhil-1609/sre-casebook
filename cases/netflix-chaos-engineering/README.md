---
title: Netflix: break it on purpose
org: Netflix
year: 2011
kind: practice
status: unread
order: 6
---
# Netflix: break it on purpose

> Netflix turns off its own production servers, and practises losing whole regions, so that real failures are routine.

## Context

After moving to AWS, Netflix ran on many instances that could disappear at any time. Engineers agreed that services should survive that, but agreement did not make it true. Failures were rare enough for weaknesses to stay hidden until a bad night.

## Failure or decision

Netflix made failure frequent. **Chaos Monkey** picks an instance at random from each cluster and turns it off, without warning, during business hours. Others followed: **Latency Monkey** added delays between services, and **Chaos Kong** simulates the loss of a whole AWS region.

On 20 September 2015, DynamoDB in us-east-1 had elevated errors from about 2:13 to 7:10 AM PDT, and the trouble spread to other AWS services. Netflix moved traffic out of the region, which it had already practised.

## Mechanism

Chaos engineering is an experiment, not random damage:

1. Define **steady state** as a measurable output. Netflix uses stream starts per second.†
2. State the hypothesis that it stays steady in both a control group and an experimental group.
3. Introduce something real, such as a dead instance, a slow dependency or a lost region.
4. Look for a difference between the groups. Finding one means finding a weakness.
5. Automate it, because systems change and old results expire.

Run it in production where possible, since staging lacks real traffic. Limit the number of users exposed, and have a way to stop.

## Lesson

The tool matters less than the incentive. When instances vanish every weekday, every team designs for it without being told.

Start small. Without good monitoring and a stop button, chaos engineering is just an outage.

## Would this hit us?

- [ ] What happens if we delete one pod of each critical service now? Would we be comfortable doing it at 11 AM?
- [ ] Which single metric tells us that users are fine?
- [ ] When did we last fail over a database or a zone on purpose? How long did it take?
- [ ] Do our calls have timeouts, retries with backoff, and a fallback? Has anyone added 2 seconds of latency to check?

**My notes:**

## Themes

- `practise-failure`: instance loss happens every weekday, and region loss is rehearsed.
- `measure-user-impact`: experiments are judged by a user-facing output, not by CPU graphs.
- `blast-radius`: experiments expose a small share of traffic, and region failover contains AWS outages.
- `partial-failure`: services must assume that any instance can vanish.

## Flashcards

**Q:** Why does Chaos Monkey run during business hours?
**A:** So that weaknesses appear while engineers are at work and ready to respond, not at 3 AM.
**Q:** What is "steady state" in chaos engineering?
**A:** A measurable output showing that the system works for users, used as the baseline for an experiment.
**Q:** What does Chaos Kong simulate?
**A:** The loss of an entire AWS region.
**Q:** What do you need before running a chaos experiment in production?
**A:** A steady-state metric, a hypothesis, a limited number of exposed users, and a way to stop it.

## Links

- [The Netflix Simian Army](https://techblog.netflix.com/2011/07/netflix-simian-army.html) (original, 2011)
- [Principles of Chaos Engineering](https://principlesofchaos.org/)
- [Chaos Monkey source and docs](https://github.com/Netflix/chaosmonkey)
- [The Antifragile Organization, ACM Queue](https://queue.acm.org/detail.cfm?id=2499552)

**Checked (2026-12-25):** what each tool does, business hours, the principles and the 2015 event, from search excerpts and the Chaos Monkey README. † marks details from Claude's background knowledge.
