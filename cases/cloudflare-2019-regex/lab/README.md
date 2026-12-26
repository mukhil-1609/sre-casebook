---
title: One regex, every CPU
time: 30 minutes
difficulty: foundation
tested: 2026-12-26 on Linux with 4 CPU cores and Go 1.24
---
# Lab: one regex, every CPU

Cause a global outage with ordinary traffic and one firewall rule, then stop the same rule from doing it in two different ways.

## Objective

After this lab you can:

- show that a rule in simulate mode can still take a service down,
- explain why the length of the input matters so much for a backtracking regex, and
- compare three defences: a canary, a linear-time engine and a time limit.

## Concept

The lab reproduces the *mechanism* of the [2019 Cloudflare outage](../README.md), with the regex that Cloudflare published.

It is a simulation, not a copy. It uses a backtracking engine written in Go, not PCRE inside Lua. Four small programs play the part of Cloudflare's edge locations. It does not reproduce the scale, the failure of internal tools, or the time needed for diagnosis.

## Prerequisites

- Go 1.24 or newer, and `make`. Docker is not needed.
- About 4 CPU cores that may be busy for a minute.
- Free ports 9101 to 9104.

**Is it safe?** Yes. Everything listens on `127.0.0.1` only and runs as normal processes. `make down` stops them. The build downloads one Go library, `regexp2`.

## Architecture

```mermaid
flowchart LR
  L["Traffic generator<br/>20 requests per second<br/>to each edge"] --> E1 & E2 & E3 & E4
  subgraph Edges["Four edges, one CPU core each"]
    E1["Edge 9101<br/>also the canary"]
    E2["Edge 9102"]
    E3["Edge 9103"]
    E4["Edge 9104"]
  end
  R["rules/*.json"] -->|"push: all at once"| Edges
  R -->|"canary: one first"| E1
```

*Each edge runs the current rule on the body of every request, ignores the result, and answers "ok".*

Each request carries about 600 characters of ordinary JSON that does not contain `=`. A client gives up after 1 second. An edge refuses new requests when 32 are already in progress.

## Setup

```
cd cases/cloudflare-2019-regex/lab
make up
```

This builds the program, starts the four edges and gives them a harmless rule.

## Run it

```
make observe
```

It sends five seconds of normal traffic and shows what users experience. **This is your steady state.** Write it down.

## Break it

Before you continue, predict: the rule only *simulates*. What will users notice?

```
make break
make observe
```

The traffic has not changed. Only the rule has.

## Observe and debug

While it is broken:

1. Run `top` in a second terminal. Which resource has run out, and in which processes?
2. Run `make observe` again. Is any edge better than the others? Why not?
3. Measure how the cost grows with the length of the input:

```
make growth
```

Look at what happens to each column when the number of characters doubles.

## Recover and roll back

```
make rollback
```

Wait about 5 seconds, then run `make observe`.

Now release the *same bad rule* through a health gate:

```
make canary
```

The command first waits until the canary edge is healthy, because a release onto a sick server proves nothing. Then try two versions that repair it. The pattern is identical in both:

```
make fix-linear    # an engine with guaranteed linear time
make fix-budget    # the old engine, with a limit of 10 ms per match
```

When you have finished:

```
make down
```

## Expected results

Measured on the machine named at the top. Your numbers will differ, but the pattern should not.

| Step | Success | p99 |
|---|---|---|
| Steady state | 100% | about 1 ms |
| After `make break` | 0 to 2% on all four edges | 1 s (the client gives up) |
| `make canary` | 2% on one edge, the others unaffected | 1 s on that edge |
| `make fix-linear` | 100% | 1 to 4 ms |
| `make fix-budget` | 100% | about 40 ms |

| Characters | Backtracking | Linear |
|---|---|---|
| 200 | 5 ms | 0.04 ms |
| 400 | 44 ms | 0.1 ms |
| 800 | 350 ms | 0.2 ms |
| 1,600 | 2,800 to 3,500 ms | 0.4 ms |

**A bug found while building this lab.** The 10 ms limit did not work at first, and `make fix-budget` failed its own canary. The regex library checks its clock only every 100 ms by default, so each match ran for far longer than 10 ms. One line in `main.go` fixes it. *A safety limit that you have not tested may not be there.*

**And a second one.** `make fix-linear` failed when it ran immediately after `make canary`. The new rule was fine, but the edge was still finishing the old, expensive matches. That is why the canary now checks the baseline first.

## Questions

1. The bad rule passes the test "does it match correctly?". What test would have caught it?
2. During `make canary`, what did users of the canary edge experience? How would you make that cost smaller?
3. Why can an edge stay slow for a few seconds after the rollback?
4. `fix-budget` lets a request through when the time runs out. When is that the wrong choice for a WAF?
5. The canary looks at success rate and p99 latency. What kind of bad rule would still pass?

<details>
<summary>Show the answers</summary>

1. A performance test: run every rule against realistic bodies *that do not match*, and fail if it exceeds a limit on time or steps.
2. Almost every request to it failed. Use a smaller canary, begin with synthetic or copied traffic, and check sooner.
3. Matches that are already running continue until they finish. Replacing the rule affects only new requests.
4. When the rule protects something critical. An attacker could send an input that is slow on purpose, to skip the check. The alternative, failing closed, lets attackers block legitimate traffic. Choose for each rule.
5. One that hurts only part of the traffic, such as one customer, one URL or one kind of body that the canary never sees. A trigger like that brought down [Fastly](../../fastly-2021-customer-config/README.md).

</details>

## Real-world application

- **Find your own regexes.** Search request handlers, log parsers, ingress rules and alert rules for patterns that contain two or more `.*` or `.+`.
- **Check the engine.** Go, RE2 and Rust's `regex` guarantee linear time. PCRE, Python's `re`, Java and JavaScript do not.
- **Add one test** to CI that runs your patterns against a long input that does not match.
- **Look at your release path** for rules and settings. Does it have a step like `make canary`?
- **Test one safety limit** that you rely on, such as a timeout or a rate limit. Does it act when it should?
