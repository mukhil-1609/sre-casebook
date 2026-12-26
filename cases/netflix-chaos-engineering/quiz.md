# Knowledge check: Netflix: break it on purpose

## nf-1: reasoning, choice
Netflix measures its steady state by streams started per second, not by CPU or error logs. Why?

- [ ] It is easier to collect
  - Ease is not the reason. CPU is simpler to collect.
- [x] It shows whether people can use the service
  - A chaos experiment asks if users are affected, so the metric must answer that.
- [ ] It reacts to a failure several minutes faster than CPU metrics do
  - Speed is not the point the authors make.
- [ ] CPU data is not available on AWS
  - It is available, and Netflix watches such metrics as well.

## nf-2: root-cause, choice
In the AWS event of September 2015, the network disruption was brief. Why did the outage last for hours?

- [ ] The network failed again several times
  - AWS describes one brief disruption as the trigger.
- [ ] Data was corrupted and had to be restored from backups
  - There was no data loss of this kind.
- [x] Retries kept a metadata service overloaded
  - The trigger had gone, but the load it created sustained itself.
- [ ] Nobody noticed until customers complained
  - The duration came from the mechanism and the failed first repair.

## nf-3: architecture, choice
AWS could not add capacity to the metadata service, because it was too busy to accept it. What broke the deadlock?

- [ ] Restarting every storage server
  - They would all ask for their data again, at once.
- [x] Pausing the requests to it
  - Once the load dropped, capacity could be added and the servers brought back.
- [ ] Moving customers to another region
  - AWS repaired the service itself. Moving away is an option for customers, not a repair.
- [ ] Increasing the retry limit
  - More retries would have added load.

## nf-4: scenario, open
You want to run your team's first chaos experiment on a web shop in Kubernetes. Describe it: hypothesis, metric, scope, stop condition and what you do with the result.

**Key points:**
- One user-facing metric as steady state, such as completed checkouts. {checkout, orders, success, metric, steady, user}
- A hypothesis that you expect to be true. {hypothes, expect, should, assume, believe}
- A small scope: one pod or one dependency, and few users. {one pod, single, small, percent, one service, blast, staging, limit}
- A stop condition, and somebody watching. {stop, abort, threshold, watch, rollback}
- Follow-up: fix what you find, then automate the experiment. {fix, automat, repeat, follow, document, learn}

**Model answer:** "If we delete one of three pods of the recommendation service at 11 AM on a Tuesday, completed checkouts per minute stay within normal variation, because the page falls back to a static list." Try it in staging first, then in production with the team present. Stop if checkouts drop by more than 5% for one minute. If the hypothesis fails, you have found a weakness cheaply. Fix it and repeat. If it holds, run it automatically every week, because the system will change.

## nf-5: architecture, open
Every client of your internal authentication service retries three times, immediately, when a request fails. Explain what happens when that service becomes slow for ten seconds, and redesign the clients.

**Key points:**
- Retries multiply the load just when the service is weakest. {multipl, more load, amplif, three times, four times, overload}
- The clients become synchronised and return together. {synchron, same time, thundering, together, spike}
- Exponential backoff with jitter. {backoff, back-off, jitter, random}
- A limit on retries, such as a retry budget or a circuit breaker. {budget, circuit, breaker, limit, cap, max}
- A fallback, such as a cached result that is still valid. {cache, fallback, fall back, degrade, stale}

**Model answer:** The load rises up to four times, because every failed request is sent three more times. The service cannot recover while everyone retries, so ten slow seconds can become an hour. This is what kept DynamoDB down in 2015. Use exponential backoff with jitter, limit retries to a small share of normal traffic, and open a circuit breaker when most requests fail. Accept recently validated tokens from a cache for a few minutes. On the server, reject excess requests early, because an error is cheaper than a timeout.
