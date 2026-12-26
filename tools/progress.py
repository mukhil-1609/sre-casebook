"""Your learning progress, stored in progress/progress.json.

The file is yours. The app changes one field at a time, writes atomically, and refuses to
write at all if it cannot read what is already there.
"""
import datetime
import json
import os
import threading

VERSION = 1
TEXT_FIELDS = ["notes", "takeaways", "questions", "applications", "labNotes"]
MAX_TEXT = 100000


class ProgressError(Exception):
    """The progress file exists but cannot be used. Nothing was changed."""


def today():
    return datetime.date.today().isoformat()


class Progress:
    def __init__(self, path):
        self.path = path
        self.lock = threading.Lock()

    def load(self):
        if not self.path.exists():
            return {"version": VERSION, "cases": {}, "quiz": {}}
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, ValueError) as e:
            raise ProgressError(f"{self.path.name} cannot be read ({e}). It was left untouched. "
                                "Fix it, or restore it from git or from progress.backup.json.")
        if not isinstance(data, dict) or data.get("version") != VERSION:
            raise ProgressError(f"{self.path.name} is not a version {VERSION} progress file. "
                                "It was left untouched.")
        data.setdefault("cases", {})
        data.setdefault("quiz", {})
        return data

    def _save(self, data):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.path.with_name("progress.tmp")
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, ensure_ascii=False, sort_keys=True)
            f.write("\n")
            f.flush()
            os.fsync(f.fileno())
        if self.path.exists():
            backup = self.path.with_name("progress.backup.json")
            backup.write_bytes(self.path.read_bytes())
        os.replace(tmp, self.path)

    def update_case(self, slug, change, statuses, has_lab, checks):
        """Apply {field: value} to one case and return the whole progress document."""
        with self.lock:
            data = self.load()
            entry = data["cases"].setdefault(slug, {})
            for field, value in change.items():
                if field == "status":
                    if value not in statuses or (value.startswith("lab-") and not has_lab):
                        raise ValueError(f"invalid status '{value}'")
                    entry["status"] = value
                    if value == "lab-completed":
                        entry.setdefault("labCompletedOn", today())
                    elif value != "mastered":
                        entry.pop("labCompletedOn", None)
                elif field in TEXT_FIELDS:
                    if not isinstance(value, str) or len(value) > MAX_TEXT:
                        raise ValueError(f"'{field}' must be text of at most {MAX_TEXT} characters")
                    entry[field] = value
                elif field == "checks":
                    if not isinstance(value, dict) or not set(value) <= set(checks):
                        raise ValueError("unknown checklist item")
                    done = set(entry.get("checks", [])) - {k for k, v in value.items() if not v}
                    entry["checks"] = sorted(done | {k for k, v in value.items() if v})
                elif field == "lastStudied":
                    entry["lastStudied"] = datetime.date.fromisoformat(value).isoformat()
                else:
                    raise ValueError(f"unknown field '{field}'")
            if "lastStudied" not in change:
                entry["lastStudied"] = today()
            self._save(data)
            return data

    def record_answer(self, qid, slug, result, answer):
        with self.lock:
            data = self.load()
            old = data["quiz"].get(qid, {})
            data["quiz"][qid] = {"result": result, "answer": answer, "on": today(),
                                 "attempts": old.get("attempts", 0) + 1}
            if slug:
                data["cases"].setdefault(slug, {})["lastStudied"] = today()
            self._save(data)
            return data
