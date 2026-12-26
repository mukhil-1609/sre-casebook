"""Reads the casebook's Markdown files into plain data and validates them.

Everything the web app, the Anki export and the generated pages show comes from here.
Standard library only.
"""
import re
from pathlib import Path

import quiz

ROOT = Path(__file__).resolve().parent.parent

# The reading structure, in order. Every case has every section.
READING = ["Background and architecture", "The engineering problem", "What failed or was decided",
           "Root cause and mechanism", "Impact", "Diagnosis and resolution", "Lessons",
           "Trade-offs and alternatives", "What to learn from this", "Would this hit us?"]
SUPPORT = ["Themes", "Related cases", "Flashcards", "Sources", "Evidence"]
LAB_SECTIONS = ["Objective", "Concept", "Prerequisites", "Architecture", "Setup", "Run it",
                "Break it", "Observe and debug", "Recover and roll back", "Expected results",
                "Questions", "Real-world application"]
THEME_SECTIONS = ["Why it matters", "In practice", "Questions to think about"]

# The files use the same headings everywhere. Readers see the wording that fits the case.
SHOWN_AS = {"incident": {"What failed or was decided": "What failed"},
            "other": {"What failed or was decided": "What they decided",
                      "Root cause and mechanism": "How it works",
                      "Impact": "Results",
                      "Diagnosis and resolution": "Problems along the way"}}

KINDS = ["incident", "architecture", "practice"]
DIFFICULTIES = ["foundation", "intermediate", "advanced"]
STATUSES = ["unread", "reading", "read", "lab-pending", "lab-completed", "mastered"]
OLD_STATUSES = {"lab-done": "lab-completed"}  # used by casebook 1.0 pages

CASE_FIELDS = ["title", "org", "year", "kind", "order", "difficulty", "topics",
               "technologies", "problem", "decision", "takeaway"]
LAB_FIELDS = ["title", "time", "difficulty", "tested"]
MIN_CARDS = 3
MIN_QUESTIONS = 4
WORDS_PER_MINUTE = 200

SOURCE = re.compile(r"^- \*\*(Original|Secondary|Code), ([^:*]+):\*\* \[(.+?)\]\((\S+?)\)\.?(?: (.+))?$", re.M)
NOTE_LINE = re.compile(r"^- `([a-z0-9-]+)`: (.+)$", re.M)
CARD = re.compile(r"^\*\*Q:\*\* (.+)\n\*\*A:\*\* (.+)$", re.M)
CHECK_ITEM = re.compile(r"^- \[ \] (.+)$", re.M)
OLD_NOTES = re.compile(r"^\*\*My notes:\*\*[ \t]*\n?(.*)\Z", re.M | re.S)


def split_page(text):
    """Return (front matter dict, lead text, {section title: body})."""
    meta, body = {}, text
    m = re.match(r"---\n(.*?)\n---\n(.*)", text, re.S)
    if m:
        body = m.group(2)
        for line in m.group(1).splitlines():
            key, sep, value = line.partition(":")
            if sep:
                meta[key.strip()] = value.strip()
    # Do not mistake a comment inside a code block for a heading.
    parts, current, lead, fenced = {}, None, [], False
    for line in body.splitlines():
        if line.startswith("```"):
            fenced = not fenced
        if not fenced and line.startswith("## "):
            current = line[3:].strip()
            parts[current] = []
        elif current is None:
            lead.append(line)
        else:
            parts[current].append(line)
    return meta, "\n".join(lead).strip(), {k: "\n".join(v).strip() for k, v in parts.items()}


def csv(value):
    return [v.strip() for v in value.split(",") if v.strip()]


def anchor(title):
    return re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")


def broken_links(path, text):
    out = []
    for target in re.findall(r"\]\(([^)#\s]+)[^)]*\)", text):
        if "://" not in target and not (path.parent / target).exists():
            out.append(f"broken link: {target}")
    return out


class Case:
    def __init__(self, path):
        self.path, self.slug = path, path.parent.name
        self.text = path.read_text(encoding="utf-8")
        self.meta, self.lead, self.sections = split_page(self.text)
        self.topics = csv(self.meta.get("topics", ""))
        self.technologies = csv(self.meta.get("technologies", ""))
        self.themes = NOTE_LINE.findall(self.sections.get("Themes", ""))
        self.related = NOTE_LINE.findall(self.sections.get("Related cases", ""))
        self.cards = CARD.findall(self.sections.get("Flashcards", ""))
        self.sources = SOURCE.findall(self.sections.get("Sources", ""))
        self.checks = CHECK_ITEM.findall(self.sections.get("Would this hit us?", ""))
        self.has_lab = (path.parent / "lab" / "README.md").is_file()
        quiz_path = path.parent / "quiz.md"
        self.quiz_errors = []
        self.questions = []
        if quiz_path.is_file():
            self.questions, self.quiz_errors = quiz.parse(quiz_path.read_text(encoding="utf-8"))
            for q in self.questions:
                q["case"] = self.slug

    @property
    def order(self):
        return int(self.meta["order"]) if self.meta.get("order", "").isdigit() else 0

    @property
    def summary(self):
        m = re.search(r"^> (.+)$", self.lead, re.M)
        return m.group(1) if m else ""

    @property
    def page_notes(self):
        """Notes typed straight into a 1.0 page. Shown in the app, never changed by it."""
        m = OLD_NOTES.search(self.sections.get("Would this hit us?", ""))
        return m.group(1).strip() if m else ""

    @property
    def page_status(self):
        s = self.meta.get("status", "unread")
        return OLD_STATUSES.get(s, s)

    def errors(self, themes, topics, slugs):
        err = []
        for f in CASE_FIELDS:
            if not self.meta.get(f):
                err.append(f"front matter: '{f}' is missing")
        if self.meta.get("kind") not in KINDS:
            err.append(f"kind must be one of {KINDS}")
        if self.meta.get("difficulty") not in DIFFICULTIES:
            err.append(f"difficulty must be one of {DIFFICULTIES}")
        if self.page_status not in STATUSES:
            err.append(f"status must be one of {STATUSES}")
        if not self.order:
            err.append("order must be a number above 0")
        if not self.summary:
            err.append("the one-sentence summary ('> ...' under the title) is missing")
        for t in self.topics:
            if t not in topics:
                err.append(f"topic '{t}' is not defined in topics.txt")
        for s in READING + SUPPORT:
            if not self.sections.get(s):
                err.append(f"section '## {s}' is missing or empty")
        for name, found in (("Themes", self.themes), ("Related cases", self.related)):
            if len(re.findall(r"^- ", self.sections.get(name, ""), re.M)) != len(found):
                err.append(f"a line in {name} is not in the form: - `slug`: reason")
        for slug, _ in self.themes:
            if slug not in themes:
                err.append(f"theme '{slug}' is not defined in themes.txt")
        for slug, _ in self.related:
            if slug not in slugs or slug == self.slug:
                err.append(f"related case '{slug}' does not exist")
        if self.sections.get("Flashcards", "").count("**Q:**") != len(self.cards):
            err.append("a flashcard is malformed: put **Q:** and **A:** on consecutive single lines")
        if len(self.cards) < MIN_CARDS:
            err.append(f"needs at least {MIN_CARDS} flashcards")
        if len(re.findall(r"^- ", self.sections.get("Sources", ""), re.M)) != len(self.sources):
            err.append("a source is not in the form: - **Original, read in full:** [Title](url)")
        if not self.checks:
            err.append("'Would this hit us?' needs '- [ ]' questions")
        if "TODO" in self.text:
            err.append("still contains TODO")
        err += broken_links(self.path, self.text)
        err += [f"quiz.md: {e}" for e in self.quiz_errors]
        if len(self.questions) < MIN_QUESTIONS:
            err.append(f"quiz.md needs at least {MIN_QUESTIONS} questions")
        return err

    def data(self):
        shown = SHOWN_AS.get(self.meta["kind"], SHOWN_AS["other"])
        reading = [{"id": anchor(t), "title": shown.get(t, t),
                    "md": OLD_NOTES.sub("", self.sections.get(t, "")).strip()} for t in READING]
        words = sum(len(s["md"].split()) for s in reading)
        prose = "\n".join(s["md"] for s in reading)
        return {
            "slug": self.slug, "title": self.meta["title"], "org": self.meta["org"],
            "year": int(self.meta["year"]), "kind": self.meta["kind"], "order": self.order,
            "difficulty": self.meta["difficulty"], "topics": self.topics,
            "technologies": self.technologies, "summary": self.summary,
            "problem": self.meta["problem"], "decision": self.meta["decision"],
            "takeaway": self.meta["takeaway"],
            "themes": [{"slug": s, "note": n} for s, n in self.themes],
            "related": [{"slug": s, "note": n} for s, n in self.related],
            "sections": reading, "minutes": max(1, round(words / WORDS_PER_MINUTE)),
            "sources": [{"type": t.lower(), "access": a, "title": n, "url": u, "note": x}
                        for t, a, n, u, x in self.sources],
            "evidence": self.sections["Evidence"],
            "unverified": prose.count("†"), "secondary": prose.count("‡"),
            "cards": len(self.cards), "questions": [q["id"] for q in self.questions],
            "hasLab": self.has_lab, "pageNotes": self.page_notes, "pageStatus": self.page_status,
        }


class Lab:
    def __init__(self, case):
        self.case = case
        self.path = case.path.parent / "lab" / "README.md"
        self.text = self.path.read_text(encoding="utf-8")
        self.meta, self.lead, self.sections = split_page(self.text)

    def errors(self):
        err = [f"front matter: '{f}' is missing" for f in LAB_FIELDS if not self.meta.get(f)]
        err += [f"section '## {s}' is missing or empty" for s in LAB_SECTIONS if not self.sections.get(s)]
        if "TODO" in self.text:
            err.append("still contains TODO")
        return err + broken_links(self.path, self.text)

    def data(self):
        return {"case": self.case.slug, "title": self.meta["title"], "time": self.meta["time"],
                "difficulty": self.meta["difficulty"], "tested": self.meta["tested"],
                "path": self.path.parent.relative_to(self.path.parents[3]).as_posix(), "lead": strip_title(self.lead),
                "sections": [{"id": anchor(t), "title": t, "md": b} for t, b in self.sections.items()]}


class Theme:
    def __init__(self, slug, title, principle, root):
        self.slug, self.title, self.principle = slug, title, principle
        self.path = root / "themes" / f"{slug}.md"
        self.text = self.path.read_text(encoding="utf-8") if self.path.is_file() else ""
        _, self.lead, self.sections = split_page(self.text)

    def errors(self):
        if not self.text:
            return [f"themes/{self.slug}.md is missing"]
        err = [f"section '## {s}' is missing or empty" for s in THEME_SECTIONS if not self.sections.get(s)]
        return err + broken_links(self.path, self.text)

    def data(self):
        return {"slug": self.slug, "title": self.title, "principle": self.principle,
                "lead": strip_title(self.lead),
                "sections": [{"id": anchor(t), "title": t, "md": b} for t, b in self.sections.items()]}


def strip_title(lead):
    return re.sub(r"\A# .+\n*", "", lead).strip()


def read_table(path):
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.strip() and not line.startswith("#"):
            rows.append([p.strip() for p in line.split("|")])
    return rows


class Library:
    def __init__(self, root=ROOT):
        self.root = root
        self.topics = dict(read_table(root / "topics.txt"))
        self.themes = {s: Theme(s, t, p, root) for s, t, p in read_table(root / "themes.txt")}
        self.cases = sorted((Case(p) for p in (root / "cases").glob("*/README.md")),
                            key=lambda c: (c.order, c.slug))
        self.labs = [Lab(c) for c in self.cases if c.has_lab]
        self.cross, self.cross_errors = [], []
        cross = root / "quiz" / "cross-case.md"
        if cross.is_file():
            self.cross, self.cross_errors = quiz.parse(cross.read_text(encoding="utf-8"))
            for q in self.cross:
                q["case"] = None

    @property
    def questions(self):
        return [q for c in self.cases for q in c.questions] + self.cross

    def errors(self):
        slugs = {c.slug for c in self.cases}
        out = [f"cases/{c.slug}: {e}" for c in self.cases for e in c.errors(self.themes, self.topics, slugs)]
        out += [f"cases/{x.case.slug}/lab: {e}" for x in self.labs for e in x.errors()]
        out += [f"themes/{t.slug}: {e}" for t in self.themes.values() for e in t.errors()]
        out += [f"quiz/cross-case.md: {e}" for e in self.cross_errors]
        for what, values in (("question id", [q["id"] for q in self.questions]),
                             ("order", [c.order for c in self.cases])):
            for v in sorted({v for v in values if values.count(v) > 1}):
                out.append(f"duplicate {what}: {v}")
        return out

    def drop_invalid(self):
        """Hide pages that have errors, so that one unfinished page cannot stop the app."""
        problems = self.errors()
        slugs = {c.slug for c in self.cases}
        self.cases = [c for c in self.cases if not c.errors(self.themes, self.topics, slugs)]
        self.labs = [x for x in self.labs if x.case in self.cases and not x.errors()]
        kept, with_lab = {c.slug for c in self.cases}, {x.case for x in self.labs}
        for c in self.cases:
            c.related = [(s, n) for s, n in c.related if s in kept]
            c.has_lab = c in with_lab
        if self.cross_errors:
            self.cross = []
        return problems

    def lab_ideas(self):
        """Labs listed in QUEUE.md that nobody has built yet."""
        path = self.root / "QUEUE.md"
        if not path.is_file():
            return []
        _, _, sections = split_page(path.read_text(encoding="utf-8"))
        ideas = next((b for t, b in sections.items() if t.startswith("Lab ideas")), "")
        return [{"case": s if s in {c.slug for c in self.cases} else None, "text": t}
                for s, t in NOTE_LINE.findall(ideas)]

    def data(self):
        return {"cases": [c.data() for c in self.cases],
                "themes": [t.data() for t in self.themes.values()],
                "topics": [{"slug": s, "title": t} for s, t in self.topics.items()],
                "labs": [x.data() for x in self.labs], "labIdeas": self.lab_ideas(),
                "questions": [quiz.public(q) for q in self.questions],
                "cards": sum(len(c.cards) for c in self.cases)}
