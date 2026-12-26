---
title: Stripe: an API that rarely breaks you
org: Stripe
year: 2017
kind: architecture
order: 7
difficulty: intermediate
topics: architecture, distributed-systems, delivery
technologies: REST APIs, Idempotency keys, Webhooks, API versioning
problem: The API had to keep improving without breaking customers, and customers had to be able to retry payments safely.
decision: Pin every account to an API version, convert new responses back to old formats, and let clients attach an idempotency key.
takeaway: A timeout on a write means "unknown", not "failed". Design the retry before you need it.
---
# Stripe: an API that rarely breaks you

> Stripe keeps old integrations working by converting new responses back to old formats, and makes retries safe with idempotency keys.

## Background and architecture

Stripe is a payments platform that other companies build on. Its API is a promise to every one of them. By 2017 it had stayed compatible with every version since the company began in 2011.

This case is about two separate mechanisms that solve two kinds of uncertainty:

| | Versioning | Idempotency |
|---|---|---|
| The question | "Will my code still work next year?" | "Did my last request go through?" |
| Protects against | Changes by Stripe | Network failures |
| The time scale | Years | Seconds to hours |

## The engineering problem

**Change.** Some API changes are safe, such as a new endpoint or a new field. Others are not. In 2014, for example, Stripe replaced a bank account's true/false field `verified` with a `status` that has several values. Any client that read `verified` would break.

**Retries.** A client sends "charge this card" and the connection drops. There are three possibilities:

1. The request never arrived.
2. It arrived, and failed partway through.
3. It succeeded, and only the *reply* was lost.

From the client's side, all three look the same. Not retrying risks losing the payment. Retrying risks charging twice.

## What failed or was decided

**Rolling versions.** Each breaking change gets a version named after its release date. On its first API call, an account is pinned to the newest version. A single request can use another one through the `Stripe-Version` header. In six years this absorbed almost a hundred incompatible upgrades.

Since October 2024, releases follow a rhythm: compatible versions every month, and breaking changes only in a named major release twice a year.

**Idempotency keys.** A client can attach a unique `Idempotency-Key` to a request. The server recognises a repeated key and does not repeat the work.

## Root cause and mechanism

### Version change modules

Stripe's core code produces only the newest format. Each breaking change is a small module that knows how to turn the *new* format into the *previous* one. To answer an older client, Stripe walks backwards through the modules until it reaches the client's version.

```mermaid
flowchart LR
  Core["Core code<br/>newest format"] --> M3["Undo the<br/>2017 change"] --> M2["Undo the<br/>2016 change"] --> M1["Undo the<br/>2014 change"]
  Core --> N["Client on the<br/>newest version"]
  M2 --> C2["Client pinned<br/>to 2015"]
  M1 --> C1["Client pinned<br/>to 2013"]
```

*A simplified picture with example years. Each client leaves the chain at its own version.*

The modules also contain their own documentation, so the changelog is generated from them.

The separation is not perfect. Some changes affect *behaviour*, not only format, and those need checks elsewhere in the code. Stripe tries to avoid them.

### Idempotency keys

This is how the current API v1 behaves:

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Stripe
  C->>S: Charge, key = abc
  Note over S: Card is charged,<br/>result is saved under abc
  S--xC: The reply is lost
  C->>S: Same request, key = abc
  Note over S: abc is known,<br/>nothing is charged
  S->>C: The saved reply
```

*The second request returns the first result.*

- The status code and body of the first request are saved once execution begins, **including errors such as a 500**.
- Not saved: requests rejected before execution, for example for invalid parameters or rate limiting.
- Reusing a key with different parameters is an error, which catches mistakes.
- Keys are kept for at least 24 hours. After that, a reused key counts as a new request.
- The newer API v2 behaves differently: it tries again to complete failed work, and uses a 30-day window.

GET and DELETE need no key, because repeating them has no further effect.

## Impact

- Almost one hundred incompatible upgrades in six years, with what Stripe calls minimal impact on existing integrations.
- A pattern that others copy: a client-generated key that makes a write safe to repeat.

Stripe does not publish what either mechanism costs to run.

## Diagnosis and resolution

What should a client do after a failure? This is the operational heart of the case, and it is easy to get wrong:

| What you saw | What it means | What to do (API v1) |
|---|---|---|
| Timeout or dropped connection | Unknown | Retry with the **same key** and the same parameters, within 24 hours |
| HTTP 500 | Unknown. The charge may have happened. | Retrying with the same key only returns the same 500. **Find out what happened**: retrieve the object, check the dashboard or wait for the webhook. |
| HTTP 409, key in use | The first request is still running | Wait, then retry with the same key |
| HTTP 429, or a validation error | Nothing was executed | Fix the cause or wait, then retry |

A *new* key after an unclear result is the dangerous move, because it can charge the customer twice.

**How to retry.** Wait longer after each failure, in proportion to 2ⁿ (exponential backoff). Add a random amount (**jitter**), or all the clients that failed together will return together. This is the *thundering herd* problem. Set a limit, too: the SDK example in Stripe's documentation uses two retries.

## Lessons

**From the authors:**

- An upgrade should be lightweight, so that customers are willing to do it.
- Handle failures consistently, and make retries safe on both sides.
- Every version is more code to understand and maintain, so review a design carefully enough that no new version is needed.

**Our reading:**

- *Keep compatibility in one place.* Scattered `if version < ...` checks are the same work, spread out and untested.
- *Idempotency is not only for payments.* Queue consumers, webhook handlers and deployment scripts all receive the same message twice sooner or later.

## Trade-offs and alternatives

| Option | What you gain | What it costs |
|---|---|---|
| Never break anything | Simple for clients | Old mistakes stay forever |
| Large versions (v1, v2, v3) | A clean start | Clients must almost integrate again, so they postpone it |
| **Rolling versions with converters** | Small steps, when the client chooses | A growing chain of modules, maintained by the provider |
| No idempotency, "please check before retrying" | Nothing to build | Every client must solve it, and some will not |
| **Client-generated keys** | Safe retries with one header | Storage, plus rules on expiry and changed parameters |

Stripe rejected large versions because moving between them is almost as painful as integrating from the beginning.

## What to learn from this

You should be able to:

- Name the three positions in which a request can fail, and explain why the client cannot tell them apart.
- Say what to do after a timeout, and why a 500 is different.
- Explain backoff and jitter, and what happens without jitter.
- Design an idempotent consumer for a queue: what the key is, where you store it and when it expires.

## Would this hit us?

- [ ] Which of our POST endpoints or queue consumers would do the work twice if the message arrived twice? *Look at:* SQS, Kafka and webhook handlers, which generally deliver *at least* once.
- [ ] Do our clients retry with exponential backoff *and* jitter, and is there a limit? *Look at:* default SDK settings, service mesh retries, and layers that multiply each other's retries.
- [ ] When we make a breaking API change, how do we know who still uses the old format? *Look at:* whether requests are logged with a client and a version.
- [ ] Does compatibility code live in one place, or is it spread through the codebase?
- [ ] Are our deployment and provisioning scripts safe to run twice? *Try:* run one twice in a test environment.

**My notes:**

## Themes

- `partial-failure`: a timeout leaves the outcome unknown, and idempotency keys make retrying safe.
- `reversible-change`: a client can try a newer version on a single request before it commits.
- `boundaries`: most compatibility code lives in its own layer and stays out of the core.

## Related cases

- `discord-trillions-of-messages`: another thin layer that shields a core system from its clients.
- `netflix-chaos-engineering`: what happens when retries are not controlled.
- `shopify-modular-monolith`: a different answer to the question of where to draw a boundary.

## Flashcards

**Q:** How does Stripe serve an old API version without old code paths in its core logic?
**A:** The core produces the newest format, and small version change modules convert the response backwards, one change at a time. Changes in behaviour are an exception and need checks in the core.
**Q:** What does Stripe return when you retry with the same idempotency key?
**A:** On API v1, the saved status code and body of the first request, even if it was a 500.
**Q:** What happens if you reuse a Stripe idempotency key with different parameters?
**A:** Stripe returns an error, which guards against accidental reuse.
**Q:** Why should a client treat a 500 or a timeout on a write as "unknown"?
**A:** The operation may have taken effect anyway. After a timeout, retry with the same key. After a 500, check the real outcome first, because on API v1 the same key only replays the 500.

## Sources

- **Original, read in full:** [APIs as infrastructure: future-proofing Stripe with versioning](https://stripe.com/blog/api-versioning). 2017.
- **Original, read in full:** [Designing robust and predictable APIs with idempotency](https://stripe.com/blog/idempotency). 2017, about the general design.
- **Original, read in full:** [Idempotent requests, API reference](https://docs.stripe.com/api/idempotent_requests). Current behaviour.
- **Original, read in full:** [Advanced error handling](https://docs.stripe.com/error-low-level). What to do after each kind of failure.
- **Original, read in full:** [Stripe's new API release process](https://stripe.com/blog/introducing-stripes-new-api-release-process). 2024.

## Evidence

Every fact about Stripe was checked against its own blog and documentation on 2026-12-26.

The 2017 article describes idempotency in general, and says a server can pick up unfinished work. The current v1 documentation says a saved 500 is replayed instead. This page follows the documentation. An earlier flashcard gave the wrong advice for a 500, and has been corrected. The advice about queues, webhooks and scripts is ours.
