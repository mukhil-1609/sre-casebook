---
title: Netflix: break it on purpose
org: Netflix
year: 2011
kind: practice
order: 6
difficulty: intermediate
topics: resilience, distributed-systems, cloud, reliability
technologies: AWS, Chaos Monkey, Spinnaker, Fault injection
problem: A system that changes hundreds of times a day cannot be copied into a test environment, so nobody knew how it would fail.
decision: Run controlled failure experiments in production, with real users, all the time.
takeaway: Confidence in a recovery path expires. Test it often, in small doses, against a metric users care about.
---
# Netflix: break it on purpose

> Netflix turns off its own production servers and practises losing whole regions, so that engineers design for failure as a matter of course.

## Background and architecture

Netflix has two main parts. Its own content delivery network streams the video. The **control plane**, which runs on AWS, does everything else: login, recommendations, search and starting playback. Chaos engineering is mainly about the control plane.

In 2016 the control plane was replicated across three AWS regions. If one failed, traffic could be moved to another.

```mermaid
flowchart TB
  U["Members"] --> R{"Traffic<br/>routing"}
  R --> A["Region A"]
  R --> B["Region B"]
  R -.->|"Chaos Kong moves<br/>this traffic away"| C["Region C"]
  subgraph A2["Inside a region"]
    direction LR
    S1["Service"] -->|"injected delay<br/>or error"| S2["Bookmarks"]
    M["Chaos Monkey<br/>ends an instance"] -.-> S1
  end
  A --- A2
  classDef bad stroke:#d1493f,stroke-width:2.5px
  class C,M bad
```

*Three sizes of failure: one instance, one dependency and one region.*

## The engineering problem

Netflix engineers pushed code and changed configuration **hundreds of times a day**. Services were built by many teams, and each depended on others.

A complete copy for testing was not possible. Staging does not have the same traffic, data or configuration, and by the time you had copied production, it would have changed.

So the interesting question was not "is each service correct?" but "what does the whole system do when a part misbehaves?" Only the real system can answer that.

## What failed or was decided

Netflix chose to *experiment on production*. Three kinds of experiment matter here:

- **Chaos Monkey** ends instances at random, on workdays, during normal working hours, when engineers can respond quickly. It has existed since about 2010 or 2011.‡
- **Failure injection** makes requests between services slow or makes them fail, to check that the system degrades gracefully.
- **Chaos Kong** simulates the loss of an entire AWS region. In 2016 it ran once a month.

Chaos Monkey is gentler than its reputation. Each workday it flips a biased coin for every group of instances. By default a group loses one instance every *two days* on average, and never more than one a day. Teams can opt out.

Chaos Kong does not switch a region off. It moves the traffic, as a real failover would.

## Root cause and mechanism

A chaos experiment has the shape of a scientific one:

1. **Define steady state** as a measurable output. Netflix uses **SPS**, the number of streams started per second. It reflects whether people can watch, not whether machines are busy.
2. **State a hypothesis**: SPS will be about the same in a control group and an experimental group.
3. **Introduce something real**: a dead instance, a slow dependency, a lost region.
4. **Look for a difference.** If there is one, you have found a weakness before it found you.

The Netflix paper gives this example. Suppose the *bookmarks* service, which remembers where you stopped watching, fails:

- Hypothesis: losing bookmarks does not affect the number of streams started.
- Method: take a small percentage of users and split them into two groups. Fail bookmark requests for one of them.
- Expected fallback: videos start from the beginning. That is annoying, but the video plays.

Two more principles complete the method. **Automate the experiments**, because confidence in old results fades as the system changes. **Minimise the blast radius**, so that an experiment that finds a problem hurts as few people as possible.

## Impact

The paper reports a change in behaviour, not a number: engineers design their services to handle instance failures *as a matter of course*. None of the sources gives availability figures or a count of outages avoided.

**A real test.** On 20 September 2015, Amazon's DynamoDB database had a serious failure in the us-east-1 region. Many well-known services were affected for hours. Netflix was reported to be running again after a few minutes, by moving to other regions.‡

## Diagnosis and resolution

AWS's own account of that day is a lesson in itself, about why retries can keep an outage alive:

1. DynamoDB's storage servers regularly ask an internal *metadata service* which data they are responsible for. A server that gets no answer in time stops serving.
2. A new feature had made those answers much larger, and nobody was monitoring their size closely.
3. At 2:19 AM PDT, a brief network disruption made many servers ask at the same moment. The large answers took too long, and the requests timed out.
4. **The servers retried, which kept the metadata service overloaded.** Healthy servers began to fail as well. Error rates settled at about 55%.
5. The obvious repair was to add capacity to the metadata service. That failed, because the service was too busy to accept it.
6. At 5:06 AM AWS decided to *pause* the requests. The load fell, capacity could be added, and the database had recovered by 7:10 AM.

The pattern has a name, **metastable failure**: the trigger is gone, but the system keeps itself broken.† The way out is to reduce load, not to try harder.

## Lessons

**From the authors:**

- Focus on what the system delivers, not on how its parts are doing.
- Vary real-world events, and prefer the ones that are likely or harmful.
- Run experiments in production, because only production has real traffic.
- Automate them so that they run continuously.

**AWS's lessons from 2015:** monitor the size of the data that matters, keep spare capacity, ask less often and wait longer, and split a service on which everything depends.

**Our reading:**

- *The incentive is the mechanism.* An instance that disappears regularly is a requirement. One that disappears once a year is a surprise.
- *Start with recovery you already believe in.* A chaos experiment should test a hypothesis you expect to hold.
- *Without a user-facing metric and a way to stop, it is only an outage.*

## Trade-offs and alternatives

| Option | What you gain | What it costs |
|---|---|---|
| Experiments in production | Real traffic, real configuration, real answers | Some users are affected, and trust is needed |
| Experiments in staging | Safe, and a good place to begin | Cannot show how production behaves |
| Game days (planned, with people) | Tests the team and the runbooks too | Expensive, so it happens rarely |
| Several active regions | Survives the loss of one | Data replication and idle capacity cost money |
| Backups and a written recovery plan | Cheap | Unproven until someone has used it |

The authors are open about the first row: there is a trade-off between realism and the risk of harm, and some short-term harm must be acceptable.

## What to learn from this

You should be able to:

- Write a steady-state hypothesis for a service you run, using one user-facing metric.
- Explain why "it worked in staging" says little about failure behaviour.
- Describe how retries can keep a system down, and name two ways to prevent that.
- Choose the smallest useful chaos experiment for your own platform.

## Would this hit us?

- [ ] What happens if we delete one pod of each critical service now? Would we be comfortable doing it at 11 AM? *Look at:* replica counts, PodDisruptionBudgets and readiness probes.
- [ ] Which single metric tells us that users are fine? *Look at:* whether everybody on the team names the same one.
- [ ] When did we last fail over a database or a zone on purpose, and how long did it take?
- [ ] Do our calls have timeouts, a limit on retries, backoff with jitter, and a fallback? *Try:* add two seconds of delay to one dependency in a test environment.
- [ ] Which component would be hit by everybody at once after a short network interruption? *Look at:* service discovery, authentication, configuration and DNS.

**My notes:**

## Themes

- `practise-failure`: instance loss is routine, and region loss is rehearsed every month.
- `measure-user-impact`: experiments are judged by streams started, a user-facing output.
- `blast-radius`: experiments can be limited to a small group of users, and regions contain larger failures.
- `partial-failure`: services must assume that instances vanish and dependencies slow down.

## Related cases

- `google-sre-book`: error budgets tell you how much risk an experiment may take.
- `discord-trillions-of-messages`: another case in which controlling the load mattered more than adding capacity.
- `crowdstrike-2024-channel-file`: a recovery that depended on work by hand, at enormous scale.

## Flashcards

**Q:** Why does Chaos Monkey run during business hours?
**A:** So that weaknesses appear while engineers are at work and can respond quickly.
**Q:** What is "steady state" in chaos engineering?
**A:** A measurable output showing that the system works for users, used as the baseline for an experiment.
**Q:** What does Chaos Kong simulate?
**A:** The loss of an entire AWS region.
**Q:** What do you need before running a chaos experiment in production?
**A:** A steady-state metric, a hypothesis, a limited number of exposed users, and a way to stop it.

## Sources

- **Original, read in full:** [Chaos Engineering, the Netflix team's paper (PDF)](https://arxiv.org/pdf/1702.05843.pdf). Written by the Netflix team in 2016, and the best place to start.
- **Original, read in full:** [Principles of Chaos Engineering](https://principlesofchaos.org/). One page.
- **Original, read in full:** [AWS on the September 2015 DynamoDB event](https://aws.amazon.com/message/5467D2/). One of the best postmortems AWS has published.
- **Original, read in part:** [Chaos Monkey documentation](https://netflix.github.io/chaosmonkey/). How it picks its victims.
- **Original, blocked automated access:** [The Netflix Simian Army](https://netflixtechblog.com/the-netflix-simian-army-16e57fbab116). The 2011 post. Read it in your browser.
- **Original, blocked automated access:** [The Antifragile Organization, ACM Queue](https://queue.acm.org/detail.cfm?id=2499552).
- **Code, read in part:** [Chaos Monkey source](https://github.com/Netflix/chaosmonkey).
- **Secondary, read in full:** [IEEE Computer Society on Netflix and the 2015 outage](https://www.computer.org/publications/tech-news/research/realizing-software-reliability-in-the-face-of-infrastructure-instability).
- **Secondary, read in full:** [InfoWorld on Chaos Monkey's history](https://www.infoworld.com/article/3543233/what-is-chaos-monkey-chaos-engineering-explained.html).

## Evidence

Checked on 2026-12-26 against the Netflix team's paper, the principles, the Chaos Monkey documentation and AWS's report. Netflix's own blog refuses automated access, so the dates of the early tools and what Netflix did on 20 September 2015 rest on secondary sources (‡).

An earlier version of this page overstated how often Chaos Monkey acts, and gave the wrong start time for the AWS event. Both are corrected. The term "metastable failure" does not come from these sources (†).
