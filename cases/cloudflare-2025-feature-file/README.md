---
title: Cloudflare: the feature file that doubled
org: Cloudflare
year: 2025
kind: incident
status: unread
order: 2
---
# Cloudflare: the feature file that doubled

> A database permissions change duplicated rows in a generated file, the file exceeded a hard limit in the proxy, and the proxy crashed instead of keeping the old file.

## Context

Cloudflare's Bot Management scores requests with a machine-learning model. The model's inputs are listed in a "feature file", which is regenerated every five minutes from a ClickHouse query and distributed to the whole network. Bots change quickly, so the file was built to spread quickly.

## Failure or decision

On 18 November 2025, a change to ClickHouse permissions made the query return duplicate rows. The file roughly doubled in size and passed the proxy's limit on features.

Impact began at 11:20 UTC. The main impact was resolved at 14:30 and everything was restored by 17:06.

The team first suspected a large DDoS attack. The symptoms came and went, which outages caused by internal errors rarely do. Cloudflare's status page, hosted elsewhere, also happened to fail at the same time.†

## Mechanism

1. The query looked up column metadata without filtering by database name.† That was safe while users could only see one database.
2. The permissions change made a second, underlying database visible. Each column now appeared twice.
3. The proxy preallocated memory for at most 200 features, well above the normal count.
4. The code that loaded the file treated "too many features" as impossible and called `unwrap()` on the error, so the process panicked.†
5. The change was reaching the ClickHouse cluster gradually. Every five minutes the query might land on an updated or an old node, producing a bad or a good file.† That explains the flapping.

The fix was to stop generating the file, push a known-good version, and restart the proxies.

## Lesson

The limit was reasonable. Crashing on it was not. A process that receives new data should reject a bad version, keep serving the last good one, and raise an alert.

Also compare this with 2019. The payload was different, but once again fast global distribution carried a bad input everywhere before anyone could check it.

## Would this hit us?

- [ ] Which generated files or config do our services load at runtime? What happens if one is empty, doubled or malformed?
- [ ] Do consumers keep the last known-good version, or crash-loop?
- [ ] Search the code for `unwrap()`, `panic`, `log.Fatal` or unhandled exceptions in config-loading paths.
- [ ] Do any queries depend on what the current user is *allowed* to see, such as `information_schema` lookups with no schema filter?
- [ ] Is our status page independent, and would we still know what to do if it failed at the same time?

**My notes:**

## Themes

- `config-is-deployment`: a generated data file reached the whole network every five minutes with no health gate.
- `fail-safe-input`: the proxy trusted a file because Cloudflare had produced it, and panicked when it was wrong.
- `blast-radius`: an optional bot-scoring module could crash the core proxy.

## Flashcards

**Q:** What turned an oversized feature file into a global Cloudflare outage in 2025?
**A:** The proxy crashed when the file exceeded its feature limit, instead of rejecting it and keeping the last good version.
**Q:** How did a permissions change produce duplicate rows in Cloudflare's 2025 outage?
**A:** It made a second database visible to a metadata query that did not filter by database, so every column was listed twice. (Not confirmed against the original.)
**Q:** What should a service do when a runtime config update fails validation?
**A:** Reject it, keep serving with the last known-good version, and alert.
**Q:** Why can a gradual rollout make an outage flap between good and bad?
**A:** Each request or job may hit an updated or an old node, so results alternate until the rollout finishes.

## Links

- [Cloudflare outage on November 18, 2025](https://blog.cloudflare.com/18-november-2025-outage/) (original)
- [ThousandEyes analysis](https://www.thousandeyes.com/blog/cloudflare-outage-analysis-november-18-2025)
- [ilert postmortem summary](https://www.ilert.com/postmortems/cloudflare-global-outage-nov-2025)

**Checked (2026-12-25):** cause, doubling, 200-feature limit, five-minute cycle, DDoS suspicion and times, from search excerpts and secondary coverage. † marks details from Claude's background knowledge.
