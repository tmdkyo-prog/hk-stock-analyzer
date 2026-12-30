#!/usr/bin/env python3
"""
HSI Pulse AI — 本機自動同步伺服器（零第三方套件依賴）
啟動後瀏覽 http://localhost:8787 即可使用完整網頁版：
  - 喺模擬戶口買入／賣出後，自動同步寫入 data/holdings.json（唔再需要手動匯出／複製檔案！）
  - 提供 /api/refresh 一鍵即時更新 Yahoo Finance 港股掃描數據

用法：
  python server.py
"""

from __future__ import annotations

import datetime as dt
import http.server
import json
import pathlib
import sys

BASE_DIR = pathlib.Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
HOLDINGS_PATH = DATA_DIR / "holdings.json"
PORT = 8787

if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

import fetch_yahoo  # noqa: E402


class AppHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def _send_json(self, obj: dict, status: int = 200) -> None:
        raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.path.startswith("/api/holdings"):
            if HOLDINGS_PATH.exists():
                self._send_json(json.loads(HOLDINGS_PATH.read_text(encoding="utf-8")))
            else:
                self._send_json({"holdings": []})
            return
        if self.path.startswith("/api/health"):
            self._send_json({"ok": True, "server": "HSI Pulse AI Local Sync"})
            return
        super().do_GET()

    def do_POST(self):
        if self.path.startswith("/api/holdings"):
            try:
                length = int(self.headers.get("Content-Length", "0"))
                body = json.loads(self.rfile.read(length).decode("utf-8"))
                now_hk = dt.datetime.now(tz=dt.timezone(dt.timedelta(hours=8)))
                payload = {
                    "updatedAt": now_hk.strftime("%Y-%m-%d %H:%M HKT"),
                    "holdings": body.get("holdings", []),
                }
                HOLDINGS_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
                self._send_json({"ok": True, "saved": len(payload["holdings"]), "updatedAt": payload["updatedAt"]})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, status=400)
            return

        if self.path.startswith("/api/refresh"):
            try:
                old_argv = sys.argv
                sys.argv = ["fetch_yahoo.py", "--mode", "smallcap"]
                try:
                    rc = fetch_yahoo.main()
                finally:
                    sys.argv = old_argv
                self._send_json({"ok": rc == 0})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, status=500)
            return

        self._send_json({"error": "Not found"}, status=404)

    def log_message(self, fmt: str, *args) -> None:
        # Keep console output tidy
        if "/api/" in (args[0] if args else ""):
            super().log_message(fmt, *args)


def main() -> int:
    server = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), AppHandler)
    print(f"[HSI Pulse AI] 本機自動同步伺服器已啟動：http://localhost:{PORT}")
    print("喺網頁買入／賣出會自動即時寫入 data/holdings.json！")
    print("按 Ctrl+C 停止伺服器。")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[已停止]")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
