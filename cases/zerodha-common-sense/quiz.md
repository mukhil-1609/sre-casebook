# Knowledge check: Zerodha: scaling with common sense

## zer-1: scenario, choice
Traffic rises tenfold within ten seconds. Why is autoscaling not the answer?

- [ ] It is too expensive
  - Cost is not the main problem here.
- [x] New servers start too slowly for it
  - Starting and warming up usually takes longer than the burst. Capacity or efficiency must already be there.
- [ ] It works only for stateless services
  - Even stateless services cannot start instantly.
- [ ] It cannot be used together with Redis
  - The two are unrelated.

## zer-2: reasoning, choice
Zerodha switches off disk persistence on its Redis caches. When is that a good idea?

- [ ] Always, because it is faster
  - If Redis holds the only copy, a restart loses data.
- [ ] Only in a test environment
  - They do it in production, for good reasons.
- [x] When the cache can be rebuilt
  - Then a loss is only an inconvenience, and persistence adds cost without a benefit.
- [ ] When the server has a reliable disk
  - The quality of the disk is not the point.

## zer-3: root-cause, choice
Zerodha's new ClickHouse logging system became read-only at peak. What was the cause?

- [ ] ClickHouse cannot handle that much data without more nodes
  - It handled the volume well after the fix.
- [ ] The disks were full
  - Storage had become much smaller.
- [x] Rows were inserted in many small pieces
  - They added aggregators that collect logs first. The tool was fine, but they used it like a different one.
- [ ] Users ran queries that were too large
  - The problem was on the writing side.

## zer-4: scenario, open
An upstream service becomes twice as slow. Ten minutes later, your own service is down. Explain how that can happen, and what would have prevented it.

**Key points:**
- Requests wait longer, so more of them are in progress at once. {wait, longer, in flight, in progress, concurren, pile, queue}
- The connection pool or the threads run out, or grow and add load upstream. {pool, thread, connection, exhaust, run out}
- Even requests that do not need the slow service are affected. {other requests, unrelated, all requests, share, whole service}
- Prevention: short timeouts and a limit on concurrent requests. {timeout, limit, bulkhead, max}
- Prevention: a circuit breaker and a fallback, such as cached data. {circuit, breaker, fallback, cache, degrade, shed}

**Model answer:** If each request takes twice as long, twice as many are in progress at any moment. At your busiest time, that exhausts the pool or the threads. Requests that never needed the slow service now wait too. If the pool may grow, you open more connections and make the upstream service even slower. Set timeouts close to the normal response time, limit concurrent requests for each dependency, and stop calling a service that mostly fails. Decide beforehand what you show users in the meantime.

## zer-5: architecture, open
Your team is choosing between a managed database and running Postgres itself on virtual machines. Which questions decide it?

**Key points:**
- Who handles backups, failover and upgrades, and have they done it before? {backup, failover, upgrade, patch, experience, who}
- The complete cost, including people's time and not only the bill. {cost, time, people, salary, bill, price}
- Do you need control that the managed service does not offer? {control, extension, tuning, version, access, limit}
- How bad is an hour without the database? {outage, downtime, recovery, rto, rpo, risk, critical}
- Can you change your mind later? {later, move, lock-in, lock in, exit, change, portable}

**Model answer:** Zerodha gains control and saves money, because it has people who know Postgres deeply and maintenance windows outside market hours. Ask whether you have both. Has anybody on the team restored a backup or carried out a failover under pressure? If not, the managed service is probably cheaper, whatever the bill says. Choose self-managed if you need extensions, tuning or a size that the service does not offer. Stay close to standard Postgres in either case, so that you can change your mind.
