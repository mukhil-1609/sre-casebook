# Prefer technology you understand

"Boring" does not mean old, or popular. It means that *your team* knows how it behaves when it breaks. That knowledge takes years to build. A new tool begins without it.

## Why it matters

Every technology brings unknown failure modes, and you discover them in production. A team can afford only a few such discoveries at a time.

This is not an argument against change. The teams in this casebook change tools when a measured problem requires it, and when they can operate the result. The cost of learning is simply part of the price.

## In practice

- **Count what you run.** List languages, databases, queues and pipelines, and note who understands each one *well*. Gaps are risks.
- **Before adding a tool,** ask what the existing ones can do. Postgres can be a queue, a document store and a search index for longer than most people expect.
- **Write down the operating plan** for a new tool: upgrades, backups, monitoring, and who answers at night.
- **Run a trial with an end date,** and remove the loser.
- **Retire as well as add.** Two tools for the same job double the learning and halve the depth.
- **Unusual can be fine,** if it fits the problem closely and the team commits to learning it fully.

## Questions to think about

- Which of your tools would you not choose again today? What keeps you from removing it?
- Which technology does exactly one person on your team understand?
- When did a new tool really pay off for you? What was different that time?
