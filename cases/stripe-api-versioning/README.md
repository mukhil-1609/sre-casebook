---
title: Stripe: an API that never breaks you
org: Stripe
year: 2017
kind: architecture
status: unread
order: 7
---
# Stripe: an API that never breaks you

> Stripe keeps old integrations working by converting new responses back to old formats, and makes retries safe with idempotency keys.

## Context

Payment integrations are written once and then left alone for years. If Stripe breaks one, a business stops taking money. Stripe still needs to improve its API.

There is a second problem. When a charge request times out, the client cannot tell whether the customer was charged.

## Failure or decision

**Versioning.** Each account is pinned to an API version, and a single request can override it with the `Stripe-Version` header. By 2017 the scheme had absorbed almost a hundred incompatible upgrades over six years.

Since `2024-09-30.acacia`, Stripe ships compatible versions monthly and a named major release with breaking changes twice a year.

**Idempotency.** A client can attach a unique `Idempotency-Key` to a request. Retrying with the same key returns the first result and does not repeat the work.

## Mechanism

**Version change modules.** The core code only produces the newest format. Each breaking change is written as a small module that can turn the new format into the previous one. For an older client, Stripe walks back through time, applying each module until it reaches the client's version. Old behaviour stays in those modules and out of the core code.

**Idempotency keys.** Stripe stores the status code and body of the first request for a key, *including 500 errors*, and replays them. It keeps keys for at least 24 hours. If the parameters differ from the original request, it returns an error, which catches accidental reuse.

A 500 therefore means "unknown", not "failed". Stripe advises checking the outcome before starting a new operation.

## Lesson

Compatibility has a cost, and Stripe chose to pay it once, on its own side, in an isolated layer.

The operational lesson is broader: any operation that a client may retry needs a key that makes the retry harmless. This applies to queue consumers, webhooks and Terraform wrappers as much as to payments.

## Would this hit us?

- [ ] Which of our POST endpoints or queue consumers would do the work twice if the message arrived twice?
- [ ] Do our clients retry with exponential backoff *and* jitter? Is there a limit?
- [ ] When we make a breaking API change, how do we know who still uses the old format?
- [ ] Is there one place where compatibility code lives, or is it spread through the codebase as `if version < ...`?

**My notes:**

## Themes

- `partial-failure`: a timeout leaves the outcome unknown, and idempotency keys make retrying safe.
- `reversible-change`: clients can move versions when they choose, one request at a time if they like.
- `boundaries`: compatibility lives in its own layer and stays out of the core code.

## Flashcards

**Q:** How does Stripe serve an old API version without old code paths in its core logic?
**A:** The core produces the newest format, and small version change modules convert the response backwards, one change at a time.
**Q:** What does Stripe return when you retry with the same idempotency key?
**A:** The saved status code and body of the first request, even if it was a 500.
**Q:** What happens if you reuse a Stripe idempotency key with different parameters?
**A:** Stripe returns an error, which guards against accidental reuse.
**Q:** Why should a client treat a 500 or a timeout on a write as "unknown"?
**A:** The operation may have taken effect before the error. Retry with the same key, or check the outcome, before starting a new operation.

## Links

- [APIs as infrastructure: future-proofing Stripe with versioning](https://stripe.com/blog/api-versioning) (original)
- [Designing robust and predictable APIs with idempotency](https://stripe.com/blog/idempotency)
- [Idempotent requests, API reference](https://docs.stripe.com/api/idempotent_requests)
- [Stripe's new API release process](https://stripe.com/blog/introducing-stripes-new-api-release-process)

**Checked (2026-12-25):** all Stripe facts above, from search excerpts of Stripe's own blog and docs.
