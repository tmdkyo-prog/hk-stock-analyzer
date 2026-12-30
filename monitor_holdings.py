#!/usr/bin/env python3
"""
HSI Pulse AI — 持倉重點持續監測與即時提醒引擎（零第三方套件依賴）
監測 data/holdings.json 入面你已經買入嘅港股，一適合「賣出（止賺／止蝕）」或「追加」即刻通知：
  1. 終端機即時紀錄 + 提示音
  2. Windows 桌面通知（唔使裝 Telegram 都可以即時彈通知）
  3. Telegram Bot 手機推送（如已填寫 config.json）

用法：
  python monitor_holdings.py                 # 預設每 60 秒檢查一次（持續監測）
  python monitor_holdings.py --once          # 只檢查一次並顯示結果（測試用）
  python monitor_holdings.py --interval 30   # 每 30 秒檢查一次
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import pathlib
import subprocess
import sys
import time
import urllib.parse
import urllib.request

from fetch_yahoo import calc_rsi, fetch_yahoo_chart, parse_bars, sma
from notify_telegram import load_credentials, send_telegram_message

BASE_DIR = pathlib.Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
HOLDINGS_PATH = DATA_DIR / "holdings.json"
ALERT_STATE_PATH = DATA_DIR / "monitor_alert_state.json"

# 同一個提醒類型冷卻期（分鐘），避免每分鐘轟炸
COOLDOWN_MINUTES = 30


def load_holdings() -> list[dict]:
    if not HOLDINGS_PATH.exists():
        return []
    raw = json.loads(HOLDINGS_PATH.read_text(encoding="utf-8"))
    if isinstance(raw, dict):
        return raw.get("holdings", [])
    return raw if isinstance(raw, list) else []


def load_alert_state() -> dict:
    if not ALERT_STATE_PATH.exists():
        return {}
    try:
        return json.loads(ALERT_STATE_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {}


def save_alert_state(state: dict) -> None:
    ALERT_STATE_PATH.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")


def send_windows_toast(title: str, message: str) -> None:
    """使用 Windows 內建 PowerShell Balloon/Toast 通知（無須第三方套件）"""
    if sys.platform != "win32":
        return
    safe_title = title.replace("'", "''")
    safe_msg = message.replace("'", "''").replace("\n", " ")
    ps_script = (
        "Add-Type -AssemblyName System.Windows.Forms; "
        "$n = New-Object System.Windows.Forms.NotifyIcon; "
        "$n.Icon = [System.Drawing.SystemIcons]::Information; "
        "$n.Visible = $true; "
        f"$n.ShowBalloonTip(7000, '{safe_title}', '{safe_msg}', [System.Windows.Forms.ToolTipIcon]::Info); "
        "Start-Sleep -Milliseconds 300; "
        "$n.Dispose()"
    )
    try:
        subprocess.Popen(
            ["powershell", "-NoProfile", "-WindowStyle", "Hidden", "-Command", ps_script],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    except Exception:
        pass


def notify(title: str, body: str, use_toast: bool = True) -> None:
    print(f"\n{'=' * 52}")
    print(f"🔔 {title}")
    print(body)
    print(f"{'=' * 52}\n")

    if use_toast:
        send_windows_toast(title, body)

    token, chat_id = load_credentials()
    if token and chat_id:
        try:
            send_telegram_message(token, chat_id, f"{title}\n\n{body}")
            print("  → 已同時推送至 Telegram！")
        except Exception as exc:
            print(f"  ! Telegram 推送失敗：{exc}")


def check_holding(h: dict) -> tuple[str, str, dict]:
    """
    回傳 (alert_key, message, snapshot)
    alert_key 為 "" 表示暫時無需通知
    """
    code = h["code"]
    name = h.get("name", code)
    shares = int(h.get("shares", 0))
    avg_cost = float(h.get("avgCost", 0))
    target = float(h.get("target", avg_cost * 1.08))
    stop = float(h.get("stop", avg_cost * 0.94))

    raw = fetch_yahoo_chart(code, range_str="3mo", interval="1d")
    meta = raw.get("meta", {})
    bars = parse_bars(raw)
    if len(bars) < 12:
        return "", "", {"code": code, "name": name, "error": "數據不足"}

    closes = [b["close"] for b in bars]
    volumes = [b["volume"] for b in bars]
    cur_price = float(meta.get("regularMarketPrice") or closes[-1])
    ma5 = sma(closes, 5) or cur_price
    ma10 = sma(closes, 10) or cur_price
    rsi6 = calc_rsi(closes, 6)
    avg_vol10 = (sum(volumes[-10:]) / min(10, len(volumes))) or 1
    vol_ratio = (volumes[-1] / avg_vol10) if avg_vol10 else 1.0

    # 估計扣雙邊費用後淨盈虧 %
    is_etf = code in ("2800.HK", "3033.HK", "2828.HK")
    exit_fee = (0.0 if is_etf else cur_price * shares * 0.001) + cur_price * shares * 0.000385
    cost_total = avg_cost * shares
    net_pnl = (cur_price * shares - exit_fee) - cost_total if shares > 0 else 0.0
    net_pnl_pct = (net_pnl / cost_total) * 100 if cost_total > 0 else 0.0

    # 計算移動止蝕（Trailing Stop 自動鎖利）：升破 +3% 即建議推高至保本線，再跟隨近期高點回撤 3.5%
    recent_peak = max(cur_price, max(b["high"] for b in bars[-5:]))
    gain_from_cost_pct = ((cur_price - avg_cost) / avg_cost) * 100 if avg_cost > 0 else 0.0
    effective_stop = stop
    trailing_note = ""
    if gain_from_cost_pct >= 3.0 or (recent_peak - avg_cost) / avg_cost >= 0.05:
        breakeven_stop = avg_cost * (1.001 if is_etf else 1.004)
        trail_stop = recent_peak * 0.965
        suggested_stop = round(max(stop, breakeven_stop, trail_stop), 2)
        if suggested_stop > stop:
            effective_stop = suggested_stop
            trailing_note = f"｜移動止蝕建議：{effective_stop:.2f}（鎖利保護）"

    snap = {
        "code": code,
        "name": name,
        "price": round(cur_price, 3),
        "avgCost": round(avg_cost, 3),
        "target": target,
        "stop": stop,
        "effectiveStop": effective_stop,
        "pnl": round(net_pnl, 2),
        "pnlPct": round(net_pnl_pct, 2),
        "ma5": round(ma5, 2),
        "ma10": round(ma10, 2),
        "rsi6": round(rsi6, 1),
        "volRatio": round(vol_ratio, 2),
    }

    base_info = (
        f"{code} {name}｜現價 HK${cur_price:.2f}（成本 {avg_cost:.2f}，淨盈虧 {net_pnl:+.1f} / {net_pnl_pct:+.2f}%）\n"
        f"止賺 {target:.2f} / 止蝕 {stop:.2f}{trailing_note} ｜ MA5 {ma5:.2f} / MA10 {ma10:.2f} ｜ RSI(6) {rsi6:.1f} ｜ 量比 {vol_ratio:.2f}x"
    )

    # 1. 觸及止蝕（最高優先）
    if cur_price <= stop:
        return "STOP_LOSS", f"🛑 【觸及止蝕 · 建議立即檢查賣出】\n{base_info}", snap
    # 1b. 觸及移動止蝕（保本／鎖利）
    if effective_stop > stop and cur_price <= effective_stop:
        return "TRAILING_STOP", f"🔐 【觸及移動止蝕鎖利位 · 建議鎖住利潤】\n{base_info}", snap
    # 2. 已達止賺
    if cur_price >= target:
        return "TAKE_PROFIT", f"🔥 【已達止賺目標 · 建議鎖定利潤】\n{base_info}", snap
    # 3. 接近止蝕（距止蝕 ≤ 1.5%）
    if (cur_price - stop) / cur_price <= 0.015:
        return "NEAR_STOP", f"⚠️ 【接近止蝕線 · 提高警覺】\n{base_info}", snap
    # 4. 接近止賺（距目標 ≤ 1.5%）
    if (target - cur_price) / cur_price <= 0.015:
        return "NEAR_TARGET", f"🎯 【接近止賺目標 · 準備掛單】\n{base_info}", snap
    # 5. 適合追加條件（回踩 MA10 附近獲承接 + 未超買 + 仍有安全距離；或放量向上突破）
    prev5_high = max(b["high"] for b in bars[-6:-1])
    if cur_price >= prev5_high and vol_ratio >= 1.25 and rsi6 <= 74:
        return "ADD_BREAKOUT", f"🚀 【放量突破 · 可評估順勢追加】\n{base_info}", snap
    if ma10 * 0.99 <= cur_price <= ma5 * 1.005 and 40 <= rsi6 <= 58 and cur_price > stop * 1.02:
        return "ADD_DIP", f"🟢 【回踩均線 · 可評估分注追加】\n{base_info}", snap

    return "", "", snap


def run_check(once: bool = False, use_toast: bool = True) -> None:
    holdings = load_holdings()
    now = dt.datetime.now(tz=dt.timezone(dt.timedelta(hours=8)))
    print(f"[{now:%Y-%m-%d %H:%M:%S} HKT] 正在重點監測 {len(holdings)} 隻持倉...")

    if not holdings:
        print(f"  （目前 {HOLDINGS_PATH} 無持倉紀錄，請喺網頁模擬戶口按「匯出監測」放入 data/holdings.json。）")
        return

    alert_state = load_alert_state()
    changed = False

    for h in holdings:
        code = h["code"]
        try:
            key, msg, snap = check_holding(h)
            status_tag = key if key else "持有觀察"
            print(
                f"  • {code} {snap['name']}: HK${snap['price']:.2f} "
                f"({snap['pnlPct']:+.2f}%) | RSI6 {snap['rsi6']} | 狀態：{status_tag}"
            )
            if key:
                state_id = f"{code}:{key}"
                last_ts = float(alert_state.get(state_id, 0))
                if once or (time.time() - last_ts >= COOLDOWN_MINUTES * 60):
                    notify(f"HSI Pulse AI 持倉提醒 ({code})", msg, use_toast=use_toast)
                    alert_state[state_id] = time.time()
                    changed = True
        except Exception as exc:
            print(f"  ✗ {code} 監測失敗：{exc}")

    if changed:
        save_alert_state(alert_state)


def is_hk_trading_hours(now_hk: dt.datetime) -> bool:
    if now_hk.weekday() >= 5:
        return False
    hm = now_hk.hour * 60 + now_hk.minute
    return (9 * 60 + 25 <= hm <= 12 * 60 + 5) or (12 * 60 + 55 <= hm <= 16 * 60 + 15)


def main() -> int:
    parser = argparse.ArgumentParser(description="HSI Pulse AI 持倉重點持續監測")
    parser.add_argument("--once", action="store_true", help="只檢查一次")
    parser.add_argument("--interval", type=int, default=60, help="輪詢間隔秒數（預設 60）")
    parser.add_argument("--no-toast", action="store_true", help="關閉 Windows 桌面彈窗")
    args = parser.parse_args()

    if args.once:
        run_check(once=True, use_toast=not args.no_toast)
        return 0

    print(f"[HSI Pulse AI] 已啟動持倉重點持續監測（每 {args.interval} 秒檢查，Ctrl+C 停止）")
    try:
        while True:
            now_hk = dt.datetime.now(tz=dt.timezone(dt.timedelta(hours=8)))
            if is_hk_trading_hours(now_hk):
                run_check(once=False, use_toast=not args.no_toast)
            else:
                print(f"[{now_hk:%H:%M:%S} HKT] 非港股開市時段，休眠等待開市（09:25–12:05 / 12:55–16:15）...")
            time.sleep(max(15, args.interval))
    except KeyboardInterrupt:
        print("\n[已停止] 持倉監測已結束。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
