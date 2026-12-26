# Practise failure

A recovery path that nobody has used is a guess. Backups, failovers, break-glass accounts and runbooks all decay quietly, because the system changes around them and nothing complains.

## Why it matters

You discover the state of a recovery path either on a calm Tuesday or in the middle of an outage. The path is the same. Only the cost of discovering its problems differs.

Practice also trains people. Someone who has done a failover five times makes better decisions at 3 AM than someone reading the runbook for the first time.

## In practice

- **Restore a backup every month** into an empty environment, automatically, and check the *data*, not only the exit code. Record how long it takes.
- **Fail over on purpose** during working hours: a database, a zone or an ingress controller.
- **Use the break-glass account** on a schedule. Log in, do something harmless, and change the credentials.
- **Drain a node** at 11 AM. With good readiness probes and disruption budgets, nobody should notice.
- **Hold a tabletop exercise:** one person plays the incident and the others respond. It needs no infrastructure at all.
- **Begin with something you expect to survive,** in staging, with a way to stop.

## Questions to think about

- Which recovery path does everyone rely on, although nobody has used it for a year?
- What would you *not* dare to switch off now? What does that tell you?
- How would your team work if chat, single sign-on and the wiki were all down?
