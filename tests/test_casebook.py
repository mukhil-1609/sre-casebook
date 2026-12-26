"""Tests for the casebook. Run with `make test`. Standard library only."""
import http.client
import json
import shutil
import sys
import tempfile
import threading
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

import casebook  # noqa: E402
import quiz  # noqa: E402
from library import READING, STATUSES, Library  # noqa: E402
from progress import Progress, ProgressError  # noqa: E402
from server import make_server  # noqa: E402

CONTENT = ["cases", "themes", "quiz", "topics.txt", "themes.txt", "QUEUE.md", "README.md"]


def copy_content(target):
    for name in CONTENT:
        src = ROOT / name
        if src.is_dir():
            shutil.copytree(src, target / name, ignore=shutil.ignore_patterns("bin", ".run"))
        else:
            shutil.copy(src, target / name)
    return target


class TempDir(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.dir = Path(folder.name)


class ContentTest(unittest.TestCase):
    def test_everything_is_valid(self):
        self.assertEqual(Library().errors(), [])

    def test_generated_files_are_current(self):
        for path, text in casebook.outputs(Library()).items():
            self.assertEqual(path.read_text(encoding="utf-8"), text, f"run `make build` ({path.name})")

    def test_every_case_has_the_full_reading_structure(self):
        for case in Library().data()["cases"]:
            self.assertEqual(len(case["sections"]), len(READING), case["slug"])
            self.assertTrue(all(s["md"] for s in case["sections"]), case["slug"])
            self.assertTrue(case["sources"], case["slug"])

    def test_the_correct_option_is_not_always_the_longest(self):
        choice = [q for q in Library().questions if q["form"] == "choice"]
        longest = sum(max(q["options"], key=lambda o: len(o["text"]))["correct"] for q in choice)
        self.assertLess(longest / len(choice), 0.5)


class ValidatorTest(TempDir):
    def errors_after(self, name, old, new):
        root = copy_content(self.dir)
        path = root / name
        text = path.read_text(encoding="utf-8")
        self.assertIn(old, text)
        path.write_text(text.replace(old, new, 1), encoding="utf-8")
        return "\n".join(Library(root).errors())

    def test_missing_section(self):
        self.assertIn("section '## Impact' is missing",
                      self.errors_after("cases/latency-numbers/README.md", "## Impact", "## Effect"))

    def test_unknown_theme(self):
        self.assertIn("theme 'arithmetic' is not defined",
                      self.errors_after("cases/latency-numbers/README.md", "- `do-the-arithmetic`", "- `arithmetic`"))

    def test_broken_link(self):
        self.assertIn("broken link", self.errors_after(
            "cases/cloudflare-2019-regex/lab/README.md", "](../README.md)", "](../MISSING.md)"))

    def test_unfinished_lab_template(self):
        self.assertIn("lab: still contains TODO", self.errors_after(
            "cases/cloudflare-2019-regex/lab/README.md", "## Concept", "TODO\n\n## Concept"))

    def test_malformed_source(self):
        self.assertIn("a source is not in the form",
                      self.errors_after("cases/latency-numbers/README.md", "- **Secondary, read in full:**", "- Secondary:"))

    def test_quiz_with_two_right_answers(self):
        self.assertIn("exactly one marked [x]",
                      self.errors_after("cases/latency-numbers/quiz.md", "- [ ] 1,000 main", "- [x] 1,000 main"))

    def test_duplicate_question_id(self):
        self.assertIn("duplicate question id: lat-1",
                      self.errors_after("cases/latency-numbers/quiz.md", "## lat-2:", "## lat-1:"))


class AnkiTest(TempDir):
    def test_card_identity_depends_on_case_and_question_only(self):
        root = copy_content(self.dir)
        before = casebook.render_anki(Library(root)).splitlines()
        path = root / "cases/latency-numbers/README.md"
        text = path.read_text(encoding="utf-8")
        path.write_text(text.replace("**A:** 100 ns and 500 µs.", "**A:** Changed."), encoding="utf-8")
        after = casebook.render_anki(Library(root)).splitlines()
        self.assertNotEqual(before, after)
        self.assertEqual([r.split("\t")[0] for r in before], [r.split("\t")[0] for r in after])

    def test_rows_have_four_columns(self):
        rows = [r for r in casebook.render_anki(Library()).splitlines() if not r.startswith("#")]
        self.assertTrue(rows)
        self.assertTrue(all(len(r.split("\t")) == 4 for r in rows))


class QuizTest(unittest.TestCase):
    TEXT = """# T

## a-1: scenario, choice
Pick one.

- [ ] Wrong
  - Because
- [x] Right
  - Indeed
- [ ] Also wrong
  - No

## a-2: reasoning, open
Explain.

**Key points:**
- Mitigate first. {roll back, switch+off}
- Tell customers. {status page}

**Model answer:** Do it.
"""

    def setUp(self):
        (self.choice, self.open), errors = quiz.parse(self.TEXT)
        self.assertEqual(errors, [])

    def test_answers_are_not_revealed(self):
        shown = json.dumps([quiz.public({**q, "case": "x"}) for q in (self.choice, self.open)])
        for secret in ("Indeed", "Because", "correct", "Mitigate", "Do it", "status page"):
            self.assertNotIn(secret, shown)

    def test_choice(self):
        self.assertEqual(quiz.evaluate(self.choice, 1)["result"], "correct")
        self.assertEqual(quiz.evaluate(self.choice, 0)["result"], "missed")
        for bad in (3, -1, "1", None, True):
            with self.assertRaises(ValueError):
                quiz.evaluate(self.choice, bad)

    def test_open_suggests_covered_points(self):
        points = quiz.evaluate(self.open, "I would SWITCH the rule off.")["points"]
        self.assertEqual([p["covered"] for p in points], [True, False])

    def test_grade(self):
        self.assertEqual([quiz.grade(n, 4) for n in (4, 2, 1, 0)], ["correct", "partial", "missed", "missed"])


class ProgressTest(TempDir):
    def setUp(self):
        super().setUp()
        self.path = self.dir / "progress" / "progress.json"
        self.store = Progress(self.path)

    def update(self, **change):
        return self.store.update_case("c", change, STATUSES, True, ["one", "two"])["cases"]["c"]

    def test_survives_a_restart_and_keeps_other_fields(self):
        self.update(status="reading", notes="first")
        self.update(takeaways="second")
        entry = Progress(self.path).load()["cases"]["c"]
        self.assertEqual((entry["status"], entry["notes"], entry["takeaways"]), ("reading", "first", "second"))
        self.assertTrue(entry["lastStudied"])

    def test_lab_completion_outlives_mastered(self):
        self.update(status="lab-completed")
        self.assertIn("labCompletedOn", self.update(status="mastered"))
        self.assertNotIn("labCompletedOn", self.update(status="lab-pending"))

    def test_checks_can_be_ticked_and_cleared(self):
        self.update(checks={"one": True, "two": True})
        self.assertEqual(self.update(checks={"one": False})["checks"], ["two"])

    def test_rejects_bad_input_without_writing(self):
        self.update(notes="keep")
        before = self.path.read_bytes()
        for change in ({"status": "done"}, {"notes": 5}, {"nope": "x"}, {"checks": {"three": True}},
                       {"lastStudied": "yesterday"}, {"notes": "x" * 100001}):
            with self.assertRaises(ValueError):
                self.update(**change)
        self.assertEqual(self.path.read_bytes(), before)
        with self.assertRaises(ValueError):
            self.store.update_case("c", {"status": "lab-pending"}, STATUSES, False, [])

    def test_damaged_file_is_never_overwritten(self):
        self.path.parent.mkdir()
        for damaged in ('{"version": 1, "cases": {', "[]", '{"version": 99}'):
            self.path.write_text(damaged)
            with self.assertRaises(ProgressError):
                self.update(notes="new")
            self.assertEqual(self.path.read_text(), damaged)

    def test_previous_version_is_kept_as_a_backup(self):
        self.update(notes="old")
        self.update(notes="new")
        backup = json.loads(self.path.with_name("progress.backup.json").read_text())
        self.assertEqual(backup["cases"]["c"]["notes"], "old")


class ServerTest(TempDir):
    def setUp(self):
        super().setUp()
        self.root = copy_content(self.dir)
        shutil.copytree(ROOT / "anki", self.root / "anki")
        self.httpd = make_server(0, self.root)
        self.port = self.httpd.server_address[1]
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.addCleanup(self.httpd.server_close)
        self.addCleanup(self.httpd.shutdown)

    def call(self, method, path, body=None, **headers):
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        self.addCleanup(conn.close)
        headers = {"Host": f"localhost:{self.port}", **{k.replace("_", "-"): v for k, v in headers.items()}}
        if body is not None:
            headers.setdefault("Content-Type", "application/json")
        conn.request(method, path, None if body is None else json.dumps(body), headers)
        res = conn.getresponse()
        data = res.read()
        is_json = "json" in (res.getheader("Content-Type") or "")
        return res.status, json.loads(data) if is_json else data

    def test_pages_and_files(self):
        for path in ("/", "/cases", "/cases/latency-numbers", "/quiz?case=x"):
            status, body = self.call("GET", path)
            self.assertEqual(status, 200)
            self.assertIn(b"SRE Casebook", body)
        self.assertEqual(self.call("GET", "/app/styles.css")[0], 200)
        self.assertEqual(self.call("GET", "/anki/casebook.tsv")[0], 200)
        self.assertEqual(self.call("GET", "/api/nothing")[0], 404)

    def test_cannot_read_files_outside_the_app(self):
        for path in ("/app/../tools/server.py", "/app/%2e%2e/tools/server.py", "/app/..%2f..%2f..%2fetc%2fpasswd", "/app/"):
            self.assertEqual(self.call("GET", path)[0], 404, path)

    def test_library_does_not_contain_answers(self):
        _, data = self.call("GET", "/api/library")
        self.assertEqual(len(data["cases"]), len(Library().cases))
        self.assertFalse(any({"points", "model"} & set(q) for q in data["questions"]))

    def test_an_unfinished_page_does_not_stop_the_app(self):
        page = self.root / "cases/figma-postgres-sharding/README.md"
        page.write_text("---\ntitle: TODO\n---\n# TODO\n", encoding="utf-8")
        lab = self.root / "cases/cloudflare-2019-regex/lab/README.md"
        lab.write_text("# Nothing here yet\n", encoding="utf-8")
        status, data = self.call("GET", "/api/library")
        self.assertEqual(status, 200)
        self.assertEqual(len(data["cases"]), len(Library().cases) - 1)
        self.assertEqual(data["labs"], [])
        self.assertFalse(any(c["hasLab"] for c in data["cases"]))
        self.assertFalse(any(r["slug"] == "figma-postgres-sharding" for c in data["cases"] for r in c["related"]))
        self.assertTrue(any("figma" in p for p in data["problems"]))

    def test_progress_round_trip_leaves_content_alone(self):
        before = {p: p.read_bytes() for p in self.root.rglob("*.md")}
        status, _ = self.call("POST", "/api/progress/cases/latency-numbers", {"status": "reading", "notes": "héllo"})
        self.assertEqual(status, 200)
        entry = self.call("GET", "/api/progress")[1]["cases"]["latency-numbers"]
        self.assertEqual((entry["status"], entry["notes"]), ("reading", "héllo"))
        self.assertEqual(before, {p: p.read_bytes() for p in self.root.rglob("*.md")})

    def test_quiz_flow(self):
        status, out = self.call("POST", "/api/quiz/lat-1/answer", {"answer": 2})
        self.assertEqual((status, out["result"]), (200, "correct"))
        status, out = self.call("POST", "/api/quiz/lat-4/answer", {"answer": "a round trip is 150 ms"})
        self.assertNotIn("progress", out)
        covered = [p["covered"] for p in out["points"]]
        status, out = self.call("POST", "/api/quiz/lat-4/mark", {"covered": covered, "answer": "..."})
        self.assertEqual((status, out["result"]), (200, "missed"))
        self.assertEqual(self.call("POST", "/api/quiz/lat-4/mark", {"covered": [True]})[0], 400)

    def test_other_websites_are_refused(self):
        path = "/api/progress/cases/latency-numbers"
        self.assertEqual(self.call("POST", path, {"notes": "x"}, Origin="https://evil.example")[0], 403)
        self.assertEqual(self.call("GET", "/api/progress", Host="evil.example")[0], 403)
        self.assertEqual(self.call("POST", path, {"notes": "x"}, Content_Type="text/plain")[0], 400)
        self.assertEqual(self.call("GET", "/api/progress")[1]["cases"], {})
        self.assertEqual(self.call("POST", path, {"notes": "x"}, Origin=f"http://localhost:{self.port}")[0], 200)

    def test_damaged_progress_is_reported(self):
        path = self.root / "progress" / "progress.json"
        path.parent.mkdir()
        path.write_text("{oops")
        self.assertEqual(self.call("GET", "/api/progress")[0], 409)
        self.assertEqual(self.call("POST", "/api/progress/cases/latency-numbers", {"notes": "x"})[0], 409)
        self.assertEqual(path.read_text(), "{oops")

    def test_notes_written_into_an_old_page_are_shown(self):
        page = self.root / "cases/latency-numbers/README.md"
        text = page.read_text(encoding="utf-8").replace("**My notes:**\n", "**My notes:**\nRemember the 150 ms.\n")
        page.write_text(text.replace("order: 14", "order: 14\nstatus: lab-done"), encoding="utf-8")
        case = next(c for c in self.call("GET", "/api/library")[1]["cases"] if c["slug"] == "latency-numbers")
        self.assertEqual((case["pageNotes"], case["pageStatus"]), ("Remember the 150 ms.", "lab-completed"))
        self.assertNotIn("Remember", json.dumps(case["sections"]))


if __name__ == "__main__":
    unittest.main()
