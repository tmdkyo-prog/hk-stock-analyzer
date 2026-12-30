#!/usr/bin/env python3
"""
HSI Pulse AI — 一體化本機桌面 App 後端（零第三方套件依賴）
啟動一個程式就同時做到晒 3 件事：
  1. 網頁伺服器 + 自動同步 data/holdings.json (http://localhost:8787)
  2. 背景執行緒：港股開市時段每 60 秒重點監測持倉（止賺／止蝕／移動止蝕／突破追加 + 桌面彈窗／Telegram）
  3. 啟動時自動檢查：若掃描數據超過 6 小時未更新，背景自動重掃 67 隻港股；亦支援網頁內按「更新數據」(/api/refresh)

用法：
  雙擊 HSI_Pulse_App.bat 即可一鍵啟動！
"""

from __future__ import annotations

import datetime as dt
import http.server
import json
import pathlib
import shutil
import subprocess
import sys
import threading
import time
import webbrowser

BASE_DIR = pathlib.Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
HOLDINGS_PATH = DATA_DIR / "holdings.json"
SIGNALS_PATH = DATA_DIR / "latest_signals.json"
PORT = 8787

if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

import fetch_yahoo  # noqa: E402
import monitor_holdings  # noqa: E402

_scan_lock = threading.Lock()
_monitor_status = {"running": True, "lastCheck": "等待開市時段…", "holdingsCount": 0}


def run_scan_job() -> bool:
    if not _scan_lock.acquire(blocking=False):
        return False
    try:
        old_argv = sys.argv
        sys.argv = ["fetch_yahoo.py", "--mode", "smallcap"]
        try:
            rc = fetch_yahoo.main()
            return rc == 0
        finally:
            sys.argv = old_argv
    except Exception as exc:
        print(f"[自動掃描錯誤] {exc}")
        return False
    finally:
        _scan_lock.release()


def maybe_auto_refresh_on_start() -> None:
    """若 latest_signals.json 不存在或超過 6 小時，啟動時背景自動更新一次。"""
    need_refresh = not SIGNALS_PATH.exists()
    if not need_refresh:
        age_sec = time.time() - SIGNALS_PATH.stat().st_mtime
        need_refresh = age_sec > 6 * 3600
    if need_refresh:
        print("[自動更新] 偵測到港股數據已超過 6 小時未更新，正於背景自動重掃…")
        run_scan_job()


def background_monitor_loop(stop_event: threading.Event, interval: int = 60) -> None:
    """整合原本 start_monitor.bat 的背景持倉持續監測。"""
    while not stop_event.is_set():
        now_hk = dt.datetime.now(tz=dt.timezone(dt.timedelta(hours=8)))
        holdings = monitor_holdings.load_holdings()
        _monitor_status["holdingsCount"] = len(holdings)
        if monitor_holdings.is_hk_trading_hours(now_hk) and holdings:
            try:
                monitor_holdings.run_check(once=False, use_toast=True)
                _monitor_status["lastCheck"] = now_hk.strftime("%H:%M:%S HKT")
            except Exception as exc:
                _monitor_status["lastCheck"] = f"錯誤: {exc}"
        else:
            _monitor_status["lastCheck"] = f"待命（非開市時段）· {now_hk:%H:%M}"
        stop_event.wait(max(15, interval))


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
        if self.path == "/favicon.ico":
            self.send_response(204)
            self.end_headers()
            return
        if self.path.startswith("/api/holdings"):
            if HOLDINGS_PATH.exists():
                self._send_json(json.loads(HOLDINGS_PATH.read_text(encoding="utf-8")))
            else:
                self._send_json({"holdings": []})
            return
        if self.path.startswith("/api/health"):
            self._send_json(
                {
                    "ok": True,
                    "server": "HSI Pulse AI All-in-One App",
                    "monitor": _monitor_status,
                    "scanning": _scan_lock.locked(),
                }
            )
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
                _monitor_status["holdingsCount"] = len(payload["holdings"])
                self._send_json({"ok": True, "saved": len(payload["holdings"]), "updatedAt": payload["updatedAt"]})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, status=400)
            return

        if self.path.startswith("/api/refresh"):
            ok = run_scan_job()
            self._send_json({"ok": ok, "busy": not ok and _scan_lock.locked()})
            return

        self._send_json({"error": "Not found"}, status=404)

    def log_message(self, fmt: str, *args) -> None:
        if args and "/api/" in str(args[0]):
            try:
                super().log_message(fmt, *args)
            except Exception:
                pass


def open_app_window(url: str) -> None:
    """以獨立桌面視窗開啟（優先 Edge/Chrome --app 模式，否則用預設瀏覽器）。"""
    time.sleep(0.8)
    for exe in ("msedge", "msedge.exe", "chrome", "chrome.exe"):
        path = shutil.which(exe)
        if path:
            try:
                subprocess.Popen([path, f"--app={url}"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                return
            except Exception:
                pass
    # 常見 Edge 安裝路徑備援
    for edge_path in (
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    ):
        if pathlib.Path(edge_path).exists():
            try:
                subprocess.Popen([edge_path, f"--app={url}"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                return
            except Exception:
                pass
    webbrowser.open(url)


def main() -> int:
    # Under pythonw.exe (no console), sys.stdout/stderr are None — redirect safely to log file
    if sys.stdout is None or sys.stderr is None:
        log_file = open(DATA_DIR / "app_runtime.log", "a", encoding="utf-8")
        if sys.stdout is None:
            sys.stdout = log_file
        if sys.stderr is None:
            sys.stderr = log_file

    open_app = "--open-app" in sys.argv
    stop_event = threading.Event()
    url = f"http://localhost:{PORT}"
    try:
        server = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), AppHandler)
    except OSError as exc:
        print(f"[提示] Port {PORT} 可能已經在運行中：{exc}")
        if open_app:
            open_app_window(url)
        return 0

    # 同時啟動背景自動更新檢查 + 背景持倉監測執行緒
    threading.Thread(target=maybe_auto_refresh_on_start, daemon=True).start()
    threading.Thread(target=background_monitor_loop, args=(stop_event, 60), daemon=True).start()
    if open_app:
        threading.Thread(target=open_app_window, args=(url,), daemon=True).start()

    print("=" * 56)
    print(f"  HSI Pulse AI 一體化港股桌面 App 已啟動！")
    print(f"  網址：http://localhost:{PORT}")
    print("  ✓ 網頁買賣自動同步至 data/holdings.json")
    print("  ✓ 開市時段每 60 秒背景監測持倉（自動彈通知/Telegram）")
    print("  ✓ 數據超過 6 小時自動更新 / 網頁內可一鍵重掃")
    print("  （關閉此視窗即可停止所有背景服務）")
    print("=" * 56)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[已停止] 所有服務已安全關閉。")
    finally:
        stop_event.set()
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
