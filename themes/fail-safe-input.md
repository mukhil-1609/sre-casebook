# Internal input is still input

We check what users send, and trust what our own systems produce. But a generated file, a cached value or an answer from another team's service can be malformed too. Usually nobody has decided what should happen then.

## Why it matters

Internal data often goes to critical components, quickly and without review. When it is wrong, the code meets a case that its author considered impossible, and the *language* decides what happens: a crash, a zero or garbage.

There are only a few sensible reactions. Reject the new data and keep the old. Switch the feature off. Or stop. Choose one on purpose, for each input.

## In practice

- **Validate completely, then swap.** Parse the new file, check schema, size, number of entries and duplicates, and only then replace the version in use. Nginx does this when you reload: a broken config leaves the old one running.
- **Keep the last good version on disk,** so that a restart works even when the source is broken.
- **Alert on old data.** Export the age and version of the active config as a metric. Otherwise, falling back quietly hides the problem.
- **Kubernetes:** validate custom resources with a schema and admission rules, and test manifests in CI.
- **Bound everything:** number of entries, length, recursion, time.
- **Search your code** for `panic`, `unwrap`, `log.Fatal` and `must` wherever it reads data at run time.

## Questions to think about

- For one service you run: what happens if its config file is empty? What if it is ten times larger?
- When is it right to stop instead of continuing with old data? Think of certificates, prices and access rules.
- How would you find out that a service has been running on last week's config?
