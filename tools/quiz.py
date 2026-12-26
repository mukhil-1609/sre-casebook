"""Knowledge-check questions: parsing quiz.md files and evaluating answers.

Format of a question (see templates/quiz.md):

    ## cf19-1: root-cause, choice
    Question text.

    - [ ] A wrong option
      - Why it is wrong
    - [x] The right option
      - Why it is right

    ## cf19-2: scenario, open
    Question text.

    **Key points:**
    - One idea a good answer contains. {keyword, other phrase, two+together}

    **Model answer:** Text.
"""
import re

KINDS = ["root-cause", "scenario", "architecture", "reasoning"]
HEAD = re.compile(r"^## (.+)$", re.M)
TITLE = re.compile(r"^([a-z0-9-]+): ([a-z-]+), (choice|open)$")
OPTION = re.compile(r"^- \[( |x)\] (.+)\n  - (.+)$", re.M)
POINT = re.compile(r"^- (.+?) \{(.+?)\}$", re.M)


def parse(text):
    questions, errors = [], []
    parts = HEAD.split(text)
    for title, body in zip(parts[1::2], parts[2::2]):
        m = TITLE.match(title.strip())
        if not m:
            errors.append(f"bad question heading: '{title}'")
            continue
        qid, kind, form = m.groups()
        q = {"id": qid, "kind": kind, "form": form}
        if kind not in KINDS:
            errors.append(f"{qid}: kind must be one of {KINDS}")
        if form == "choice":
            q["prompt"] = body.split("\n- [", 1)[0].strip()
            q["options"] = [{"text": t, "correct": c == "x", "why": w} for c, t, w in OPTION.findall(body)]
            if len(re.findall(r"^- \[", body, re.M)) != len(q["options"]):
                errors.append(f"{qid}: every option needs an indented '- reason' line under it")
            if sum(o["correct"] for o in q["options"]) != 1 or len(q["options"]) < 3:
                errors.append(f"{qid}: needs at least 3 options with exactly one marked [x]")
        else:
            prompt, _, rest = body.partition("**Key points:**")
            points, _, model = rest.partition("**Model answer:**")
            q["prompt"], q["model"] = prompt.strip(), model.strip()
            q["points"] = [{"text": t, "keywords": [k.strip().lower() for k in ks.split(",")]}
                           for t, ks in POINT.findall(points)]
            if len(re.findall(r"^- ", points, re.M)) != len(q["points"]):
                errors.append(f"{qid}: a key point is missing its {{keywords}}")
            if len(q["points"]) < 2 or not q["model"]:
                errors.append(f"{qid}: needs at least 2 key points and a model answer")
        if not q["prompt"]:
            errors.append(f"{qid}: has no question text")
        questions.append(q)
    return questions, errors


def public(q):
    """What the browser may see before you answer: no answers, no hints."""
    out = {k: q[k] for k in ("id", "kind", "form", "prompt", "case")}
    if q["form"] == "choice":
        out["options"] = [o["text"] for o in q["options"]]
    return out


def mentions(text, keyword):
    """True if every '+'-joined part starts a word somewhere in the text."""
    return all(re.search(r"\b" + re.escape(part.strip()), text) for part in keyword.split("+"))


def evaluate(q, answer):
    """Judge a multiple-choice answer, or compare a written one with the key points.

    A written answer cannot be judged by keywords alone. The result only suggests which
    points were covered, and the learner confirms or corrects that.
    """
    if q["form"] == "choice":
        if not isinstance(answer, int) or isinstance(answer, bool) or not 0 <= answer < len(q["options"]):
            raise ValueError("answer must be the index of an option")
        right = q["options"][answer]["correct"]
        return {"result": "correct" if right else "missed", "options": q["options"]}
    if not isinstance(answer, str):
        raise ValueError("answer must be text")
    text = re.sub(r"\s+", " ", answer.lower())
    return {"points": [{"text": p["text"], "covered": any(mentions(text, k) for k in p["keywords"])}
                       for p in q["points"]], "model": q["model"]}


def grade(covered, total):
    if total and covered == total:
        return "correct"
    return "partial" if covered * 2 >= total and covered else "missed"
