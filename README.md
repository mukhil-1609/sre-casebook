# SRE casebook

Case studies in reliability and infrastructure, written to be used: each page ends with questions to ask about your own systems.

## Case studies

<!-- cases:start -->
| # | Case study | Year | Kind | Status | Lab |
|---|---|---|---|---|---|
| 1 | [Cloudflare: one regex, every CPU](cases/cloudflare-2019-regex/README.md) | 2019 | incident | unread | [lab](cases/cloudflare-2019-regex/lab/README.md) |
| 2 | [Cloudflare: the feature file that doubled](cases/cloudflare-2025-feature-file/README.md) | 2025 | incident | unread |  |
| 3 | [CrowdStrike: the 21st input](cases/crowdstrike-2024-channel-file/README.md) | 2024 | incident | unread |  |
| 4 | [Fastly: one customer's valid setting](cases/fastly-2021-customer-config/README.md) | 2021 | incident | unread |  |
| 5 | [Google: error budgets and toil](cases/google-sre-book/README.md) | 2016 | practice | unread |  |
| 6 | [Netflix: break it on purpose](cases/netflix-chaos-engineering/README.md) | 2011 | practice | unread |  |
| 7 | [Stripe: an API that never breaks you](cases/stripe-api-versioning/README.md) | 2017 | architecture | unread |  |
| 8 | [Discord: trillions of messages](cases/discord-trillions-of-messages/README.md) | 2023 | architecture | unread |  |
| 9 | [Figma: sharding Postgres without leaving it](cases/figma-postgres-sharding/README.md) | 2024 | architecture | unread |  |
| 10 | [Shopify: a monolith with walls](cases/shopify-modular-monolith/README.md) | 2019 | architecture | unread |  |
| 11 | [WhatsApp: a few dozen engineers](cases/whatsapp-small-team/README.md) | 2014 | architecture | unread |  |
| 12 | [Zerodha: scaling with common sense](cases/zerodha-common-sense/README.md) | 2020 | architecture | unread |  |
| 13 | [37signals: leaving the cloud](cases/37signals-cloud-exit/README.md) | 2023 | architecture | unread |  |
| 14 | [Jeff Dean: latency numbers](cases/latency-numbers/README.md) | 2010 | practice | unread |  |
<!-- cases:end -->

`status` lives at the top of each page: `unread`, `reading`, `read` or `lab-done`. Change it there, then run `make build`.

## How to use it

1. **Read a page** (about 5 minutes), then the original post linked at the bottom.
2. **Answer "Would this hit us?"** by looking at a real config or dashboard, and write under *My notes*. This is where most of the learning happens.
3. **Do the lab** if there is one.
4. **Follow a theme** in [THEMES.md](THEMES.md) to see the same idea in other companies.
5. **Review the flashcards** in Anki.

Pages 1 to 4 are worth reading together. They are four versions of one story.

## Flashcards

In Anki (2.1.54 or newer), choose **File → Import** and pick `anki/casebook.tsv`. It creates a deck called *SRE Casebook*, tagged by case and theme.

Import again after updates. Changed answers update the existing cards and keep your review history. If a *question* is reworded, it becomes a new card.

## Working on it with Claude Code

Open this folder in Claude Code. [CLAUDE.md](CLAUDE.md) holds the conventions, so short requests are enough:

- "Add the next case from the queue"
- "Quiz me on the themes I have read"
- "Build the lab for Discord"
- "Here is our Terraform. Which of these cases could happen to us?"

## By hand

```
make new CASE=github-2018-split-brain   # start a page from the template
make build                              # update THEMES.md, the table above and the cards
make check                              # validate pages and links between them
```

Only Python 3 is needed. The next candidates are in [QUEUE.md](QUEUE.md).

## Accuracy

Pages were written from search excerpts, secondary coverage and Claude's own knowledge, because the original posts could not be opened when they were written. Each page says what was checked. Details marked † were not confirmed, so check the original before quoting them.
