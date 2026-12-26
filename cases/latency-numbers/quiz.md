# Knowledge check: Jeff Dean: latency numbers

## lat-1: reasoning, choice
Which of these takes longest?

- [ ] 1,000 main memory references
  - 1,000 × 100 ns = 0.1 ms.
- [ ] One round trip within a data centre
  - 0.5 ms.
- [x] Reading 1 MB sequentially from an old spinning disk
  - 20 ms, plus the time to find it.
- [ ] Reading 1 MB sequentially from an SSD
  - About 1 ms in this table.

## lat-2: scenario, choice
After a failover to another region, the application works, but pages take 6 seconds. All health checks are green. What is the most likely reason?

- [ ] The new region has slower CPUs
  - That would not add seconds.
- [x] The database is still in the old region
  - The application crosses the ocean many times per page. 40 sequential queries at 150 ms are 6 seconds.
- [ ] The load balancer is misconfigured
  - Then you would expect errors, not a constant delay.
- [ ] The DNS records have not yet expired for some of the users
  - Users reach the new region already.

## lat-3: architecture, choice
A page makes 30 sequential calls to services in the same data centre, at 1 ms each. Which change helps most?

- [ ] Use faster servers
  - The time is spent waiting, not computing.
- [ ] Compress the responses
  - Small responses are not limited by bandwidth.
- [x] Batch the calls, or run them in parallel
  - This removes most of the round trips: 30 ms becomes about 2 ms.
- [ ] Move the services to a second data centre
  - That makes every round trip longer.

## lat-4: reasoning, open
A product manager wants the checkout page to load within 200 ms for customers in Europe. Your servers and your database are in California. Is that possible? Show your calculation, and suggest options.

**Key points:**
- One round trip already takes about 150 ms. {150, round trip, one trip}
- A new HTTPS connection needs several round trips before the first byte. {handshake, tls, tcp, several, connection, more than one}
- So it is not possible from California for a new connection. {not possible, impossible, cannot, can't, no}
- Put servers and data, or at least a CDN and connection endpoints, near the users. {cdn, edge, region, europe, closer, near, replica}
- Physics sets the limit, so faster servers do not help. {light, physics, distance, faster server, limit}

**Model answer:** No. A round trip takes about 150 ms, and a new HTTPS connection needs at least two or three before any content arrives, so 300 to 450 ms pass before the server has done any work. Faster servers change nothing. Options, in order of effort: serve static content from a CDN, end TLS connections in Europe and keep warm connections to California, or run the application and a read replica in Europe. The checkout itself must write somewhere, so decide which single step is allowed to cross the ocean.

## lat-5: reasoning, open
You estimate that a request should take 40 ms. In production the 99th percentile is 900 ms. What are the possible explanations, and how do you find the right one?

**Key points:**
- The table describes single operations on an idle system. Under load, requests queue. {queue, wait, load, contention, idle, busy}
- Locks, or exhausted connection pools and threads. {lock, pool, thread, connection}
- Timeouts followed by retries. {retry, retries, timeout}
- Garbage collection, or neighbours on the same host. {garbage, gc, pause, neighbour, neighbor, throttl, cpu limit}
- Use a distributed trace of slow requests, and compare it with a fast one. {trace, tracing, span, profile, compare, waterfall}

**Model answer:** The estimate describes the work, and the 99th percentile mostly describes the waiting. Take traces of several slow requests and compare them with fast ones. If one span is long, look inside that service. If there are gaps *between* spans, something is waiting: a connection pool, a lock, a throttled CPU or garbage collection. A time that is suspiciously close to a round number, such as 500 or 1,000 ms, often means a timeout and a retry. Check whether slow requests cluster in time, which suggests load, or on one instance, which suggests that machine.
