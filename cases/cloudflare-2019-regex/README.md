---
title: Cloudflare: one regex, every CPU
org: Cloudflare
year: 2019
kind: incident
order: 1
difficulty: foundation
topics: delivery, performance, networking, observability
technologies: WAF, PCRE, Lua, Regular expressions, Quicksilver
problem: One firewall rule contained a regex that used up the CPU on every server handling web traffic.
decision: Software shipped in stages, but firewall rules were designed to reach the whole world in seconds.
takeaway: Anything that changes production behaviour needs a canary, a health gate and a rehearsed off switch.
---
# Cloudflare: one regex, every CPU

> A single firewall rule, pushed worldwide in one step, used up the CPU on every server handling web traffic and took Cloudflare's proxy, CDN and firewall down for 27 minutes.

## Background and architecture

Cloudflare sits in front of its customers' websites. Every request passes through its edge servers, in more than 180 cities at the time, where a **web application firewall (WAF)** compares it with a set of managed rules. Many of those rules are regular expressions.

Attackers move fast, so the rules do too. In the 60 days before the outage, Cloudflare handled 476 change requests for WAF rules, about one every three hours.

Two release paths led to the same servers:

```mermaid
flowchart LR
  subgraph SW["Software: hours to days"]
    direction LR
    D["DOG<br/>employees only"] --> P["PIG<br/>some free customers"] --> C["Three canary<br/>locations"] --> G["Everywhere"]
  end
  subgraph RU["WAF rules: seconds"]
    direction LR
    M["Rule merged"] --> T["Tests pass"] --> Q["Quicksilver<br/>key-value store"] --> A["Everywhere<br/>p99 of 2.29 s"]
  end
  classDef bad stroke:#d1493f,stroke-width:2.5px
  class A bad
```

*Software had four stages in which to notice a problem. Rules had none.*

Quicksilver, the store that distributes rules, handled about 350 changes per second and could update every machine in the world within about 2.3 seconds.

## The engineering problem

The team needed to react to new attacks within minutes. The safest way to ship a change takes hours. Cloudflare resolved this conflict by giving WAF rules a separate, faster path, **on purpose**.

The hidden assumption was that a rule could be *wrong* but could not be *expensive*. A wrong rule blocks the wrong requests. An expensive rule takes the server down with it.

## What failed or was decided

All times are UTC, on 2 July 2019.

| Time | Event |
|---|---|
| 13:31 | An engineer merges a small change to the rules that detect cross-site scripting. It had been approved. |
| 13:37 | The build system runs the tests. They pass. |
| 13:42 | The rule is deployed everywhere. CPU climbs to nearly 100% on the cores that serve HTTP and HTTPS. |
| 13:45 | The first page goes out, from a synthetic test of the WAF. |
| 14:00 | The WAF is identified as the cause. An attack is ruled out. |
| 14:02 | Someone proposes the "global terminate" switch for the WAF. |
| 14:07 | The switch is used. |
| 14:09 | Traffic and CPU are back to normal. |
| 14:52 | The WAF is switched on again, worldwide. |

The rule was in **simulate mode**, so it blocked nothing. It still had to run on real requests, and running it was the problem.

## Root cause and mechanism

The rule contained this regular expression, which ends in `.*(?:.*=.*)`:

```
(?:(?:\"|'|\]|\}|\\|\d|(?:nan|infinity|true|false|null|undefined|symbol|math)|\`|\-|\+)+[)]*;?((?:\s|-|~|!|{}|\|\||\+)*.*(?:.*=.*)))
```

### Why a regex can be slow

The WAF used PCRE, a **backtracking** engine. When it meets `.*`, it takes as much text as possible. If the rest of the pattern then fails, it gives one character back and tries again.

With one `.*`, that is harmless. With two in a row, as in `.*.*=`, the engine has to try every way of splitting the text between them. If there is no `=` to find, it tries them all before giving up.

Cloudflare published the number of steps for the simplified pattern `.*.*=.*`:

| Input | Steps |
|---|---|
| `x=x` | 23 |
| `x=` followed by 20 x's | 555 |
| 20 x's and no `=` | 4,067 |

> **Lab result:** In this casebook's lab, the full pattern became about 8 times slower each time the input doubled. A 1,600-character body took about 3 seconds. A linear-time engine needed 0.4 ms for the same body.

Making the quantifiers lazy (`.*?`) does not solve this. The real cure is an engine that guarantees linear time, such as RE2 or Rust's `regex`. The theory has been known since Ken Thompson's paper of 1968.

### Why nothing stopped it

Cloudflare listed **eleven** contributing causes and warned that a single root cause can hide the reality. The most instructive are:

1. A protection against excessive CPU use had been removed by mistake weeks earlier, in a refactor meant to make the WAF use *less* CPU.
2. The regex engine had no complexity guarantee.
3. The tests checked whether rules matched correctly. They could not detect excessive CPU use.
4. The procedure let a *non-emergency* rule change go worldwide with no staged rollout.
5. The rollback plan required running the complete WAF build twice.

## Impact

- 27 minutes in which visitors to sites behind Cloudflare saw 502 errors.
- The proxy, CDN and WAF all went down. At one point the team had lost about 80% of its traffic.
- It was Cloudflare's first global outage in six years.
- Customers could not reach the dashboard or API to work around the problem, because both ran through the same edge.

## Diagnosis and resolution

**What misled them.** A sudden worldwide failure looked like an attack of a kind they had never seen.

**What found it.** Engineers looked at live CPU data from one machine, which pointed to the WAF. A second engineer confirmed it with `strace`, and the WAF's error logs showed the same.

**What slowed them down.** Cloudflare used its own products for internal access. With Access down, staff could not log in to the control panel. Some credentials had expired as a security measure. They needed a bypass that was rarely used.

**What fixed it.** They turned the *whole WAF* off worldwide. Only then did they work on the rule. They tested the repaired WAF in one city, after moving paying customers' traffic away from it.

## Lessons

**The authors' follow-ups:**

- Put the CPU protection back.
- Inspect all 3,868 managed rules by hand for the same problem.
- Add performance profiling for every rule to the test suite.
- Move to a regex engine with run-time guarantees (RE2 or Rust).
- Stage the rollout of rules, and keep the fast global path for real emergencies.
- Make it possible to take the dashboard and API off Cloudflare's own edge in an emergency.

**Our reading:**

- *A dry run still runs.* Simulate, shadow and audit modes remove the effect of a change, not its cost.
- *A passing test proves only what it measures.* The rule was correct in every way that anyone had checked.
- *Mitigate first.* Turning off the entire WAF was blunt, and it ended the outage in two minutes.

## Trade-offs and alternatives

| Option | What you gain | What it costs |
|---|---|---|
| Global push in seconds | The fastest response to a new attack | One bad rule is a worldwide outage |
| Staged rollout for all rules | Bad rules are caught at small scale | Customers stay exposed to an active attack for longer |
| **Staged by default, fast path for emergencies** | Both, if the fast path stays rare | Someone must decide what counts as an emergency |
| Linear-time regex engine | Removes this whole class of failure | Some features, such as backreferences, are not supported |
| Time limit on each match | Works with the existing engine | You must choose: let the request through unchecked, or block it |

Cloudflare chose the third and fourth. The last row is our addition, and the lab lets you try it.

## What to learn from this

You should be able to:

- Explain backtracking on a whiteboard, and say why input that does *not* match is the worst case.
- Name the four stages a change should pass through, and what each one would have caught here.
- Say why "the tests passed" and "it was in simulate mode" were both true and both useless.
- Describe what your team would do if the tools for fixing production were behind the thing that broke.

## Would this hit us?

- [ ] Which changes reach 100% of production in one step? *Look at:* WAF rules, feature flags, ConfigMaps, DNS records, CDN settings and Terraform modules shared by every environment.
- [ ] Do we run user input through a backtracking regex engine without a timeout? *Look at:* PCRE in Nginx or ModSecurity, and `re`, `java.util.regex` or JavaScript regexes in request handlers.
- [ ] Would CI notice a change that is correct but 100 times more expensive? *Look at:* whether any pipeline step measures CPU time or latency.
- [ ] Can we reach the kill switch if our own SSO, VPN or CDN is down? *Look at:* the date on which someone last used the break-glass account.
- [ ] How long does our fastest rollback take, from decision to effect? *Look at:* the last real rollback, not the runbook.

**My notes:**

## Themes

- `config-is-deployment`: WAF rules skipped the staged rollout that software went through.
- `blast-radius`: one global push meant every location failed together.
- `practise-failure`: the emergency path relied on tools behind the failing network.
- `measure-user-impact`: tests proved the rule was correct and never measured its cost.

## Related cases

- `cloudflare-2025-feature-file`: the same company, six years later, with another fast global path that carried a bad file.
- `fastly-2021-customer-config`: another edge network, taken down by a change that was valid.
- `crowdstrike-2024-channel-file`: a security vendor whose fast content path also skipped staging.

## Flashcards

**Q:** Why did a WAF rule in simulate mode still take Cloudflare down in 2019?
**A:** Simulate mode only skipped the blocking. The regex still ran on real requests, and running it used up the CPU.
**Q:** What makes `.*.*=` expensive in a backtracking regex engine when the input has no `=`?
**A:** The engine tries every way of splitting the text between the two `.*` before it can give up.
**Q:** Name two ways to make untrusted regex matching safe.
**A:** Use a linear-time engine such as RE2, or put a time or step budget on every match.
**Q:** What was the process failure behind the 2019 Cloudflare outage, apart from the regex?
**A:** The procedure let a non-emergency WAF rule go to the whole network at once, without the canary stages used for software.

## Sources

- **Original, read in full:** [Details of the Cloudflare outage on July 2, 2019](https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/). By John Graham-Cumming. The appendix on regex steps is worth reading slowly.
- **Secondary, excerpts only:** [Hacker News discussion](https://news.ycombinator.com/item?id=20421538).

## Evidence

Every fact about Cloudflare was checked against the original post on 2026-12-26. The post does not say what the removed CPU protection was, or which part of a request the rule inspected.

One step count in the original's appendix contradicts another, so it is not quoted here. The growth rate and timings in the "Lab result" box come from this casebook's own lab, not from Cloudflare.
