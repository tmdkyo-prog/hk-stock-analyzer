#!/usr/bin/env python3
"""
HSI Pulse AI — 港股智能分析與持倉監測 MCP Server（stdio JSON-RPC 2.0）
零第三方套件依賴（純 Python 標準函式庫），可直接接入 Antigravity / Claude Desktop / Cursor 等任何支援 MCP 的 AI Agent。

提供工具（Tools）：
  1. hk_get_signals     — 查詢最新港股短炒／波段掃描訊號（支援按訊號及每手入場費篩選）
  2. hk_refresh_scan    — 即時重新向 Yahoo Finance 抓取港股觀察池並更新數據與簡報
  3. hk_analyze_stock   — 即時分析指定單一港股（如 6618.HK、0700.HK）
  4. hk_get_holdings    — 查詢目前重點監測持倉及最新賣出／追加狀態
  5. hk_upsert_holding  — 新增或更新重點監測持倉（寫入 data/holdings.json）
  6. hk_remove_holding  — 移除指定持倉監測
  7. hk_send_alert      — 透過 Telegram（如已設定 config.json）或終端機發送提醒
"""

from __future__ import annotations

import datetime as dt
import json
import pathlib
import sys
import traceback
from typing import Any

# Ensure local sibling modules can be imported regardless of client cwd
BASE_DIR = pathlib.Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
SIGNALS_PATH = DATA_DIR / "latest_signals.json"
HOLDINGS_PATH = DATA_DIR / "holdings.json"

import fetch_yahoo  # noqa: E402
import monitor_holdings  # noqa: E402
import notify_telegram  # noqa: E402

PROTOCOL_VERSION = "2024-11-05"
SERVER_INFO = {
    "name": "hk-stock-analyzer",
    "version": "1.0.0",
}

TOOLS: list[dict[str, Any]] = [
    {
        "name": "hk_get_signals",
        "description": "查詢最新已掃描嘅港股買賣訊號清單（來自 data/latest_signals.json）。可按訊號類型或每手入場費上限篩選（例如 max_lot_cost=2000 搵 HK$2,000 以下買得起嘅股票）。",
        "inputSchema": {
            "type": "object",
            "properties": {
                "signal": {
                    "type": "string",
                    "enum": ["all", "strong_buy", "buy", "hold", "trim"],
                    "description": "訊號篩選，預設 all",
                },
                "max_lot_cost": {
                    "type": "number",
                    "description": "每手入場費上限（HK$），例如 2000",
                },
                "limit": {
                    "type": "integer",
                    "description": "最多回傳筆數，預設 15",
                },
            },
        },
    },
    {
        "name": "hk_refresh_scan",
        "description": "即時從 Yahoo Finance 重新抓取港股觀察池、計算技術指標與買賣訊號，並更新 data/latest_signals.json、latest_signals.js 及 daily_brief.txt。",
        "inputSchema": {
            "type": "object",
            "properties": {
                "mode": {
                    "type": "string",
                    "enum": ["smallcap", "bluechip"],
                    "description": "掃描模式：smallcap（67隻細價/高彈性短炒）或 bluechip（藍籌波段），預設 smallcap",
                },
            },
        },
    },
    {
        "name": "hk_analyze_stock",
        "description": "即時從 Yahoo Finance 分析單一港股（例如 6618.HK、0700.HK），回傳現價、MA5/MA10/MA20、RSI(6)、ATR(7)、建議買入區間、止賺目標與止蝕線。",
        "inputSchema": {
            "type": "object",
            "required": ["code"],
            "properties": {
                "code": {"type": "string", "description": "港股代號，例如 6618.HK 或 0700.HK"},
                "name": {"type": "string", "description": "股票中文名稱（選填）"},
                "lot_size": {"type": "integer", "description": "每手股數（選填，預設 100）"},
            },
        },
    },
    {
        "name": "hk_get_holdings",
        "description": "讀取 data/holdings.json 內所有已買入重點監測持倉，並即時向 Yahoo Finance 檢查是否觸及止賺、止蝕或適合追加。",
        "inputSchema": {
            "type": "object",
            "properties": {
                "live_check": {
                    "type": "boolean",
                    "description": "是否即時抓最新價格檢查狀態，預設 true",
                },
            },
        },
    },
    {
        "name": "hk_upsert_holding",
        "description": "新增或更新一隻重點監測持倉到 data/holdings.json（會同步給 monitor_holdings.py 持續監測）。",
        "inputSchema": {
            "type": "object",
            "required": ["code", "shares", "avgCost"],
            "properties": {
                "code": {"type": "string", "description": "港股代號，例如 6618.HK"},
                "name": {"type": "string", "description": "股票名稱"},
                "lotSize": {"type": "integer", "description": "每手股數"},
                "shares": {"type": "integer", "description": "持有總股數"},
                "avgCost": {"type": "number", "description": "平均買入成本價（HK$）"},
                "target": {"type": "number", "description": "止賺目標價（HK$）"},
                "stop": {"type": "number", "description": "止蝕價（HK$）"},
            },
        },
    },
    {
        "name": "hk_remove_holding",
        "description": "從 data/holdings.json 移除指定港股持倉監測。",
        "inputSchema": {
            "type": "object",
            "required": ["code"],
            "properties": {
                "code": {"type": "string", "description": "要移除的港股代號，例如 6618.HK"},
            },
        },
    },
    {
        "name": "hk_send_alert",
        "description": "發送即時通知（若已設定 config.json 會推送到 Telegram 手機；否則彈 Windows 桌面通知並回傳狀態）。",
        "inputSchema": {
            "type": "object",
            "required": ["message"],
            "properties": {
                "title": {"type": "string", "description": "通知標題"},
                "message": {"type": "string", "description": "通知內文"},
            },
        },
    },
]


def _save_holdings(holdings: list[dict[str, Any]]) -> None:
    now_hk = dt.datetime.now(tz=dt.timezone(dt.timedelta(hours=8)))
    payload = {
        "updatedAt": now_hk.strftime("%Y-%m-%d %H:%M HKT"),
        "holdings": holdings,
    }
    HOLDINGS_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def _tool_get_signals(args: dict[str, Any]) -> dict[str, Any]:
    if not SIGNALS_PATH.exists():
        return {"error": "找不到 latest_signals.json，請先呼叫 hk_refresh_scan。"}
    data = json.loads(SIGNALS_PATH.read_text(encoding="utf-8"))
    stocks = data.get("stocks", [])
    sig = args.get("signal", "all")
    max_lot_cost = args.get("max_lot_cost")
    limit = int(args.get("limit") or 15)

    filtered = []
    for s in stocks:
        lot_cost = round(float(s["price"]) * int(s["lotSize"]), 2)
        if sig != "all" and s.get("signal") != sig:
            continue
        if max_lot_cost is not None and lot_cost > float(max_lot_cost):
            continue
        filtered.append(
            {
                "code": s["code"],
                "name": s["name"],
                "sector": s["sector"],
                "price": s["price"],
                "changePct": s["changePct"],
                "lotSize": s["lotSize"],
                "lotCost": lot_cost,
                "score": s["score"],
                "signal": s["signal"],
                "signalLabel": s["signalLabel"],
                "entryRange": f"{s['entryLow']}-{s['entryHigh']}",
                "target": s["target"],
                "stopLoss": s["stopLoss"],
                "avgTurnoverM": s.get("avgTurnoverM"),
                "lowLiquidity": s.get("lowLiquidity", False),
            }
        )

    return {
        "mode": data.get("mode"),
        "updatedAt": data.get("updatedAt"),
        "hsi": data.get("hsi"),
        "matchedCount": len(filtered),
        "stocks": filtered[:limit],
    }


def _tool_refresh_scan(args: dict[str, Any]) -> dict[str, Any]:
    mode = args.get("mode", "smallcap")
    old_argv = sys.argv
    try:
        sys.argv = ["fetch_yahoo.py", "--mode", mode]
        # Redirect stdout to stderr so we NEVER corrupt MCP stdio JSON-RPC stream!
        old_stdout = sys.stdout
        sys.stdout = sys.stderr
        try:
            rc = fetch_yahoo.main()
        finally:
            sys.stdout = old_stdout
    finally:
        sys.argv = old_argv

    if rc != 0:
        return {"ok": False, "exitCode": rc, "error": "掃描失敗，請檢查網絡連線。"}
    return _tool_get_signals({"signal": "all", "limit": 12})


def _tool_analyze_stock(args: dict[str, Any]) -> dict[str, Any]:
    code = str(args["code"]).strip().upper()
    if code.isdigit():
        code = code.zfill(4) + ".HK"
    name = str(args.get("name") or code)
    lot_size = int(args.get("lot_size") or 100)
    is_etf = code in ("2800.HK", "3033.HK", "2828.HK")
    raw = fetch_yahoo.fetch_yahoo_chart(code, range_str="6mo", interval="1d")
    meta = {"code": code, "name": name, "sector": "自訂查詢", "lotSize": lot_size, "isEtf": is_etf}
    item = fetch_yahoo.analyze_smallcap(meta, raw)
    # Remove bulky candle array to save agent context tokens
    item.pop("candles", None)
    return item


def _tool_get_holdings(args: dict[str, Any]) -> dict[str, Any]:
    holdings = monitor_holdings.load_holdings()
    live = bool(args.get("live_check", True))
    if not live:
        return {"count": len(holdings), "holdings": holdings}

    results = []
    for h in holdings:
        try:
            alert_key, alert_msg, snap = monitor_holdings.check_holding(h)
            results.append(
                {
                    **h,
                    "live": snap,
                    "alertType": alert_key or "HOLD",
                    "alertMessage": alert_msg or "持有觀察，暫無觸發賣出或追加條件。",
                }
            )
        except Exception as exc:
            results.append({**h, "error": str(exc)})
    return {"count": len(results), "holdings": results}


def _tool_upsert_holding(args: dict[str, Any]) -> dict[str, Any]:
    code = str(args["code"]).strip().upper()
    if code.isdigit():
        code = code.zfill(4) + ".HK"
    holdings = monitor_holdings.load_holdings()
    avg_cost = float(args["avgCost"])
    entry = {
        "code": code,
        "name": str(args.get("name") or code),
        "lotSize": int(args.get("lotSize") or 100),
        "shares": int(args["shares"]),
        "avgCost": round(avg_cost, 4),
        "target": round(float(args.get("target") or avg_cost * 1.08), 3),
        "stop": round(float(args.get("stop") or avg_cost * 0.94), 3),
    }

    idx = next((i for i, h in enumerate(holdings) if h.get("code") == code), -1)
    if idx >= 0:
        holdings[idx] = entry
        action = "updated"
    else:
        holdings.append(entry)
        action = "added"

    _save_holdings(holdings)
    return {"ok": True, "action": action, "holding": entry, "totalHoldings": len(holdings)}


def _tool_remove_holding(args: dict[str, Any]) -> dict[str, Any]:
    code = str(args["code"]).strip().upper()
    holdings = monitor_holdings.load_holdings()
    new_list = [h for h in holdings if h.get("code") != code]
    removed = len(holdings) - len(new_list)
    _save_holdings(new_list)
    return {"ok": True, "removed": removed, "totalHoldings": len(new_list)}


def _tool_send_alert(args: dict[str, Any]) -> dict[str, Any]:
    title = str(args.get("title") or "HSI Pulse AI 提醒")
    message = str(args["message"])
    token, chat_id = notify_telegram.load_credentials()
    sent_tg = False
    tg_error = None
    if token and chat_id:
        try:
            notify_telegram.send_telegram_message(token, chat_id, f"{title}\n\n{message}")
            sent_tg = True
        except Exception as exc:
            tg_error = str(exc)
    monitor_holdings.send_windows_toast(title, message)
    return {"ok": True, "telegramSent": sent_tg, "telegramError": tg_error, "windowsToastTriggered": True}


HANDLERS = {
    "hk_get_signals": _tool_get_signals,
    "hk_refresh_scan": _tool_refresh_scan,
    "hk_analyze_stock": _tool_analyze_stock,
    "hk_get_holdings": _tool_get_holdings,
    "hk_upsert_holding": _tool_upsert_holding,
    "hk_remove_holding": _tool_remove_holding,
    "hk_send_alert": _tool_send_alert,
}


def send_response(obj: dict[str, Any]) -> None:
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def handle_message(msg: dict[str, Any]) -> None:
    method = msg.get("method")
    msg_id = msg.get("id")
    params = msg.get("params") or {}

    # Notifications have no id and expect no reply
    if msg_id is None:
        return

    try:
        if method == "initialize":
            send_response(
                {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "result": {
                        "protocolVersion": PROTOCOL_VERSION,
                        "capabilities": {"tools": {}},
                        "serverInfo": SERVER_INFO,
                    },
                }
            )
        elif method == "ping":
            send_response({"jsonrpc": "2.0", "id": msg_id, "result": {}})
        elif method == "tools/list":
            send_response({"jsonrpc": "2.0", "id": msg_id, "result": {"tools": TOOLS}})
        elif method == "tools/call":
            tool_name = params.get("name")
            tool_args = params.get("arguments") or {}
            handler = HANDLERS.get(tool_name)
            if not handler:
                send_response(
                    {
                        "jsonrpc": "2.0",
                        "id": msg_id,
                        "error": {"code": -32601, "message": f"Unknown tool: {tool_name}"},
                    }
                )
                return
            result = handler(tool_args)
            send_response(
                {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "result": {
                        "content": [
                            {
                                "type": "text",
                                "text": json.dumps(result, ensure_ascii=False, indent=2),
                            }
                        ],
                        "isError": False,
                    },
                }
            )
        else:
            send_response(
                {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "error": {"code": -32601, "message": f"Method not found: {method}"},
                }
            )
    except Exception as exc:
        traceback.print_exc(file=sys.stderr)
        if method == "tools/call":
            send_response(
                {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "result": {
                        "content": [{"type": "text", "text": f"工具執行出錯：{exc}"}],
                        "isError": True,
                    },
                }
            )
        else:
            send_response(
                {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "error": {"code": -32603, "message": str(exc)},
                }
            )


def main() -> int:
    # Force UTF-8 stdio on Windows
    try:
        sys.stdin.reconfigure(encoding="utf-8")
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except json.JSONDecodeError as exc:
            send_response(
                {
                    "jsonrpc": "2.0",
                    "id": None,
                    "error": {"code": -32700, "message": f"Parse error: {exc}"},
                }
            )
            continue
        handle_message(msg)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
