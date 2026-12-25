# SRE casebook

A personal casebook for a DevOps/SRE/cloud engineer who is learning from real case studies.

## Layout

- `cases/<slug>/README.md`: one page per case. The only place where content is written.
- `cases/<slug>/lab/`: a runnable reproduction, next to its case.
- `themes.txt`: theme definitions.
- `THEMES.md`, `anki/casebook.tsv` and the table in `README.md` are generated. Never edit them by hand.

## Adding a case

1. Take the next entry from `QUEUE.md`, or the case the user names.
2. `make new CASE=<org>-<year>-<topic>`, then fill in every section.
3. Read the original source if you can reach it. Mark any fact you could not confirm with †, and state in **Checked** what was confirmed, how, and on what date.
4. Remove the entry from `QUEUE.md`. Run `make build` and `make check`.

## Rules for pages

- One idea per page, readable in about 5 minutes. Explain mechanisms well enough to redraw them on a whiteboard.
- "Would this hit us?" questions must be answerable by looking at a real config, dashboard or repo.
- **My notes** and `status` belong to the user. Do not write in or change them unless asked.
- Reuse existing themes. Add one only if at least two cases would use it.
- Theme lines have the form: - `slug`: how it shows up here.
- Flashcards: `**Q:**` and `**A:**` on consecutive single lines, one fact each. Rewording a question resets its Anki history, so prefer to change the answer.
- If sources disagree on a number, give the range or leave it out.

## Rules for labs

- Small, local and runnable with `make up`, `make break`, `make observe`, `make rollback` and `make down`. Bind to 127.0.0.1.
- Run every step before writing the README, and put the measured results in it.
- Ask questions first and hide the answers in `<details>`.

## Quizzing the user

Use only pages with status `read` or `lab-done`. Prefer "what would you do?" scenarios to recall, one question at a time. Wait for the answer before giving yours.
