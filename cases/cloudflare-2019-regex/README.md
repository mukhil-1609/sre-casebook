---
title: Cloudflare: one regex, every CPU
org: Cloudflare
year: 2019
kind: incident
status: unread
order: 1
---
# Cloudflare: one regex, every CPU

> A single firewall rule, pushed worldwide in one step, used up the CPU on every machine serving HTTP and took Cloudflare's proxy down for 27 minutes.

## Context

Cloudflare's web application firewall (WAF) inspects requests against managed rules. New attacks need fast answers, so WAF rules had their own release path. Software went out in stages, but rules went to the whole network at once.

## Failure or decision

On 2 July 2019 at 13:42 UTC, an engineer deployed one new managed rule. CPU went to 100% on every core handling HTTP and HTTPS traffic, and sites behind Cloudflare returned 502s.†

The team disabled the managed rules globally at about 14:07.† They tested the fix and re-enabled the rules at 14:52.

The rule was in simulate mode, so it only logged matches and blocked nothing.† It still had to run the regex, and running it was the problem.

## Mechanism

The rule's regex ended in `.*(?:.*=.*)`. In a backtracking engine such as PCRE, each `.*` first takes the whole string, then gives characters back one at a time while looking for `=`. When there is no `=`, the engine tries every way of dividing the text between the two `.*` parts, from every possible starting point.

In this repo's lab, the same regex takes about 8 times longer whenever the input doubles, which is cubic growth. A linear-time engine (RE2 style) runs the same pattern without that blow-up.

Several gaps had to line up:

1. The engine had no limit on matching cost. An earlier protection against excessive CPU use had been removed by mistake in a refactor.†
2. The test suite checked what rules matched, not how much CPU they used.
3. The rule process allowed a global push with no canary.
4. Staff had trouble reaching internal tools, because those tools sat behind the failing network.†

## Lesson

The regex was the trigger. The outage came from a release path that skipped staging because its payload was "only rules". Anything that changes production behaviour needs a canary, a health gate and a fast off switch, and that switch must work when your own platform is down.

## Would this hit us?

- [ ] Which changes reach 100% of production in one step? Check WAF rules, feature flags, ConfigMaps, DNS and CDN settings.
- [ ] Do we run user input through a backtracking regex engine (PCRE, Python `re`, Java, JavaScript)? Is there a timeout?
- [ ] Would CI notice a change that made requests 100 times more expensive but still correct?
- [ ] Can we reach the kill switch if our own SSO, VPN or CDN is down? When did we last try?

**My notes:**

## Themes

- `config-is-deployment`: WAF rules skipped the staged rollout that software went through.
- `blast-radius`: one global push meant every location failed together.
- `practise-failure`: the emergency path relied on tools behind the failing network.
- `measure-user-impact`: tests proved the rule was correct and never measured its cost.

## Flashcards

**Q:** Why did a WAF rule in simulate mode still take Cloudflare down in 2019?
**A:** Simulate mode only skipped the blocking. The regex still ran on every request, and running it used up the CPU. (The simulate-mode detail is not confirmed against the original.)
**Q:** What makes `.*.*=` expensive in a backtracking regex engine when the input has no `=`?
**A:** The engine tries every way of splitting the text between the two `.*`, from every start position. The cost is roughly cubic in input length.
**Q:** Name two ways to make untrusted regex matching safe.
**A:** Use a linear-time engine such as RE2, or put a time or step budget on every match.
**Q:** What was the process failure behind the 2019 Cloudflare outage, apart from the regex?
**A:** WAF rules were released to the whole network at once, without the canary stages used for software.

## Links

- [Details of the Cloudflare outage on July 2, 2019](https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/) (original)
- [Hacker News discussion](https://news.ycombinator.com/item?id=20421538)
- [Lab: reproduce it](lab/README.md)

**Checked (2026-12-25):** cause, regex, 27 minutes, global push, start time and 14:52 re-enable, from search excerpts of the original and secondary coverage. The regex behaviour was measured in the lab. † marks details from Claude's background knowledge.
