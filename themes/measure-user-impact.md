# Measure what users feel

Machines produce thousands of metrics. Users notice very few things: whether it works, and how long it takes. Choose signals close to that, and let them settle arguments.

## Why it matters

A metric about a machine tells you what *might* be wrong. A metric about users tells you whether anything *is*. Without the second kind, a team is woken by busy CPUs, and learns about real outages from customers.

A shared user-facing number also changes conversations. "Is it safe to release?", "Did the migration work?" and "Can we run this experiment?" become questions with an answer.

## In practice

- **Choose two or three indicators** for each important user journey, such as the share of successful checkouts and their p99 latency.
- **Measure close to the user:** at the load balancer or in the browser, not deep inside a service.
- **Use percentiles, not averages.** An average of 100 ms can hide one user in a hundred who waits five seconds.
- **Page on symptoms, investigate with causes.** CPU, memory and disk belong on dashboards. The exception is a cause that will certainly become a symptom, such as a disk filling up.
- **Use the same signal** for canaries, chaos experiments and migrations.
- **Remember cost.** A change can be correct for users and still be ten times more expensive to run.

## Questions to think about

- If you could keep one graph, which one would it be? Would your colleagues choose the same?
- Which of your pages last month described something that users noticed?
- What do users experience that you do not measure at all?
