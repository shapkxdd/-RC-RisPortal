#!/usr/bin/env python3
"""Локальный агент Ris Host для Android/Termux. Слушает только 127.0.0.1."""
import base64, json, os, re, subprocess, sys, threading, time, uuid, shutil
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = Path.home() / "ris-host"
PROJECTS = ROOT / "projects"
LOGS = ROOT / "logs"
PROJECTS.mkdir(parents=True, exist_ok=True)
LOGS.mkdir(parents=True, exist_ok=True)
PROCS = {}
LOCK = threading.Lock()
PORT = int(os.environ.get("RIS_HOST_PORT", "8765"))
ALLOWED_ORIGIN = "https://shapkxdd.github.io"

def safe_id(v):
    return re.sub(r"[^a-zA-Z0-9_-]", "", str(v))[:80]

def info(sid):
    sid = safe_id(sid)
    meta = PROJECTS / sid / "server.json"
    if not meta.exists(): return None
    try: data = json.loads(meta.read_text("utf-8"))
    except Exception: return None
    p = PROCS.get(sid)
    running = bool(p and p.poll() is None)
    data["running"] = running
    data["pid"] = p.pid if running else None
    data["file_exists"] = (PROJECTS / sid / data.get("file", "")).is_file()
    return data

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_): pass
    def headers(self, status=200):
        self.send_response(status)
        origin = self.headers_in_origin
        if origin == ALLOWED_ORIGIN or origin in ("null", "http://localhost", "http://127.0.0.1"):
            self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.end_headers()
    def reply(self, obj, status=200):
        raw = json.dumps(obj, ensure_ascii=False).encode()
        self.headers_in_origin = self.headers.get("Origin", "")
        self.headers(status); self.wfile.write(raw)
    def body(self):
        n = min(int(self.headers.get("Content-Length", "0")), 8_000_000)
        return json.loads(self.rfile.read(n) or b"{}")
    def do_OPTIONS(self):
        self.headers_in_origin = self.headers.get("Origin", "")
        self.headers(204)
    def do_GET(self):
        if self.path == "/api/health":
            return self.reply({"ok": True, "runtime": sys.executable, "root": str(ROOT)})
        if self.path == "/api/servers":
            items = []
            for d in PROJECTS.iterdir():
                if d.is_dir():
                    x = info(d.name)
                    if x: items.append(x)
            return self.reply({"servers": items})
        if self.path.startswith("/api/status/"):
            x = info(self.path.rsplit("/", 1)[-1])
            return self.reply(x or {"error": "Сервер не найден"}, 200 if x else 404)
        self.reply({"error": "Not found"}, 404)
    def do_POST(self):
        try: data = self.body()
        except Exception: return self.reply({"error": "Некорректный JSON"}, 400)
        if self.path == "/api/upload":
            sid = safe_id(data.get("id") or uuid.uuid4().hex)
            name = Path(str(data.get("filename", ""))).name
            if not name.endswith(".py") or not re.fullmatch(r"[\w .()-]+\.py", name):
                return self.reply({"error": "Выбери корректный .py файл"}, 400)
            try: content = base64.b64decode(data.get("content", ""), validate=True)
            except Exception: return self.reply({"error": "Не удалось прочитать файл"}, 400)
            if len(content) > 5_000_000: return self.reply({"error": "Файл больше 5 МБ"}, 413)
            folder = PROJECTS / sid; folder.mkdir(exist_ok=True)
            (folder / name).write_bytes(content)
            meta = {"id": sid, "name": str(data.get("name") or name)[:60], "file": name}
            (folder / "server.json").write_text(json.dumps(meta, ensure_ascii=False), "utf-8")
            return self.reply(meta)
        if self.path in ("/api/start", "/api/stop", "/api/delete"):
            sid = safe_id(data.get("id", ""))
            folder = PROJECTS / sid
            meta = info(sid)
            if not meta: return self.reply({"error": "Сервер не найден"}, 404)
            if self.path == "/api/start":
                script = folder / meta["file"]
                if not script.is_file(): return self.reply({"error": "Файл .py не найден"}, 400)
                old = PROCS.get(sid)
                if old and old.poll() is None: return self.reply({"ok": True, "running": True})
                log = open(LOGS / f"{sid}.log", "ab")
                try:
                    p = subprocess.Popen([sys.executable, "-u", str(script)], cwd=str(folder),
                                         stdout=log, stderr=subprocess.STDOUT,
                                         stdin=subprocess.DEVNULL, start_new_session=True)
                except Exception as e:
                    log.close(); return self.reply({"error": str(e)}, 500)
                PROCS[sid] = p
                return self.reply({"ok": True, "running": True, "pid": p.pid})
            if self.path == "/api/stop":
                p = PROCS.get(sid)
                if p and p.poll() is None:
                    p.terminate()
                    try: p.wait(timeout=3)
                    except subprocess.TimeoutExpired: p.kill()
                return self.reply({"ok": True, "running": False})
            if self.path == "/api/delete":
                p = PROCS.get(sid)
                if p and p.poll() is None: p.terminate()
                shutil.rmtree(folder, ignore_errors=True)
                return self.reply({"ok": True})
        self.reply({"error": "Not found"}, 404)

if __name__ == "__main__":
    print(f"Ris Host agent запущен: http://127.0.0.1:{PORT}")
    print("Не закрывай Termux, пока работают твои боты. Ctrl+C остановит агент.")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
