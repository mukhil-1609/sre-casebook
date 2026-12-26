# Knowledge check: Cloudflare: the feature file that doubled

## cf25-1: root-cause, choice
Why did a permissions change alter the output of a query that nobody had touched?

- [ ] It removed access to part of the table, so some of the expected rows were missing
  - Rows were added, not lost.
- [x] The query named no database, and a second one became visible
  - The query relied on what the user could *see*. When that changed, so did the result.
- [ ] It reset the query cache, which then returned old data
  - No cache was involved.
- [ ] It changed the sort order of the results
  - The order was fixed by the query, and order was not the problem.

## cf25-2: reasoning, choice
For a while, the outage came and went every few minutes. Why?

- [ ] Load balancers kept removing the failing servers and adding them back when they recovered
  - The post does not describe this. The cause was in the data.
- [ ] Attack traffic arrived in waves
  - The team considered an attack, but there was none.
- [x] The query ran on updated and old database nodes in turn
  - A new file was built every five minutes. Its quality depended on which node answered.
- [ ] Engineers were repeatedly deploying and reverting a fix
  - The flapping happened before the cause was known.

## cf25-3: architecture, choice
The old proxy (FL) gave every request a bot score of zero when the file was invalid. What is the best criticism of that behaviour?

- [ ] It should have crashed, so that the problem was impossible to miss
  - A crash is visible, but it takes traffic down. That is what FL2 did.
- [ ] It should have reported a random score instead
  - That is just as wrong, and harder to notice.
- [x] It made wrong decisions and told nobody
  - Zero looked like a real answer. Customers' rules acted on it and blocked real visitors.
- [ ] Nothing, because it returned no errors
  - No errors is not the same as correct. This is why silent failures are dangerous.

## cf25-4: architecture, open
A service of yours reloads a generated config file every minute. Design what it should do when a new file arrives, including when the file is bad.

**Key points:**
- Validate before use: size, schema, sensible limits, duplicates. {validat, schema, check, size, limit, duplicate}
- Keep the last known-good version if validation fails. {last known, last good, last-known, previous version, keep the old, old version, fall back, fallback}
- Alert, so that running on old data does not go unnoticed. {alert, alarm, page, metric, notify, log}
- Roll the file out gradually, with an automatic health check. {canary, gradual, staged, percentage, rollout, subset}
- Decide deliberately between failing open and failing closed for this feature. {fail open, fail closed, fail-open, fail-closed, disable the feature, degrade}

**Model answer:** Parse and validate the new file in full before replacing the old one: schema, size, number of entries, duplicates. If it fails, keep the last known-good version, export the version and age of the active file as metrics, and alert when it becomes too old. Send new files to a few instances first and watch error rates before continuing. Decide in advance what happens if there is *no* good file, for example at start-up: whether this feature fails open or closed.

## cf25-5: scenario, open
Your platform returns 5xx errors that come and go. Your key-value store shows symptoms first, your independently hosted status page is down as well, and you had large DDoS attacks last month. What could mislead you, and how would you test your theories?

**Key points:**
- The first component with symptoms may only depend on the one that failed. {depend, downstream, upstream, symptom, first to show, victim}
- Two failures at the same time can be a coincidence. {coincidence, unrelated, independent}
- Recent attacks bias you towards seeing another. {bias, attack, ddos, assum, anchoring}
- Look for recent changes, including data and permission changes. {recent change, what changed, change log, deploy, permission, config}
- Compare the timing of the flapping with periodic jobs. {interval, periodic, every five, cron, schedule, timing, pattern}

**Model answer:** The three signals suggest an attack, and all three misled Cloudflare. Ask what the failing services have in common, and test that component directly. Write down each theory with one observation that would disprove it. For an attack, that is the traffic pattern. List every change of the last hours, including data pipelines and permissions. Errors that repeat at a regular interval suggest something scheduled. Meanwhile, look for mitigation that does not need the cause, as Cloudflare did when it moved some products to an older proxy.
