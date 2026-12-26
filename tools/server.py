"""The local web server behind `make serve`. Standard library only, listens on this machine only."""
import json
import mimetypes
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

import quiz
from library import ROOT, STATUSES, Library
from progress import Progress, ProgressError

APP = ROOT / "app"
MAX_BODY = 1 << 20
TYPES = {".js": "text/javascript", ".css": "text/css", ".html": "text/html",
         ".woff2": "font/woff2", ".svg": "image/svg+xml"}
CSP = ("default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
       "object-src 'none'; base-uri 'none'; frame-ancestors 'none'")


class BadRequest(Exception):
    pass


class Handler(BaseHTTPRequestHandler):
    server_version = "casebook"
    protocol_version = "HTTP/1.1"
    root = ROOT
    progress = None

    def log_message(self, fmt, *args):
        pass

    # Responses

    def send(self, status, body, ctype):
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", CSP)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def send_json(self, value, status=200):
        self.send(status, json.dumps(value, ensure_ascii=False).encode(), "application/json; charset=utf-8")

    def fail(self, status, message):
        self.close_connection = True
        self.send_json({"error": message}, status)

    def send_file(self, path):
        if not path.is_file():
            return self.fail(404, "not found")
        ctype = TYPES.get(path.suffix) or mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        if ctype.startswith("text/"):
            ctype += "; charset=utf-8"
        self.send(200, path.read_bytes(), ctype)

    # Requests

    def local(self):
        """Refuse other host names (DNS rebinding) and requests made by other websites."""
        host = (self.headers.get("Host") or "").rsplit(":", 1)[0]
        if host not in ("127.0.0.1", "localhost"):
            return False
        origin = self.headers.get("Origin")
        return origin is None or urlsplit(origin).netloc == self.headers.get("Host")

    def body(self):
        if self.headers.get_content_type() != "application/json":
            raise BadRequest("send application/json")
        size = int(self.headers.get("Content-Length") or 0)
        if not 0 < size <= MAX_BODY:
            raise BadRequest("missing or oversized body")
        try:
            value = json.loads(self.rfile.read(size))
        except ValueError:
            raise BadRequest("invalid JSON")
        if not isinstance(value, dict):
            raise BadRequest("send a JSON object")
        return value

    def handle_one(self, action):
        if not self.local():
            return self.fail(403, "this server only answers to this computer")
        try:
            action(unquote(urlsplit(self.path).path))
        except (BadRequest, ValueError) as e:
            self.fail(400, str(e))
        except ProgressError as e:
            self.fail(409, str(e))

    def do_GET(self):
        self.handle_one(self.get)

    do_HEAD = do_GET

    def do_POST(self):
        self.handle_one(self.post)

    def get(self, path):
        if path == "/api/library":
            lib = Library(self.root)
            problems = lib.drop_invalid()
            return self.send_json({**lib.data(), "problems": problems})
        if path == "/api/progress":
            return self.send_json(self.progress.load())
        if path == "/anki/casebook.tsv":
            return self.send_file(self.root / "anki" / "casebook.tsv")
        if path.startswith("/api/"):
            return self.fail(404, "not found")
        if path.startswith("/app/"):
            target = (APP / path[len("/app/"):]).resolve()
            if APP.resolve() not in target.parents:
                return self.fail(404, "not found")
            return self.send_file(target)
        # Every other path is a page of the app, which does its own routing.
        self.send_file(APP / "index.html")

    def post(self, path):
        lib = Library(self.root)
        m = re.fullmatch(r"/api/progress/cases/([a-z0-9-]+)", path)
        if m:
            case = next((c for c in lib.cases if c.slug == m.group(1)), None)
            if not case:
                return self.fail(404, "no such case")
            return self.send_json(self.progress.update_case(
                case.slug, self.body(), STATUSES, case.has_lab, case.checks))
        m = re.fullmatch(r"/api/quiz/([a-z0-9-]+)/(answer|mark)", path)
        q = m and next((q for q in lib.questions if q["id"] == m.group(1)), None)
        if not q:
            return self.fail(404, "not found")
        data = self.body()
        if m.group(2) == "answer":
            out = quiz.evaluate(q, data.get("answer"))
            if q["form"] == "choice":
                out["progress"] = self.progress.record_answer(q["id"], q["case"], out["result"], data["answer"])
            return self.send_json(out)
        covered = data.get("covered")
        if q["form"] != "open" or not isinstance(covered, list) or len(covered) != len(q["points"]):
            raise BadRequest("send 'covered' with one true/false per key point")
        result = quiz.grade(sum(bool(c) for c in covered), len(covered))
        return self.send_json({"result": result, "progress": self.progress.record_answer(
            q["id"], q["case"], result, str(data.get("answer", ""))[:20000])})


def make_server(port, root=ROOT, progress_path=None):
    path = Path(progress_path) if progress_path else root / "progress" / "progress.json"
    handler = type("BoundHandler", (Handler,), {"root": root, "progress": Progress(path)})
    return ThreadingHTTPServer(("127.0.0.1", port), handler)


def serve(port, progress_path=None):
    try:
        httpd = make_server(port, progress_path=progress_path)
    except OSError as e:
        raise SystemExit(f"Port {port} is not available ({e.strerror}). Try: make serve PORT={port + 1}")
    print(f"SRE Casebook: http://localhost:{port}  (Ctrl+C to stop)", flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        httpd.server_close()
