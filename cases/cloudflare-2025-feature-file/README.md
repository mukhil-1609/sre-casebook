---
title: Cloudflare: the feature file that doubled
org: Cloudflare
year: 2025
kind: incident
order: 2
difficulty: intermediate
topics: delivery, databases, resilience, observability
technologies: ClickHouse, Rust, Bot management, Reverse proxy
problem: A generated file grew past a hard limit, and the proxy that loaded it returned errors for traffic that depended on it.
decision: Bot-detection data was regenerated every five minutes and sent to the whole network, so it could keep up with attackers.
takeaway: Treat files made by your own systems like user input: validate them, and decide what happens when they are wrong.
---
# Cloudflare: the feature file that doubled

> A database permissions change duplicated rows in a generated file, the file passed a hard limit in the proxy, and Cloudflare had its worst outage since 2019.

## Background and architecture

A request to a site behind Cloudflare passes through three layers: one that ends the TLS connection, the **core proxy**, and a cache layer that fetches from the origin server.

The core proxy runs modules. One of them, Bot Management, uses a machine-learning model to give each request a **bot score**. The model's inputs are called *features*, and they are listed in a **feature file**.

```mermaid
flowchart LR
  CH[("ClickHouse<br/>cluster")] -->|"every<br/>5 minutes"| F["Feature file,<br/>sent to every<br/>server"]
  F --> P
  subgraph P["Core proxy"]
    B["Bot Management<br/>limit: 200 features"]
  end
  U["Visitors"] --> P --> O["Cache,<br/>origin"]
  classDef bad stroke:#d1493f,stroke-width:2.5px
  class F,B bad
```

*The file is data, but it reaches production faster than most code.*

Two generations of the proxy were running, because customers were being moved from the old one, **FL**, to the new one, **FL2**. That difference turned out to matter.

## The engineering problem

Bots change their behaviour quickly, so the file has to spread quickly. Cloudflare called frequent, rapid rollout critical for it.

The proxy had a sensible limit as well. It reserved memory in advance for at most 200 features, to be fast and to avoid unbounded memory use. Normal use was about 60.

Nobody had connected the two: a file that arrives everywhere in minutes, and a consumer with a hard limit and no plan for exceeding it.

## What failed or was decided

All times are UTC, on 18 November 2025.

| Time | Event |
|---|---|
| 11:05 | A change to database permissions is deployed. |
| 11:20 to 11:28 | Errors begin. The post gives both times. |
| 11:31 | An automated test detects the problem. |
| 11:35 | An incident call starts. The team works on Workers KV, which looks like the cause. |
| 13:05 | Workers KV and Access are switched to an older proxy version. The impact drops. |
| 13:37 | The team is confident that the feature file is the trigger. |
| 14:24 | Generation of the bad file is stopped, and an old file is tested. |
| 14:30 | A correct file is deployed everywhere. The main impact ends. |
| 17:06 | All services are restored. |

## Root cause and mechanism

**1. An improvement to permissions.** ClickHouse queries go to tables in a database called `default`, which read from underlying tables in `r0`. Users already had access to `r0`, but only implicitly. The team made that access explicit, so that one user's bad query could not affect others.

**2. A query with a hidden assumption.** The file was built from this query:

```sql
SELECT name, type
FROM system.columns
WHERE table = 'http_requests_features'
ORDER BY name;
```

It does not filter by database. While users could see only `default`, that was harmless. After the change it also returned the columns from `r0`, which more than doubled the rows.

**3. A limit with no fallback.** The new file held more than 200 features. The code in FL2 called `unwrap()` on the resulting error, which in Rust means "stop here if this failed":

```
thread fl2_worker_thread panicked: called Result::unwrap() on an Err value
```

**4. Two different failures.** This is the most interesting part:

| Proxy | What it did | What customers saw |
|---|---|---|
| FL2 (new) | Panicked | HTTP 5xx errors. Loud and obvious. |
| FL (old) | Carried on, and gave all traffic a bot score of zero | Rules that block bots also blocked real visitors. Quiet and wrong. |

**5. An outage that came and went.** The permissions change was being rolled out across the ClickHouse cluster. Every five minutes, the query ran on a node that did or did not have it yet, producing a bad file or a good one. When every node had the change, the failure became permanent.

## Impact

- HTTP 5xx errors for traffic that depended on the bot module, across the core CDN.
- **Turnstile** (Cloudflare's CAPTCHA replacement) did not load. Because the dashboard's login page uses it, most users could not log in.
- **Workers KV** and **Access** failed, because they sit behind the same proxy.
- Extra latency, partly because the debugging and error-reporting systems used so much CPU themselves.

## Diagnosis and resolution

**What misled them.** Three things pointed the wrong way:

1. The system *recovered* every few minutes, which is unusual for an internal error.
2. Workers KV showed symptoms first, so the team began there.
3. Cloudflare's status page went down too. It is hosted elsewhere and shares nothing with Cloudflare. That was a coincidence, but it suggested an attack, and there had been large ones recently.

**What helped before the cause was known.** Moving KV and Access to an older proxy version reduced the damage at 13:05, more than 30 minutes before anyone was sure of the cause.

**What fixed it.** They stopped producing the file, put a known-good one into the distribution queue by hand, and restarted the proxy. A later wave of dashboard logins needed extra capacity.

## Lessons

**The authors' follow-ups:**

- Treat configuration files generated by Cloudflare with the same suspicion as user input.
- Add more global kill switches for features.
- Stop core dumps and error reports from exhausting system resources.
- Review how every core proxy module behaves when something fails.

**Our reading:**

- *The limit was right. The missing decision was the bug.* Somebody has to choose what happens on failure: reject the file and keep the old one, switch the module off, or stop. Here the language chose.
- *A silent failure can be worse than a crash.* FL's zero scores broke customers' rules without an error in sight.
- *Compare it with 2019.* The payload was different, but a fast global path again carried a bad input everywhere before anything could check it.

## Trade-offs and alternatives

This comparison is ours. The post does not discuss alternatives.

| When the new file is invalid | Good for | Risk |
|---|---|---|
| Stop (what FL2 did) | Data so important that being wrong is worse than being down | A bad file becomes an outage |
| Ignore it silently (what FL did) | Almost nothing | Wrong decisions with no alarm |
| **Keep the last good version and alert** | Most configuration | Old data. Someone must respond to the alert. |
| Switch the module off (fail open) | Optional features | No protection from bots until it is repaired |

You could also **canary the file**: load it on a few servers, check error rates, then continue. At one file every five minutes, that check must be automatic and fast.

## What to learn from this

You should be able to:

- Explain how a permissions change can alter the *result* of a query without changing the query.
- Describe the four ways a consumer can react to bad config, and choose one for a service you run.
- Explain why a partial rollout can make an outage flap, and why flapping misleads people.
- Spot the pattern "generated, distributed quickly, trusted completely" in your own systems.

## Would this hit us?

- [ ] Which generated files or settings do our services load while running? What happens if one is empty, doubled or malformed? *Look at:* service discovery files, feature-flag payloads, ML models, IP lists and certificates.
- [ ] Do the consumers keep the last known-good version, or go into a crash loop? *Try:* put a broken ConfigMap into a test cluster.
- [ ] Where does config-loading code treat an error as impossible? *Search for:* `unwrap()`, `panic`, `log.Fatal`, `must` and unhandled exceptions.
- [ ] Do any of our queries depend on what the current user is allowed to see? *Look at:* `information_schema` or `system` table lookups with no schema filter.
- [ ] Can we turn off one feature everywhere, without a deployment? *Look at:* which features have a tested switch.

**My notes:**

## Themes

- `config-is-deployment`: a generated data file reached the whole network every five minutes.
- `fail-safe-input`: the proxy trusted a file because Cloudflare had produced it.
- `blast-radius`: a failure in one module became errors for the traffic, logins and products behind the proxy.
- `partial-failure`: a half-finished rollout made the system flap between good and bad.

## Related cases

- `cloudflare-2019-regex`: the earlier outage this one is compared with, including by Cloudflare.
- `crowdstrike-2024-channel-file`: another consumer that met data with an unexpected shape.
- `google-sre-book`: how to decide in advance what gets priority after an outage like this.

## Flashcards

**Q:** What turned an oversized feature file into a global Cloudflare outage in 2025?
**A:** The new proxy (FL2) panicked when the file exceeded its limit of 200 features, and returned 5xx errors. Nothing rejected the file or fell back to a good one.
**Q:** How did a permissions change produce duplicate rows in Cloudflare's 2025 outage?
**A:** It made a second database visible to a metadata query that did not filter by database, so the same columns were returned again.
**Q:** What should a service do when a runtime config update fails validation?
**A:** Reject it, keep serving with the last known-good version, and alert.
**Q:** Why can a gradual rollout make an outage flap between good and bad?
**A:** Each run may land on an updated or an old node, so results alternate until the rollout finishes.

## Sources

- **Original, read in full:** [Cloudflare outage on November 18, 2025](https://blog.cloudflare.com/18-november-2025-outage/). Published by Cloudflare.
- **Secondary, excerpts only:** [ThousandEyes analysis](https://www.thousandeyes.com/blog/cloudflare-outage-analysis-november-18-2025).
- **Secondary, excerpts only:** [ilert postmortem summary](https://www.ilert.com/postmortems/cloudflare-global-outage-nov-2025).

## Evidence

Every fact was checked against Cloudflare's post on 2026-12-26. The SQL query is reformatted but otherwise unchanged.

Two things in the original do not add up, and it does not explain them. It gives both 11:20 and 11:28 for the start. Also, doubling about 60 features gives about 120, yet the bad file held more than 200. The post does not say whether the file was validated before distribution, or how much traffic used each proxy.
