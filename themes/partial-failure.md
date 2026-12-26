# Expect partial failure

In a distributed system, "it works" and "it is down" are the rare cases. The usual one lies between them: some requests are slow, some are lost, and some succeed without your knowing. Half of the nodes have the new version.

## Why it matters

Programs written for a single machine assume that a call returns or fails. Over a network, there is a third result: *no answer*. The work may or may not have been done.

Many outages grow from how systems react to that. Endless retries multiply the load. Missing timeouts let one slow service hold everything. So the reaction needs as much design as the normal path.

## In practice

- **Set a timeout on every network call.** Without one, the default is often "wait forever".
- **Retry with exponential backoff and jitter,** with a limit, and at *one* layer only. If three layers each try three times, one request becomes 27.
- **Make writes idempotent,** with a key that is the same on every attempt.
- **Use circuit breakers and fallbacks:** old data, a default, or a page without that section.
- **During a rollout,** old and new versions run side by side. APIs, database schemas and messages must work with both.
- **Decide what is acceptable.** An error budget says how much failure is fine.

## Questions to think about

- Pick one call between two of your services. What happens if the answer takes 30 seconds?
- Where in your system could a retry cause something to happen twice?
- How many layers retry the same request, from the browser to the database?
