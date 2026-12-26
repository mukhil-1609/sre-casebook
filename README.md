# SRE Casebook

An interactive casebook for learning how large systems are designed, operated, scaled and recovered. It has 14 case studies, 12 themes, a hands-on lab, 75 questions and an Anki deck, and it keeps track of your progress and notes.

## Start it

You need **Python 3.9 or newer** and a browser. There is nothing to install.

```
make serve
```

Then open **http://localhost:8321**. Stop it with Ctrl+C.

- Without `make`: `python3 tools/casebook.py serve` (on Windows: `py tools\casebook.py serve`)
- Port in use: `make serve PORT=9000`

It works offline, and it only answers to your own computer.

## How to study

1. **Open the dashboard.** It suggests what to study next.
2. **Read a case** (5 to 7 minutes), then its original source. Take notes beside the text.
3. **Answer "Would this hit us?"** by looking at your own configs and dashboards. This is where most of the learning happens.
4. **Take the knowledge check.** You answer first, and see the solution afterwards.
5. **Do the lab** if there is one.
6. **Import the flashcards into Anki** for long-term memory.
7. **Follow a theme** to see the same idea in other companies.

The first four cases are worth reading together. They are four versions of one story.

## Case studies

<!-- cases:start -->
| # | Case study | Year | Main topic | Difficulty | Lab |
|---|---|---|---|---|---|
| 1 | [Cloudflare: one regex, every CPU](cases/cloudflare-2019-regex/README.md) | 2019 | CI/CD and deployment engineering | foundation | [lab](cases/cloudflare-2019-regex/lab/README.md) |
| 2 | [Cloudflare: the feature file that doubled](cases/cloudflare-2025-feature-file/README.md) | 2025 | CI/CD and deployment engineering | intermediate |  |
| 3 | [CrowdStrike: the 21st input](cases/crowdstrike-2024-channel-file/README.md) | 2024 | Security engineering | intermediate |  |
| 4 | [Fastly: one customer's valid setting](cases/fastly-2021-customer-config/README.md) | 2021 | Networking and traffic management | foundation |  |
| 5 | [Google: error budgets and toil](cases/google-sre-book/README.md) | 2016 | Site reliability engineering | foundation |  |
| 6 | [Netflix: break it on purpose](cases/netflix-chaos-engineering/README.md) | 2011 | Fault tolerance and disaster recovery | intermediate |  |
| 7 | [Stripe: an API that rarely breaks you](cases/stripe-api-versioning/README.md) | 2017 | System architecture | intermediate |  |
| 8 | [Discord: trillions of messages](cases/discord-trillions-of-messages/README.md) | 2023 | Database architecture and scaling | advanced |  |
| 9 | [Figma: sharding Postgres without leaving it](cases/figma-postgres-sharding/README.md) | 2024 | Database architecture and scaling | advanced |  |
| 10 | [Shopify: a monolith with walls](cases/shopify-modular-monolith/README.md) | 2019 | System architecture | intermediate |  |
| 11 | [WhatsApp: a few dozen engineers](cases/whatsapp-small-team/README.md) | 2014 | Performance engineering | advanced |  |
| 12 | [Zerodha: scaling with common sense](cases/zerodha-common-sense/README.md) | 2020 | System architecture | intermediate |  |
| 13 | [37signals: leaving the cloud](cases/37signals-cloud-exit/README.md) | 2023 | Cloud infrastructure | foundation |  |
| 14 | [Jeff Dean: latency numbers](cases/latency-numbers/README.md) | 2010 | Performance engineering | foundation |  |
<!-- cases:end -->

## Your progress and notes

Everything you enter is saved in `progress/progress.json`, inside this folder. The browser stores only your choice of theme.

- **Keep a history:** commit that file. The repository does not ignore it, so remember that your notes are in it before you push to a public place.
- **Backup:** the version before the last change is in `progress/progress.backup.json`.
- **Safety:** if the file is damaged, the app tells you and refuses to overwrite it.
- **Older notes:** text under *My notes* in a case's Markdown file is shown in the app, and never changed by it.

**Overall progress** counts three kinds of steps equally: cases read, labs completed and knowledge checks passed (80% correct).

## Flashcards

In Anki 2.1.54 or newer, choose **File → Import** and pick `anki/casebook.tsv`. It creates a deck called *SRE Casebook*, tagged by case and theme.

Import again after updates. Changed answers update the existing cards and keep your review history. If a *question* is reworded, it becomes a new card.

## Labs

Labs run on your own machine, in a terminal. The app shows the instructions and records your result. At present there is one:

- [One regex, every CPU](cases/cloudflare-2019-regex/lab/README.md): needs Go 1.24 or newer and `make`.

## Learning with Claude Code

Open this folder in Claude Code. [CLAUDE.md](CLAUDE.md) tells it how to act as your mentor. For example:

- "Explain the Discord case from first principles."
- "Walk me through the diagram in the Figma case."
- "Quiz me on the last case I read."
- "Challenge my notes on the Stripe case."
- "Here is our Terraform. Which of these cases could happen to us?"
- "Compare how Figma and Discord dealt with their databases."

It may read your progress. It will not change your notes, your status or the case studies unless you ask.

## How far you can trust it

On 26 December 2026, 13 of the 14 cases were checked against original engineering posts, papers and postmortems. For the latency table, the original page could not be opened. Each page shows how reliable it is:

| Mark | Meaning |
|---|---|
| none | Found in an original source |
| ‡ | Reported by a secondary source, not confirmed in the original |
| † | Not confirmed in any source that could be read |
| "Lab result" | Measured in this repository's lab, not in the real event |
| "Our reading", "Analysis" | The casebook's own reasoning |

[docs/CONTENT-AUDIT.md](docs/CONTENT-AUDIT.md) lists what was checked, what was corrected and what could not be opened.

## Add to it

```
make new CASE=github-2018-split-brain         # a new case, with its questions
make new-lab CASE=discord-trillions-of-messages
make build                                    # update THEMES.md, the table above and the Anki deck
make check                                    # validate everything
make test                                     # run the test suite
```

A new page appears in the app when you reload it. [QUEUE.md](QUEUE.md) lists the next candidates.

## How it is built

| Path | What it is |
|---|---|
| `cases/<name>/README.md` | A case study in Markdown, with its facts at the top |
| `cases/<name>/quiz.md` | Its questions |
| `cases/<name>/lab/` | Its lab, if it has one |
| `themes.txt`, `themes/` | The themes, and a page for each |
| `topics.txt` | The topics used for filtering |
| `quiz/cross-case.md` | Questions that connect several cases |
| `app/` | The interface: plain JavaScript modules and one stylesheet, with no build step |
| `tools/` | The local server and the commands above, using only Python's standard library |
| `tests/` | `make test`, and an optional browser test (`tests/browser.cjs`) |

Preact, marked, Mermaid and the Atkinson Hyperlegible font are included in `app/vendor`, with their licences. There is no database, no account and no cloud service.
