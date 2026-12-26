# Content audit, 26 December 2026

All 14 case studies were checked claim by claim. In version 1 the original posts could not be opened, so pages relied on search excerpts and general knowledge. This time the originals were read in full, unless this page says otherwise.

## Summary

- 43 original documents and 9 secondary articles were read. Six more secondary articles are linked, but only excerpts were read.
- The 33 details marked † in version 1 were all checked. Most were confirmed, some were wrong and have been corrected, and claims without support were removed.
- Four original pages refused automated access. They are listed below.
- Every page now has an *Evidence* section with its own limits.

## Corrections

These statements in version 1 were wrong or misleading:

| Case | Version 1 said | The source says |
|---|---|---|
| CrowdStrike | No remote fix could reach crashed machines | The first recovery step was a reboot, and some machines then fetched the good file |
| Cloudflare 2025 | The proxy crashed | Only the new proxy returned errors. The old one silently gave every request a bot score of zero. |
| Cloudflare 2019 | The managed rules were switched off at 14:07 | The entire WAF was switched off |
| Fastly | The bug had passed a staged rollout | The post does not say how it was rolled out |
| Google | Users cannot tell 99.99% from 100% | The book compares 99.99% with 99.999%, on a phone that is 99% reliable |
| Netflix | Chaos Monkey ends an instance in every cluster every weekday | By default, a group loses one every two days on average |
| Netflix | The AWS event began at 2:13 AM | 2:19 AM PDT |
| Stripe | After a 500, retry with the same key | On API v1 that only replays the 500. Find out what happened first. |
| Discord | The migration took nine days | Nine days was the estimate. It finished "several days later". |
| Discord | It moved to Cassandra in 2017 | 2017 is the date of the post. The move came more than a year earlier. |
| Figma | The proxy rejects queries that it cannot route | It sends them to every shard |
| Shopify | Components have clear boundaries | That was the goal. In 2020, almost none had a complete one. |
| WhatsApp | The record was 2 million connections per server | 2.8 million |
| WhatsApp | The team knew Erlang deeply | The engineer who led the tuning was new to it |
| Zerodha | No request in the trading flow touches disk | This is said only of data that the app displays |
| 37signals | Files moved last because of their size and transfer fees | They were under a contract until June 2025 |

Two flashcards gave wrong answers (Stripe on HTTP 500, 37signals on S3), and others were made more precise. Two questions had a false premise and were replaced (Fastly on staged rollout, Zerodha on the trading flow), and three were added. **The other 50 of 52 questions are unchanged**, so Anki keeps their review history.

## Sources that could not be opened

| Source | Case | What this affects |
|---|---|---|
| Netflix Technology Blog | Netflix | Dates of the early tools, and what Netflix did on 20 September 2015. Now based on secondary sources (‡). The Netflix team's own paper covers the method. |
| ACM Queue, *The Antifragile Organization* | Netflix | Background only |
| WhatsApp Blog, *1 million is so 2011* | WhatsApp | The figure itself is confirmed by the engineer's slides |
| Peter Norvig's page | Latency numbers | The attribution. The values come from the widely shared version. |

They open normally in a browser. If you read one, tell Claude Code what it says, and it can update the page.

## Known gaps

- **WhatsApp in 2014** rests mostly on detailed write-ups by others.
- **Internal inconsistencies** in the originals are noted on the page and not resolved, for example the start time of the Cloudflare outage of 2025.
- **Links:** all 66 were tested. None is missing, but 10 refuse automated access, so open those yourself to be sure.
- **Search excerpts only:** a few secondary articles are linked for further reading, but were not read in full. Their entries say so, and no unmarked fact depends on them.
- **`QUEUE.md`** describes future cases from general knowledge. Nothing in it has been checked.
- **Kubernetes** has no case of its own yet.

## Method

The text of each original was downloaded and compared with the page, claim by claim. Each verdict had to quote the source. Quotes were checked against the text by script, and a sample was checked again by hand. Marks (‡ and †) were set from the result.
