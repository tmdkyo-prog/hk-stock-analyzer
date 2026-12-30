#!/usr/bin/env python3
"""
HSI Pulse AI — 真實歷史短線回測引擎（Yahoo Finance 1 年真實日線數據）
零第三方套件依賴。
回測三套規則並扣除真實港股雙邊印花稅（ETF 免稅）、證監會/港交所徵費、經紀佣金及估計滑價：
  1. smallcap_momentum : 細價/活躍股短線突破（MA5 > MA10, RSI(6) 45–74, 量比 ≥ 1.15x, 1.2×ATR 止蝕 / 2.4×ATR 止賺）
  2. trailing_lock     : 同上，但加入「移動止蝕自動鎖利」（升破 +3% 推高至保本線，之後追蹤最高價回撤 3.5%）
  3. etf_swing         : 低成本免印花稅 ETF 波段（3033.HK / 2800.HK / 2828.HK）

輸出：
  - data/backtest_results.json
  - data/backtest_results.js  (供前端「策略回測對比」分頁直接顯示真實數據)
"""

from __future__ import annotations

import datetime as dt
import json
import pathlib
import sys

BASE_DIR = pathlib.Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from fetch_yahoo import (  # noqa: E402
    DEFAULT_COMM_PCT,
    LEVIES_ROUND_TRIP,
    STAMP_DUTY_STOCK_ROUND_TRIP,
    calc_atr,
    calc_rsi,
    fetch_yahoo_chart,
    parse_bars,
    sma,
)

DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

# 精選一組具代表性、高流動性、細本金友善 + 活躍細價股作 1 年真實回測
BACKTEST_UNIVERSE = [
    {"code": "6618.HK", "name": "京東健康", "isEtf": False},
    {"code": "1988.HK", "name": "民生銀行", "isEtf": False},
    {"code": "1357.HK", "name": "美圖公司", "isEtf": False},
    {"code": "6060.HK", "name": "眾安在綫", "isEtf": False},
    {"code": "1833.HK", "name": "平安好醫生", "isEtf": False},
    {"code": "1368.HK", "name": "特步國際", "isEtf": False},
    {"code": "0604.HK", "name": "深圳控股", "isEtf": False},
    {"code": "0268.HK", "name": "金蝶國際", "isEtf": False},
    {"code": "0241.HK", "name": "阿里健康", "isEtf": False},
    {"code": "0968.HK", "name": "信義光能", "isEtf": False},
]

ETF_UNIVERSE = [
    {"code": "3033.HK", "name": "南方恒生科技", "isEtf": True},
    {"code": "2800.HK", "name": "盈富基金", "isEtf": True},
    {"code": "2828.HK", "name": "恒生中國企業", "isEtf": True},
]


def round_trip_cost_pct(is_etf: bool, slippage_pct: float) -> float:
    stamp = 0.0 if is_etf else STAMP_DUTY_STOCK_ROUND_TRIP
    return stamp + LEVIES_ROUND_TRIP + DEFAULT_COMM_PCT * 2 + slippage_pct


def simulate_stock_trades(bars: list[dict], is_etf: bool, use_trailing: bool, slippage_pct: float) -> list[dict]:
    """嚴格無未來函數（No Look-ahead）：第 i 日收市確認訊號，第 i+1 日開市價入場，盤中高/低觸發止賺/止蝕。"""
    trades: list[dict] = []
    if len(bars) < 35:
        return trades

    closes = [b["close"] for b in bars]
    volumes = [b["volume"] for b in bars]
    fee_pct = round_trip_cost_pct(is_etf, slippage_pct)

    i = 20
    while i < len(bars) - 2:
        ma5 = sma(closes[: i + 1], 5)
        ma10 = sma(closes[: i + 1], 10)
        rsi6 = calc_rsi(closes[: i + 1], 6)
        atr7 = calc_atr(bars[: i + 1], 7)
        avg_vol10 = sum(volumes[i - 9 : i + 1]) / 10.0 or 1.0
        vol_ratio = volumes[i] / avg_vol10
        prev5_high = max(b["high"] for b in bars[i - 5 : i])

        if ma5 is None or ma10 is None or atr7 <= 0:
            i += 1
            continue

        # 訊號條件：趨勢多頭 + 溫和放量 + 非嚴重超買
        if is_etf:
            signal_ok = closes[i] > ma5 >= ma10 and 42 <= rsi6 <= 72 and vol_ratio >= 1.0
        else:
            signal_ok = (
                closes[i] > ma5 >= ma10
                and closes[i] >= prev5_high * 0.99
                and 45 <= rsi6 <= 74
                and vol_ratio >= 1.15
            )

        if not signal_ok:
            i += 1
            continue

        # 第 i+1 日開市價進場
        entry_idx = i + 1
        entry_price = bars[entry_idx]["open"]
        if entry_price <= 0:
            i += 1
            continue

        stop = entry_price - (1.4 * atr7 if is_etf else 1.2 * atr7)
        target = entry_price + (2.8 * atr7 if is_etf else 2.4 * atr7)
        peak_high = entry_price
        breakeven_armed = False
        max_hold = 10 if is_etf else 6

        exit_price = bars[min(entry_idx + max_hold, len(bars) - 1)]["close"]
        exit_idx = min(entry_idx + max_hold, len(bars) - 1)
        reason = "時間止盈/平倉"

        for j in range(entry_idx, min(entry_idx + max_hold + 1, len(bars))):
            b = bars[j]
            # 先檢查是否觸及止蝕（保守假設）
            if b["low"] <= stop:
                exit_price = min(b["open"], stop) if b["open"] < stop else stop
                exit_idx = j
                reason = "移動止蝕" if breakeven_armed else "觸及止蝕"
                break
            if b["high"] >= target and not use_trailing:
                exit_price = target
                exit_idx = j
                reason = "達標止賺"
                break

            # 更新移動止蝕（鎖住利潤）
            if use_trailing:
                if b["high"] > peak_high:
                    peak_high = b["high"]
                gain_pct = ((peak_high - entry_price) / entry_price) * 100
                if gain_pct >= 3.0:
                    breakeven_armed = True
                    be_stop = entry_price * (1 + (fee_pct + 0.15) / 100)
                    trail_stop = peak_high * (1 - 0.035)
                    stop = max(stop, be_stop, trail_stop)

        gross_pct = ((exit_price - entry_price) / entry_price) * 100
        net_pct = gross_pct - fee_pct

        trades.append(
            {
                "entryDate": bars[entry_idx]["date"],
                "exitDate": bars[exit_idx]["date"],
                "netPct": net_pct,
                "reason": reason,
            }
        )
        i = exit_idx + 1  # 平倉後再搵下一筆

    return trades


def aggregate_strategy(
    strat_id: str,
    name: str,
    tag: str,
    desc: str,
    all_trades: list[dict],
    months_keys: list[str],
) -> dict:
    # 假設每次交易投入 50% 本金（複利計算淨值曲線，基點 100）
    all_trades_sorted = sorted(all_trades, key=lambda t: t["exitDate"])
    equity = 100.0
    peak = 100.0
    max_dd = 0.0
    wins = 0
    gross_win = 0.0
    gross_loss = 0.0

    monthly_end: dict[str, float] = {}
    for t in all_trades_sorted:
        net_pct = t["netPct"]
        # 每次交易倉位佔比 30% 控制風險
        equity *= 1 + (net_pct / 100.0) * 0.30
        if equity > peak:
            peak = equity
        dd = ((equity - peak) / peak) * 100
        if dd < max_dd:
            max_dd = dd

        if net_pct > 0:
            wins += 1
            gross_win += net_pct
        else:
            gross_loss += abs(net_pct)

        mk = t["exitDate"][:7]
        monthly_end[mk] = equity

    total = len(all_trades_sorted)
    win_rate = (wins / total * 100) if total else 0.0
    pf = (gross_win / gross_loss) if gross_loss > 0 else (9.99 if gross_win > 0 else 0.0)
    net_ret = equity - 100.0

    # 建立連續 12 個月淨值點
    curve = []
    cur_val = 100.0
    for mk in months_keys:
        if mk in monthly_end:
            cur_val = monthly_end[mk]
        curve.append(round(cur_val, 2))

    return {
        "id": strat_id,
        "name": name,
        "tag": tag,
        "desc": desc,
        "trades": total,
        "winRate": f"{win_rate:.1f}%",
        "netReturn": f"{net_ret:+.1f}%",
        "maxDD": f"{max_dd:.1f}%",
        "profitFactor": f"{pf:.2f}",
        "curve": curve,
    }


def main() -> int:
    now_hk = dt.datetime.now(tz=dt.timezone(dt.timedelta(hours=8)))
    print(f"[HSI Pulse AI] 開始執行過去 1 年真實歷史回測 ({now_hk:%Y-%m-%d %H:%M:%S} HKT)...")

    # Benchmark ^HSI
    hsi_raw = fetch_yahoo_chart("^HSI", range_str="1y", interval="1d")
    hsi_bars = parse_bars(hsi_raw)
    months_keys = []
    hsi_monthly_close: dict[str, float] = {}
    for b in hsi_bars:
        mk = b["date"][:7]
        if mk not in hsi_monthly_close:
            months_keys.append(mk)
        hsi_monthly_close[mk] = b["close"]
    months_keys = months_keys[-12:]
    hsi_base = hsi_monthly_close[months_keys[0]] if months_keys else 1.0
    hsi_curve = [round((hsi_monthly_close[mk] / hsi_base) * 100.0, 2) for mk in months_keys]
    month_labels = [f"{int(mk[5:7])}月" for mk in months_keys]

    # Fetch small-cap bars
    trades_std: list[dict] = []
    trades_trail: list[dict] = []
    for item in BACKTEST_UNIVERSE:
        try:
            raw = fetch_yahoo_chart(item["code"], range_str="1y", interval="1d")
            bars = parse_bars(raw)
            t1 = simulate_stock_trades(bars, is_etf=False, use_trailing=False, slippage_pct=0.25)
            t2 = simulate_stock_trades(bars, is_etf=False, use_trailing=True, slippage_pct=0.25)
            trades_std.extend(t1)
            trades_trail.extend(t2)
            print(f"  ✓ {item['code']} {item['name']}: 標準 {len(t1)} 筆 / 移動止蝕 {len(t2)} 筆")
        except Exception as exc:
            print(f"  ✗ {item['code']} 失敗：{exc}")

    # Fetch ETF bars
    trades_etf: list[dict] = []
    for item in ETF_UNIVERSE:
        try:
            raw = fetch_yahoo_chart(item["code"], range_str="1y", interval="1d")
            bars = parse_bars(raw)
            t_e = simulate_stock_trades(bars, is_etf=True, use_trailing=True, slippage_pct=0.08)
            trades_etf.extend(t_e)
            print(f"  ✓ {item['code']} {item['name']} (免印花稅): {len(t_e)} 筆")
        except Exception as exc:
            print(f"  ✗ {item['code']} 失敗：{exc}")

    strategies = [
        aggregate_strategy(
            "trailing_lock",
            "細價股突破 + 移動止蝕鎖利",
            "真實回測推薦",
            "同樣於放量突破入場，但升破 +3% 即推高止蝕至保本線，再追蹤最高價 3.5% 自動鎖利（已扣雙邊印花稅及 0.25% 滑價）。",
            trades_trail,
            months_keys,
        ),
        aggregate_strategy(
            "smallcap_momentum",
            "細價股突破（固定止賺/止蝕）",
            "短炒基礎版",
            "以 MA5>MA10、突破 5 日高及放量入場，固定 1.2×ATR 止蝕 / 2.4×ATR 止賺，最多持倉 6 日（已扣雙邊稅費與滑價）。",
            trades_std,
            months_keys,
        ),
        aggregate_strategy(
            "etf_swing",
            "免印花稅 ETF 動能 + 移動止蝕",
            "低摩擦省成本",
            "僅操作 3033.HK、2800.HK、2828.HK，豁免雙邊 0.20% 香港股票印花稅，對 HK$2,000 細本金最友好。",
            trades_etf,
            months_keys,
        ),
    ]

    payload = {
        "source": "Yahoo Finance (1Y Real Historical Backtest)",
        "updatedAt": now_hk.strftime("%Y-%m-%d %H:%M HKT"),
        "months": month_labels,
        "hsiCurve": hsi_curve,
        "strategies": strategies,
    }

    (DATA_DIR / "backtest_results.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    (DATA_DIR / "backtest_results.js").write_text(
        "/* Auto-generated by backtest_yahoo.py — Do not edit manually */\n"
        f"window.HK_BACKTEST_DATA = {json.dumps(payload, ensure_ascii=False)};\n",
        encoding="utf-8",
    )

    print("\n=== 1 年真實扣費後回測摘要（每筆倉位 30%） ===")
    for st in strategies:
        print(
            f"  • {st['name']}: 淨回報 {st['netReturn']} | 勝率 {st['winRate']} | "
            f"盈虧因子 {st['profitFactor']} | 最大回撤 {st['maxDD']} | 共 {st['trades']} 筆"
        )
    print(f"  • 恒生指數 ^HSI 同期表現：{hsi_curve[-1] - 100:+.1f}%")
    print(f"\n[完成] 已輸出至 data/backtest_results.json 及 .js！")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
