# Knowledge check: across the case studies

These questions connect several cases. They are best after you have read most of them.

## cross-1: reasoning, open
Compare the Cloudflare outages of 2019 and 2025 with the CrowdStrike outage. What do all three share, and which *one* measure would have limited all of them?

**Key points:**
- All three were data, not software: a rule, a feature file and a content file. {data, rule, content, config, not code, file}
- Each had a fast path that skipped the staging used for software. {fast path, faster path, skip, without staging, no staging, separate path, bypass}
- Each reached every location or machine at about the same time. {everywhere, global, all at once, same time, every machine}
- A staged rollout with an automatic health check would have limited all three. {staged, canary, ring, health, gradual, progressive}

**Model answer:** In each case somebody had decided that this kind of change was "only data" and needed speed more than safety. That was reasonable, because attackers are fast. But the data decided what critical code did, and it reached everything at once. The faults were quite different: CPU cost, a limit without a fallback, and a missing input. No single test would have found all three. A canary with an automatic health check would have limited all of them, because it does not need to know what the fault is.

## cross-2: architecture, open
Discord changed its database. Figma kept its database and built a layer above it. Each was right. What was different?

**Key points:**
- Discord could change to a compatible database, so the code hardly changed. {compatible, scylla, cassandra, same interface, drop-in}
- Figma's application depended on relational features. {relational, join, transaction, sql, postgres feature, foreign}
- Each already had relevant experience: Discord with ScyllaDB, Figma with RDS Postgres. {experience, expertise, knowledge, already, known}
- Figma had only months of runway, which favoured a gradual path. {month, runway, time, gradual, deadline}
- Both put a layer in front of the database. {layer, proxy, data service, in front, both}

**Model answer:** Discord had already moved its other databases to ScyllaDB, which speaks the same language as Cassandra and has a similar data model. The change was large in volume but small in concept. Figma's code relied on SQL, joins and transactions. Every alternative meant a migration between different systems, plus new operational knowledge, with months left. So the distance to the next option decided it, not which database was better. Note what both did: they put a layer in front, which reduced the load and hid the details.

## cross-3: reasoning, open
"Prefer technology you understand" appears in the cases of Figma, Zerodha, WhatsApp and 37signals. But WhatsApp used Erlang and patched its kernel. Is that a contradiction?

**Key points:**
- "Boring" means understood by the team, not popular. {understood, understand, team, popular, familiar, know}
- WhatsApp used one unusual stack, and went very deep. {one stack, deep, single, few, focus}
- The technology fitted the problem: huge numbers of light connections. {fit, connection, concurren, right tool, suited, problem}
- The cost is real, for example in hiring. {hiring, hire, cost, maintain, patch, risk}

**Model answer:** Not really. The principle is about how well *you* can operate something at 3 AM, not about how many others use it. WhatsApp chose one unusual technology that fitted its problem closely, and then learned it to the bottom. That is the opposite of collecting new tools. There was a price: they maintained patches and accepted a small pool of candidates. Facebook gave up Erlang in its own chat for that reason. The useful question is how many technologies your team understands deeply, compared with how many it runs.

## cross-4: scenario, open
You join a company as its first SRE. It has 30 services, weekly outages and no agreed priorities. Use at least three of the case studies to plan your first three months.

**Key points:**
- Begin with a user-facing measurement and an SLO for the most important service. {slo, measure, user, error budget, metric}
- Find out what causes the outages. It is usually changes. {change, deploy, cause, postmortem, review, incident}
- Make changes safer: staged rollouts, quick rollback and an off switch. {canary, staged, rollback, roll back, kill switch, gradual}
- Practise one recovery: a restore, a failover or a game day. {practise, practice, game day, restore, failover, drill, chaos}
- Reduce what you operate, and automate toil. {remove, reduce, automat, toil, simplif, consolidat}

**Model answer:** *Month 1:* choose the most important user journey, measure its success rate and agree on an SLO (Google). Review the last ten incidents blamelessly and count how many began with a change, including configuration (Cloudflare, Fastly). *Month 2:* give all changes, including configuration, a canary, a health check and a tested rollback. Add a break-glass path that does not depend on your own platform. *Month 3:* practise one failover and one restore during working hours (Netflix). List systems per person on call, and retire one (WhatsApp, 37signals). Show the SLO before and after.

## cross-5: root-cause, open
In several cases, the system stayed down after the original trigger had gone. Name two, explain the mechanism in each, and give a general defence.

**Key points:**
- AWS in 2015: retries kept the metadata service overloaded. {aws, dynamodb, metadata, retr}
- WhatsApp in 2014: a mass reconnection made message queues explode. {whatsapp, reconnect, queue, pg2, vlan}
- CrowdStrike: machines crashed again before they could download the repaired file. {crowdstrike, boot, crash again, reboot, loop}
- General mechanism: the failure creates load or conditions that keep the failure going. {sustain, feedback, loop, keeps, itself, metastable, vicious}
- Defences: reduce load first, backoff with jitter, limits, and recovery that does not depend on the broken part. {backoff, jitter, limit, shed, reduce load, throttle, independent}

**Model answer:** In the DynamoDB event, a short network problem made many servers ask for large answers at once. Their retries kept the service too busy to recover or even to accept more capacity. At WhatsApp, a router problem made all nodes reconnect, and a module produced messages in proportion to the cube of the number of nodes. CrowdStrike is a relative of these: the repair existed, but crashing machines could not stay online to fetch it. The general defence is to make recovery cheaper than normal operation: shed load, back off with jitter, admit clients slowly, and keep the repair path separate from what is broken.
