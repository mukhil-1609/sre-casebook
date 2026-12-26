# Protect the datastore

Application servers are easy to add and easy to replace. The database is neither. It holds the state, it is hard to scale, and losing it is the worst thing that can happen. So shape the traffic before it arrives.

## Why it matters

Most scaling problems end at the database. Adding application servers can even make things worse, because each one brings more connections and more queries.

Moving to a stronger database is slow and risky. Reducing or smoothing the load is usually quicker, and it helps whichever database you have.

## In practice

- **Look at the worst queries first.** `pg_stat_statements` and `EXPLAIN ANALYZE` often buy more time than new hardware.
- **Pool connections.** PgBouncer or a similar tool lets thousands of clients share a few dozen connections.
- **Merge identical reads,** for example with `singleflight` in Go. This helps most when a popular cache entry expires.
- **Cache what is read often,** and add a random amount to the expiry times, so that entries do not all expire together.
- **Limit and shed load** in front of the database. Rejecting 5% of requests is better than losing 100%.
- **Know your hot key.** One customer, channel or product often receives a surprising share of the traffic.

## Questions to think about

- What happens to your database if your cache restarts empty, at peak time?
- Which single query, if it became ten times more frequent, would bring the system down?
- If your autoscaler doubles the application pods, how many database connections is that?
