# Lab: one regex, every CPU

Reproduces the [2019 Cloudflare outage](../README.md) with the original regex and four small "edge locations" running as local processes. Each has one CPU core to use.

**Needs:** Go 1.24 or newer, `make`, and about 4 spare CPU cores for a minute. No Docker. **Time:** about 30 minutes.

**Goal:** cause the outage with normal traffic, then stop the same rule from causing it in two ways: a better release process and a safer engine.

## Steps

Before each step, write down what you expect to see.

1. `make up`, then `make observe`. This is your steady state.
2. `make break`, then `make observe`. The traffic did not change, and the rule only runs in simulate mode.
3. While it is broken, run `top` in another terminal. Which resource ran out?
4. `make rollback`, wait 5 seconds, then `make observe`.
5. `make canary`. This is the same bad rule released through a health gate.
6. `make fix-linear`. The pattern is the same, on a linear-time engine.
7. `make fix-budget`. This keeps the original engine, with a limit of 10 ms per match.
8. `make growth`. Look at what happens to each column when the input doubles.
9. `make down`.

## Questions

1. The bad rule passes a "does it match correctly?" test. What test would have caught it?
2. In step 5, what did users of the canary location experience? How would you make that cost smaller?
3. After the rollback, why can an edge stay slow for a few seconds?
4. `fix-budget` lets a request through when the budget runs out. When is that the wrong choice for a WAF?
5. The canary looks at success rate and p99 latency. What kind of bad rule would still pass?

<details>
<summary>Answers</summary>

1. A performance test: run every rule against realistic bodies *that do not match*, and fail if it exceeds a time or step limit.
2. Almost every request to it failed. Use a smaller canary, start with synthetic or mirrored traffic, and check sooner.
3. The matches already in progress keep running until they finish. Swapping the rule affects only new requests.
4. When the rule protects something critical. An attacker could then send an input that is slow on purpose to skip the check. The alternative, failing closed, lets attackers block legitimate traffic. Choose per rule.
5. One that hurts only some traffic, such as one customer, one URL or a body type the canary never sees. That is what happened to [Fastly](../../fastly-2021-customer-config/README.md).

</details>

## Expected results

Measured on a 4-core Linux container. Your numbers will differ, but the pattern should not.

| Step | Success | p99 |
|---|---|---|
| Steady state | 100% | about 1 ms |
| After `make break` | 0 to 2% on all four edges | 1 s (client timeout) |
| `make canary` | 2% on one edge, others unaffected | 1 s on that edge |
| `make fix-linear` | 100% | about 4 ms |
| `make fix-budget` | 100% | about 40 ms |

| Characters | Backtracking | Linear |
|---|---|---|
| 200 | 5 ms | 0.04 ms |
| 400 | 44 ms | 0.1 ms |
| 800 | 350 ms | 0.2 ms |
| 1,600 | 2,800 ms | 0.4 ms |

## A bug found while building this lab

The 10 ms budget did not work at first, and `make fix-budget` failed its own canary. The regex library checks its clock only every 100 ms by default, so each match ran for far longer than 10 ms. One line in `main.go` fixes it. A safety limit you have not tested may not be there.

## How it differs from the real thing

This lab uses a Go backtracking engine, not PCRE inside Lua. It ignores Cloudflare's scale, its internal tools failing, and the time needed for diagnosis.
