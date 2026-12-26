# Knowledge check: Stripe: an API that rarely breaks you

## stripe-1: scenario, choice
A "create charge" request to Stripe's API v1 times out. What should the client do?

- [ ] Send it again with a new idempotency key
  - If the first request succeeded, this charges the customer twice.
- [x] Send it again with the same key
  - If the first succeeded, Stripe replays the result. If it never arrived, it runs now.
- [ ] Treat it as failed and show the customer an error
  - The charge may have gone through.
- [ ] Wait 24 hours, then send it again
  - After that, the key may have been removed and the request would count as new.

## stripe-2: reasoning, choice
Now the same request returns HTTP 500. Why is a retry with the same key not enough on API v1?

- [ ] The key is deleted after an error, so the charge may run twice
  - It is kept, and so is the result.
- [ ] Stripe rejects repeated keys
  - It accepts them, and replays the saved result.
- [x] Stripe only replays the saved 500
  - You have to find out what happened: retrieve the object, or wait for the webhook.
- [ ] The parameters are lost
  - They are stored, in order to compare them.

## stripe-3: architecture, choice
How does Stripe answer a client that is pinned to an API version from years ago?

- [ ] It runs an old copy of the API for each version
  - That would mean maintaining dozens of systems.
- [ ] It keeps `if version` checks in every endpoint
  - It avoids exactly this, except for a few changes in behaviour.
- [x] It converts the newest response backwards
  - Each breaking change is a small module that restores the previous format.
- [ ] It asks the client to upgrade
  - The client can stay on its version.

## stripe-4: architecture, open
Your service consumes "order paid" messages from a queue that delivers at least once, and sends a parcel for each. Make it safe against duplicates. What is the key, where do you store it, and what can still go wrong?

**Key points:**
- Use a stable business key, such as the order ID, not a new random value for each delivery. {order id, order_id, business key, message id, event id, stable, unique}
- Record the key and do the work in one transaction, or with a unique constraint. {transaction, unique, constraint, atomic, insert, same time}
- A crash between doing the work and recording it. {crash, between, partial, halfway, in the middle, outbox}
- Two consumers working on the same message at once. {concurrent, parallel, race, lock, two consumer, same time}
- How long to keep keys, compared with the longest possible redelivery. {expir, ttl, retention, how long, days, delete}

**Model answer:** Use the order ID, because it is the same in every delivery. Insert it into a table with a unique constraint, in the same transaction that creates the shipment. A duplicate then fails on the constraint and is acknowledged without work. If creating the shipment calls another company's API, one transaction cannot cover both, so write an "intent" first and send your key along as *their* idempotency key. Keep the keys for longer than the queue can redeliver, including messages replayed by hand.

## stripe-5: reasoning, open
A thousand clients failed at the same moment. Each now retries after exactly 1, 2, 4 and 8 seconds. What is wrong, and what would you change?

**Key points:**
- All clients retry at the same instants, so the load arrives in spikes. {same time, same moment, together, spike, synchron, wave}
- This is the thundering herd problem. {thundering, herd, stampede}
- Add jitter: a random part in each waiting time. {jitter, random}
- Limit the number of retries. {limit, maximum, max, cap, budget, give up}

**Model answer:** The backoff works, but everyone uses the same schedule. The server receives a thousand requests at 1 second, then again at 2, 4 and 8, with nothing in between. Each spike can push it down again. With a random waiting time, for example anything between zero and the current limit, the same requests are spread evenly. Set a maximum number of retries as well, and a maximum waiting time.
