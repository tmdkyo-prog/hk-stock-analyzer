#!/usr/bin/env python3
"""
HSI Pulse AI — 每日簡報 Telegram 推送腳本（零第三方套件依賴）
使用方式：
  1. 複製 config.example.json 為 config.json
  2. 填入由 @BotFather 取得嘅 telegram_bot_token 同你嘅 telegram_chat_id
  3. 執行：python notify_telegram.py
（或設定環境變數 TG_BOT_TOKEN / TG_CHAT_ID）
"""

from __future__ import annotations

import json
import os
import pathlib
import sys
import urllib.parse
import urllib.request

BASE_DIR = pathlib.Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
BRIEF_PATH = DATA_DIR / "daily_brief.txt"
CONFIG_PATH = BASE_DIR / "config.json"


def load_credentials() -> tuple[str, str]:
    token = os.environ.get("TG_BOT_TOKEN", "").strip()
    chat_id = os.environ.get("TG_CHAT_ID", "").strip()

    if (not token or not chat_id) and CONFIG_PATH.exists():
        cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        token = token or str(cfg.get("telegram_bot_token", "")).strip()
        chat_id = chat_id or str(cfg.get("telegram_chat_id", "")).strip()

    if not token or not chat_id or "YOUR_" in token or "YOUR_" in chat_id:
        return "", ""
    return token, chat_id


def send_telegram_message(token: str, chat_id: str, text: str) -> None:
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    data = urllib.parse.urlencode(
        {
            "chat_id": chat_id,
            "text": text,
            "disable_web_page_preview": "true",
        }
    ).encode("utf-8")
    req = urllib.request.Request(url, data=data, method="POST")
    with urllib.request.urlopen(req, timeout=15) as resp:
        res = json.loads(resp.read().decode("utf-8"))
        if not res.get("ok"):
            raise RuntimeError(f"Telegram API error: {res}")


def main() -> int:
    if not BRIEF_PATH.exists():
        print(f"[提示] 找不到每日簡報 {BRIEF_PATH}，請先執行 fetch_yahoo.py。", file=sys.stderr)
        return 1

    text = BRIEF_PATH.read_text(encoding="utf-8").strip()
    print("=== 每日訊號簡報內容 ===")
    print(text)
    print("========================")

    token, chat_id = load_credentials()
    if not token or not chat_id:
        print(
            "\n[未設定 Telegram] 如需自動推送到手機，請：\n"
            "  1. 複製 config.example.json 改名為 config.json\n"
            "  2. 填入 telegram_bot_token 與 telegram_chat_id\n"
            "  3. 重新執行 run_daily.bat"
        )
        return 0

    try:
        send_telegram_message(token, chat_id, text)
        print("\n[成功] 已推送每日簡報到 Telegram！")
        return 0
    except Exception as exc:
        print(f"\n[錯誤] Telegram 推送失敗：{exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
