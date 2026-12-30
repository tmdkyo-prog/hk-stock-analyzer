#!/usr/bin/env python3
"""
HSI Pulse AI — Yahoo Finance 港股數據抓取與自動買賣訊號引擎
支援兩種模式：
  - smallcap (預設)：主力分析高彈性中小／細價股，主打 1–5 日短線動能買賣，
                      採用快線 MA5/MA10/MA20、RSI(6)、ATR(7)、放量突破及「流動性/滑價防伏濾網」。
  - bluechip       ：恒指藍籌與 ETF 波段模式（持倉 2–8 週）。

用法：
  python fetch_yahoo.py                 # 預設執行 smallcap 短炒模式
  python fetch_yahoo.py --mode bluechip # 切換回藍籌波段模式

零第三方套件依賴（僅使用 Python 標準函式庫）。
輸出：
  - data/latest_signals.json
  - data/latest_signals.js
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import pathlib
import sys
import urllib.parse
import urllib.request

BASE_DIR = pathlib.Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

# 港股高彈性中小型／低價活躍股觀察池（30 隻，涵蓋多個板塊，避開零成交死股）
SMALLCAP_WATCHLIST = [
    # AI / 軟件 / 科技
    {"code": "1357.HK", "name": "美圖公司", "sector": "AI 應用", "lotSize": 500},
    {"code": "0268.HK", "name": "金蝶國際", "sector": "SaaS 軟件", "lotSize": 1000},
    {"code": "0354.HK", "name": "中國軟件國際", "sector": "IT 服務", "lotSize": 2000},
    {"code": "3888.HK", "name": "金山軟件", "sector": "軟件遊戲", "lotSize": 200},
    {"code": "2013.HK", "name": "微盟集團", "sector": "SaaS 電商", "lotSize": 1000},
    {"code": "9660.HK", "name": "地平線機器人-W", "sector": "智駕 AI", "lotSize": 600},
    # 遊戲 / 內容 / 直播
    {"code": "2400.HK", "name": "心動公司", "sector": "遊戲", "lotSize": 200},
    {"code": "0772.HK", "name": "閱文集團", "sector": "IP 內容", "lotSize": 200},
    {"code": "1797.HK", "name": "東方甄選", "sector": "直播電商", "lotSize": 500},
    {"code": "0302.HK", "name": "中手遊", "sector": "遊戲", "lotSize": 2000},
    {"code": "1060.HK", "name": "阿里影業", "sector": "影視娛樂", "lotSize": 10000},
    # 互聯網醫療 / 生物醫藥
    {"code": "0241.HK", "name": "阿里健康", "sector": "互聯網醫療", "lotSize": 2000},
    {"code": "1833.HK", "name": "平安好醫生", "sector": "互聯網醫療", "lotSize": 100},
    {"code": "6618.HK", "name": "京東健康", "sector": "互聯網醫療", "lotSize": 50},
    {"code": "1801.HK", "name": "信達生物", "sector": "生物醫藥", "lotSize": 500},
    {"code": "2269.HK", "name": "藥明生物", "sector": "CXO 醫藥", "lotSize": 500},
    # 半導體 / 消費電子 / 工業
    {"code": "1347.HK", "name": "華虹半導體", "sector": "半導體", "lotSize": 1000},
    {"code": "0981.HK", "name": "中芯國際", "sector": "半導體", "lotSize": 500},
    {"code": "2018.HK", "name": "瑞聲科技", "sector": "消費電子", "lotSize": 500},
    {"code": "0285.HK", "name": "比亞迪電子", "sector": "消費電子", "lotSize": 500},
    {"code": "0179.HK", "name": "德昌電機控股", "sector": "工業製造", "lotSize": 500},
    {"code": "0522.HK", "name": "ASMPT", "sector": "半導體設備", "lotSize": 100},
    # 金融科技 / 消費 / 旅遊 / 新能源
    {"code": "6060.HK", "name": "眾安在綫", "sector": "互聯網保險", "lotSize": 100},
    {"code": "0175.HK", "name": "吉利汽車", "sector": "新能源車", "lotSize": 1000},
    {"code": "9868.HK", "name": "小鵬汽車-W", "sector": "新能源車", "lotSize": 100},
    {"code": "9866.HK", "name": "蔚來-SW", "sector": "新能源車", "lotSize": 10},
    {"code": "6862.HK", "name": "海底撈", "sector": "餐飲消費", "lotSize": 1000},
    {"code": "9992.HK", "name": "泡泡瑪特", "sector": "潮玩消費", "lotSize": 200},
    {"code": "0780.HK", "name": "同程旅行", "sector": "旅遊平台", "lotSize": 400},
    {"code": "0968.HK", "name": "信義光能", "sector": "光伏能源", "lotSize": 2000},
    # 細本金友善（低股價／細手數，每手目標 ≤ HK$2,000 優先觀察）
    {"code": "1929.HK", "name": "周大福", "sector": "珠寶消費", "lotSize": 200},
    {"code": "0293.HK", "name": "國泰航空", "sector": "航空旅遊", "lotSize": 1000},
    {"code": "1398.HK", "name": "工商銀行", "sector": "內銀", "lotSize": 1000},
    {"code": "0939.HK", "name": "建設銀行", "sector": "內銀", "lotSize": 1000},
    {"code": "3988.HK", "name": "中國銀行", "sector": "內銀", "lotSize": 1000},
    {"code": "1288.HK", "name": "農業銀行", "sector": "內銀", "lotSize": 1000},
    {"code": "0762.HK", "name": "中國聯通", "sector": "電訊", "lotSize": 2000},
    {"code": "0728.HK", "name": "中國電信", "sector": "電訊", "lotSize": 2000},
    {"code": "0316.HK", "name": "東方海外國際", "sector": "航運", "lotSize": 500},
    {"code": "1919.HK", "name": "中遠海控", "sector": "航運", "lotSize": 500},
    {"code": "3033.HK", "name": "南方恒生科技", "sector": "科技 ETF", "lotSize": 200, "isEtf": True},
    {"code": "2828.HK", "name": "恒生中國企業", "sector": "國指 ETF", "lotSize": 200, "isEtf": True},
    {"code": "1024.HK", "name": "快手-W", "sector": "短視頻", "lotSize": 100},
    {"code": "9626.HK", "name": "嗶哩嗶哩-W", "sector": "年輕社區", "lotSize": 20},
    {"code": "1818.HK", "name": "招金礦業", "sector": "黃金資源", "lotSize": 500},
    {"code": "2899.HK", "name": "紫金礦業", "sector": "銅金資源", "lotSize": 2000},
    {"code": "0386.HK", "name": "中國石化", "sector": "能源", "lotSize": 2000},
    {"code": "0857.HK", "name": "中國石油", "sector": "能源", "lotSize": 2000},
    {"code": "0220.HK", "name": "統一企業中國", "sector": "食品飲料", "lotSize": 1000},
    {"code": "1378.HK", "name": "中國宏橋", "sector": "鋁業資源", "lotSize": 500},
    {"code": "0142.HK", "name": "第一太平", "sector": "綜合企業", "lotSize": 2000},
    {"code": "1193.HK", "name": "華潤燃氣", "sector": "燃氣公用", "lotSize": 200},
    {"code": "0817.HK", "name": "中國金茂", "sector": "內房", "lotSize": 2000},
    {"code": "0604.HK", "name": "深圳控股", "sector": "地產", "lotSize": 2000},
    {"code": "1972.HK", "name": "太古地產", "sector": "收租地產", "lotSize": 200},
    {"code": "0119.HK", "name": "保利置業集團", "sector": "內房", "lotSize": 1000},
    {"code": "2600.HK", "name": "中國鋁業", "sector": "金屬資源", "lotSize": 2000},
    {"code": "0358.HK", "name": "江西銅業", "sector": "金屬資源", "lotSize": 1000},
    {"code": "1171.HK", "name": "兗礦能源", "sector": "煤炭能源", "lotSize": 2000},
    {"code": "1313.HK", "name": "華潤建材科技", "sector": "建材", "lotSize": 2000},
    {"code": "0694.HK", "name": "北京首都機場", "sector": "機場基建", "lotSize": 2000},
    {"code": "0998.HK", "name": "中信銀行", "sector": "內銀", "lotSize": 1000},
    {"code": "1988.HK", "name": "民生銀行", "sector": "內銀", "lotSize": 500},
    {"code": "0151.HK", "name": "中國旺旺", "sector": "食品飲料", "lotSize": 1000},
    {"code": "3998.HK", "name": "波司登", "sector": "服裝消費", "lotSize": 2000},
    {"code": "0688.HK", "name": "中國海外發展", "sector": "內房", "lotSize": 500},
    {"code": "1368.HK", "name": "特步國際", "sector": "體育消費", "lotSize": 500},
]

BLUECHIP_WATCHLIST = [
    {"code": "0700.HK", "name": "騰訊控股", "sector": "科技", "lotSize": 100},
    {"code": "0941.HK", "name": "中國移動", "sector": "電訊高息", "lotSize": 500},
    {"code": "0388.HK", "name": "香港交易所", "sector": "金融", "lotSize": 100},
    {"code": "2800.HK", "name": "盈富基金", "sector": "寬基 ETF", "lotSize": 500, "isEtf": True},
    {"code": "0005.HK", "name": "匯豐控股", "sector": "銀行", "lotSize": 400},
    {"code": "9988.HK", "name": "阿里巴巴-W", "sector": "電商雲端", "lotSize": 100},
    {"code": "1211.HK", "name": "比亞迪股份", "sector": "新能源車", "lotSize": 500},
    {"code": "3690.HK", "name": "美團-W", "sector": "本地生活", "lotSize": 100},
    {"code": "1810.HK", "name": "小米集團-W", "sector": "消費科技", "lotSize": 200},
    {"code": "0883.HK", "name": "中國海洋石油", "sector": "能源高息", "lotSize": 1000},
]

DEFAULT_COMM_PCT = 0.03
STAMP_DUTY_STOCK_ROUND_TRIP = 0.20
LEVIES_ROUND_TRIP = 0.0057 + 0.0113

# 細價股短炒額外流動性閾值（HK$ 百萬）
MIN_TURNOVER_HKD_M = 15.0  # 20 日均成交額低於 1,500 萬港元會被標記「低流動性風險」

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json",
}


def fetch_yahoo_chart(symbol: str, range_str: str = "6mo", interval: str = "1d") -> dict:
    encoded = urllib.parse.quote(symbol, safe="")
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{encoded}?range={range_str}&interval={interval}"
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=15) as resp:
        raw = json.loads(resp.read().decode("utf-8"))
    result = raw.get("chart", {}).get("result")
    if not result:
        err = raw.get("chart", {}).get("error")
        raise RuntimeError(f"Yahoo Finance returned no data for {symbol}: {err}")
    return result[0]


def parse_bars(chart_result: dict) -> list[dict]:
    timestamps = chart_result.get("timestamp") or []
    quote = (chart_result.get("indicators", {}).get("quote") or [{}])[0]
    opens = quote.get("open") or []
    highs = quote.get("high") or []
    lows = quote.get("low") or []
    closes = quote.get("close") or []
    vols = quote.get("volume") or []

    bars: list[dict] = []
    for i, ts in enumerate(timestamps):
        o = opens[i] if i < len(opens) else None
        h = highs[i] if i < len(highs) else None
        l = lows[i] if i < len(lows) else None
        c = closes[i] if i < len(closes) else None
        v = vols[i] if i < len(vols) else 0
        if None in (o, h, l, c):
            continue
        date_str = dt.datetime.fromtimestamp(ts, tz=dt.timezone(dt.timedelta(hours=8))).strftime("%Y-%m-%d")
        bars.append(
            {
                "date": date_str,
                "open": round(float(o), 3),
                "high": round(float(h), 3),
                "low": round(float(l), 3),
                "close": round(float(c), 3),
                "volume": int(v or 0),
            }
        )
    return bars


def sma(values: list[float], period: int) -> float | None:
    if len(values) < period:
        return None
    return sum(values[-period:]) / period


def calc_rsi(closes: list[float], period: int = 14) -> float:
    if len(closes) < period + 1:
        return 50.0
    gains = []
    losses = []
    for i in range(1, len(closes)):
        diff = closes[i] - closes[i - 1]
        gains.append(max(diff, 0.0))
        losses.append(max(-diff, 0.0))

    avg_gain = sum(gains[:period]) / period
    avg_loss = sum(losses[:period]) / period
    for i in range(period, len(gains)):
        avg_gain = (avg_gain * (period - 1) + gains[i]) / period
        avg_loss = (avg_loss * (period - 1) + losses[i]) / period

    if avg_loss == 0:
        return 100.0
    rs = avg_gain / avg_loss
    return 100.0 - (100.0 / (1.0 + rs))


def calc_atr(bars: list[dict], period: int = 14) -> float:
    if len(bars) < 2:
        return bars[-1]["close"] * 0.03
    trs = []
    for i in range(1, len(bars)):
        cur = bars[i]
        prev_close = bars[i - 1]["close"]
        tr = max(
            cur["high"] - cur["low"],
            abs(cur["high"] - prev_close),
            abs(cur["low"] - prev_close),
        )
        trs.append(tr)
    window = trs[-period:] if len(trs) >= period else trs
    return sum(window) / len(window)


def clamp(v: float, lo: float = 0.0, hi: float = 100.0) -> float:
    return max(lo, min(hi, v))


def round_price(p: float) -> float:
    if p < 5:
        return round(p, 3)
    if p < 50:
        return round(p, 2)
    return round(p, 1)


def estimate_slippage_pct(turnover_m: float, price: float) -> float:
    """估算細價股買賣差價及滑價（來回 %）"""
    if turnover_m >= 100:
        return 0.15
    if turnover_m >= 40:
        return 0.30
    if turnover_m >= 15:
        return 0.55
    return 1.20 if price < 2 else 0.90


def analyze_smallcap(meta: dict, chart_result: dict) -> dict:
    bars = parse_bars(chart_result)
    if len(bars) < 22:
        raise RuntimeError(f"Not enough historical bars for {meta['code']} ({len(bars)})")

    closes = [b["close"] for b in bars]
    volumes = [b["volume"] for b in bars]
    turnovers_m = [(b["close"] * b["volume"]) / 1_000_000 for b in bars]

    latest = bars[-1]
    prev = bars[-2]
    price = latest["close"]
    change_pct = ((price - prev["close"]) / prev["close"]) * 100 if prev["close"] else 0.0

    # 短線快指標
    ma5 = sma(closes, 5) or price
    ma10 = sma(closes, 10) or price
    ma20 = sma(closes, 20) or price
    rsi6 = calc_rsi(closes, 6)
    atr7 = calc_atr(bars, 7)
    atr_pct = (atr7 / price) * 100 if price else 4.0

    avg_vol10 = (sum(volumes[-10:]) / min(10, len(volumes))) or 1
    vol_ratio = latest["volume"] / avg_vol10
    avg_turnover_m = sum(turnovers_m[-20:]) / min(20, len(turnovers_m))
    latest_turnover_m = turnovers_m[-1]

    # 近 5 日突破檢查
    prev5_high = max(b["high"] for b in bars[-6:-1])
    is_breakout = latest["close"] >= prev5_high * 0.995
    low_liquidity = avg_turnover_m < MIN_TURNOVER_HKD_M
    est_slippage_pct = estimate_slippage_pct(avg_turnover_m, price)

    # --- 短線多因子評分 ---
    # 1. 短線動能突破分 (MA5 > MA10 > MA20 + 突破 5 日高)
    trend_score = 48.0
    trend_score += 16 if price >= ma5 else -14
    trend_score += 14 if ma5 >= ma10 else -12
    trend_score += 10 if ma10 >= ma20 else -8
    if is_breakout:
        trend_score += 12
    trend_score = clamp(trend_score)

    # 2. 放量異動分（短炒最重視爆量起爆）
    flow_score = 50.0
    if change_pct > 0 and vol_ratio >= 1.25:
        flow_score += min(42, (vol_ratio - 1.0) * 35 + 16)
    elif change_pct < -1.0 and vol_ratio >= 1.3:
        flow_score -= min(38, (vol_ratio - 1.0) * 30 + 14)
    elif change_pct > 0:
        flow_score += 10
    else:
        flow_score -= 8
    flow_score = clamp(flow_score)

    # 3. RSI(6) 短線位置（50-72 強勢加速區，>82 嚴防急回）
    if 48 <= rsi6 <= 72:
        rsi_score = 86.0 - abs(rsi6 - 60) * 0.7
    elif 28 <= rsi6 < 48:
        rsi_score = 62.0 + (rsi6 - 28) * 1.1
    elif rsi6 < 28:
        rsi_score = 70.0  # 超跌短彈觀察
    elif 72 < rsi6 <= 82:
        rsi_score = 60.0 - (rsi6 - 72) * 2.5
    else:
        rsi_score = 26.0  # 短線過熱追高風險極大
    rsi_score = clamp(rsi_score)

    # 4. 流動性與風險防伏分（成交額太細嚴重扣分）
    if avg_turnover_m >= 120:
        liq_score = 92.0
    elif avg_turnover_m >= 50:
        liq_score = 80.0
    elif avg_turnover_m >= 25:
        liq_score = 66.0
    elif avg_turnover_m >= MIN_TURNOVER_HKD_M:
        liq_score = 52.0
    else:
        liq_score = 24.0  # 有價無市高危
    if atr_pct > 7.0:
        liq_score = max(18.0, liq_score - 16)
    risk_score = clamp(liq_score)

    total_score = round(trend_score * 0.34 + flow_score * 0.28 + rsi_score * 0.18 + risk_score * 0.20)

    # --- 短線買賣點位（快進快出：1.2×ATR 止蝕 / 2.4×ATR 目標）---
    entry_low = round_price(price - 0.35 * atr7)
    entry_high = round_price(price + 0.15 * atr7)
    stop_loss = round_price(price - 1.2 * atr7)
    target = round_price(price + 2.4 * atr7)

    # 摩擦成本（雙邊印花稅 + 徵費 + 佣金 + 細價股買賣差價/滑價）
    is_etf = bool(meta.get("isEtf", False))
    base_fee_pct = (0.0 if is_etf else STAMP_DUTY_STOCK_ROUND_TRIP) + LEVIES_ROUND_TRIP + DEFAULT_COMM_PCT * 2
    total_friction_pct = base_fee_pct + est_slippage_pct
    gross_ret_pct = ((target - price) / price) * 100
    net_ret_pct = gross_ret_pct - total_friction_pct

    # --- 短線訊號判定 ---
    if low_liquidity:
        signal, signal_label, horizon = "trim", "低流動慎碰", "防伏提示"
    elif total_score >= 76 and price >= ma5 and rsi6 <= 76 and vol_ratio >= 1.15:
        signal, signal_label, horizon = "strong_buy", "短線起爆", "1–4 交易日"
    elif total_score >= 66 and price >= ma10 and rsi6 <= 78:
        signal, signal_label, horizon = "buy", "分注短打", "2–5 交易日"
    elif total_score < 48 or (price < ma10 and rsi6 < 42) or rsi6 > 84:
        signal, signal_label, horizon = "trim", "減持止蝕", "短線避險"
    else:
        signal, signal_label, horizon = "hold", "觀察異動", "等放量突破"

    breakout_txt = "已逼近/突破近 5 日高位" if is_breakout else "暫於 5 日區間內震盪"
    liq_warn = (
        "【警告：日均成交額低於 1,500 萬港元，屬低流動性高危區，易出現寬差價及滑價！】"
        if low_liquidity
        else f"20 日均成交額 HK${avg_turnover_m:.1f}M（最新 HK${latest_turnover_m:.1f}M），"
    )
    thesis = (
        f"【短線細價股快掃】{latest['date']} 收市 HK${price:.2f}（{change_pct:+.2f}%），"
        f"{breakout_txt}。快線 MA5 {ma5:.2f} / MA10 {ma10:.2f}，RSI(6) 為 {rsi6:.1f}，"
        f"近 7 日平均波幅 ATR {atr_pct:.2f}%，成交量為 10 日均量 {vol_ratio:.2f}x。"
        f"{liq_warn}已計入稅費 {base_fee_pct:.2f}% + 估計買賣差價/滑價 {est_slippage_pct:.2f}%（共 {total_friction_pct:.2f}%），"
        f"以 1.2×ATR 嚴格止蝕，達 2.4×ATR 目標淨回報 +{net_ret_pct:.1f}%。"
    )

    # 最近 24 條真實 OHLC + MA5 快線
    candles_out = []
    start_idx = max(0, len(bars) - 24)
    for i in range(start_idx, len(bars)):
        b = bars[i]
        ma_slice = closes[max(0, i - 4) : i + 1]
        ma_val = sum(ma_slice) / len(ma_slice)
        candles_out.append(
            {
                "day": b["date"][5:],
                "date": b["date"],
                "open": round(b["open"], 2),
                "high": round(b["high"], 2),
                "low": round(b["low"], 2),
                "close": round(b["close"], 2),
                "vol": round(b["volume"] / 1_000_000, 2),
                "ma": round(ma_val, 2),
            }
        )

    return {
        "code": meta["code"],
        "name": meta["name"],
        "sector": meta["sector"],
        "lotSize": meta["lotSize"],
        "isEtf": is_etf,
        "price": round(price, 2),
        "changePct": round(change_pct, 2),
        "score": int(total_score),
        "signal": signal,
        "signalLabel": signal_label,
        "entryLow": entry_low,
        "entryHigh": entry_high,
        "target": target,
        "stopLoss": stop_loss,
        "horizon": horizon,
        "rsi14": round(rsi6, 1),  # 顯示快線 RSI(6)
        "rsiLabel": "RSI(6)",
        "atr14": round(atr7, 2),
        "atrPct": round(atr_pct, 2),
        "ma20": round(ma10, 2),
        "ma50": round(ma20, 2),
        "volRatio": round(vol_ratio, 2),
        "avgTurnoverM": round(avg_turnover_m, 1),
        "estSlippagePct": round(est_slippage_pct, 2),
        "lowLiquidity": low_liquidity,
        "isBreakout": is_breakout,
        "lastDate": latest["date"],
        "factors": {
            "trend": round(trend_score),
            "southbound": round(flow_score),
            "valuation": round(rsi_score),
            "risk": round(risk_score),
        },
        "thesis": thesis,
        "candles": candles_out,
    }


def analyze_bluechip(meta: dict, chart_result: dict) -> dict:
    # 沿用較穩健的波段邏輯
    bars = parse_bars(chart_result)
    if len(bars) < 25:
        raise RuntimeError(f"Not enough historical bars for {meta['code']} ({len(bars)})")

    closes = [b["close"] for b in bars]
    volumes = [b["volume"] for b in bars]
    turnovers_m = [(b["close"] * b["volume"]) / 1_000_000 for b in bars]

    latest = bars[-1]
    prev = bars[-2]
    price = latest["close"]
    change_pct = ((price - prev["close"]) / prev["close"]) * 100 if prev["close"] else 0.0

    ma5 = sma(closes, 5) or price
    ma20 = sma(closes, 20) or price
    ma50 = sma(closes, 50) or ma20
    rsi14 = calc_rsi(closes, 14)
    atr14 = calc_atr(bars, 14)
    atr_pct = (atr14 / price) * 100 if price else 2.5

    avg_vol20 = (sum(volumes[-20:]) / min(20, len(volumes))) or 1
    vol_ratio = latest["volume"] / avg_vol20
    avg_turnover_m = sum(turnovers_m[-20:]) / min(20, len(turnovers_m))

    trend_score = clamp(
        50.0
        + (18 if price > ma20 else -15)
        + (18 if ma20 > ma50 else -12)
        + (10 if ma5 > ma20 else -8)
    )
    flow_score = clamp(
        52.0
        + (min(32, (vol_ratio - 1.0) * 35 + 12) if change_pct > 0 and vol_ratio >= 1.1 else (8 if change_pct > 0 else -6))
    )
    rsi_score = clamp(86.0 - abs(rsi14 - 53) * 0.8 if 42 <= rsi14 <= 64 else (65.0 if rsi14 < 42 else 45.0))
    risk_score = clamp(100.0 - max(0.0, atr_pct - 1.2) * 18.0, 28.0, 95.0)
    total_score = round(trend_score * 0.38 + flow_score * 0.24 + rsi_score * 0.20 + risk_score * 0.18)

    entry_low = round_price(min(price, ma20) - 0.15 * atr14 if price >= ma20 else price - 0.6 * atr14)
    entry_high = round_price(price + 0.25 * atr14)
    stop_loss = round_price(price - 1.8 * atr14)
    target = round_price(price + 3.6 * atr14)

    is_etf = bool(meta.get("isEtf", False))
    fee_pct = (0.0 if is_etf else STAMP_DUTY_STOCK_ROUND_TRIP) + LEVIES_ROUND_TRIP + DEFAULT_COMM_PCT * 2
    net_ret_pct = ((target - price) / price) * 100 - fee_pct

    if total_score >= 76 and price >= ma20 and rsi14 <= 68:
        signal, signal_label, horizon = "strong_buy", "強力買入", "2–6 週"
    elif total_score >= 66 and rsi14 <= 72:
        signal, signal_label, horizon = "buy", "分注買入", "3–6 週"
    elif total_score < 48 or (price < ma20 and price < ma50 and rsi14 < 45):
        signal, signal_label, horizon = "trim", "減持止賺", "短線避險"
    else:
        signal, signal_label, horizon = "hold", "持有觀望", "等待突破"

    candles_out = []
    for i in range(max(0, len(bars) - 24), len(bars)):
        b = bars[i]
        ma_val = sum(closes[max(0, i - 19) : i + 1]) / len(closes[max(0, i - 19) : i + 1])
        candles_out.append(
            {
                "day": b["date"][5:],
                "date": b["date"],
                "open": round(b["open"], 2),
                "high": round(b["high"], 2),
                "low": round(b["low"], 2),
                "close": round(b["close"], 2),
                "vol": round(b["volume"] / 1_000_000, 2),
                "ma": round(ma_val, 2),
            }
        )

    return {
        "code": meta["code"],
        "name": meta["name"],
        "sector": meta["sector"],
        "lotSize": meta["lotSize"],
        "isEtf": is_etf,
        "price": round(price, 2),
        "changePct": round(change_pct, 2),
        "score": int(total_score),
        "signal": signal,
        "signalLabel": signal_label,
        "entryLow": entry_low,
        "entryHigh": entry_high,
        "target": target,
        "stopLoss": stop_loss,
        "horizon": horizon,
        "rsi14": round(rsi14, 1),
        "rsiLabel": "RSI(14)",
        "atr14": round(atr14, 2),
        "atrPct": round(atr_pct, 2),
        "ma20": round(ma20, 2),
        "ma50": round(ma50, 2),
        "volRatio": round(vol_ratio, 2),
        "avgTurnoverM": round(avg_turnover_m, 1),
        "estSlippagePct": 0.05,
        "lowLiquidity": False,
        "isBreakout": False,
        "lastDate": latest["date"],
        "factors": {
            "trend": round(trend_score),
            "southbound": round(flow_score),
            "valuation": round(rsi_score),
            "risk": round(risk_score),
        },
        "thesis": (
            f"【藍籌波段分析】{latest['date']} 收市 HK${price:.2f}，RSI(14) {rsi14:.1f}，"
            f"ATR 波幅 {atr_pct:.2f}%，扣稅費 {fee_pct:.2f}% 後目標淨回報 +{net_ret_pct:.1f}%。"
        ),
        "candles": candles_out,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="HSI Pulse AI Yahoo Finance 港股數據抓取")
    parser.add_argument("--mode", choices=["smallcap", "bluechip"], default="smallcap", help="掃描模式")
    args = parser.parse_args()

    mode = args.mode
    watchlist = SMALLCAP_WATCHLIST if mode == "smallcap" else BLUECHIP_WATCHLIST
    analyzer = analyze_smallcap if mode == "smallcap" else analyze_bluechip

    now_hk = dt.datetime.now(tz=dt.timezone(dt.timedelta(hours=8)))
    mode_label = "短線細價股快掃 (1–5日)" if mode == "smallcap" else "藍籌波段 (2–8週)"
    print(f"[HSI Pulse AI] 模式：{mode_label} | 開始從 Yahoo Finance 抓取 ({now_hk:%Y-%m-%d %H:%M:%S} HKT)...")

    hsi_info = None
    try:
        hsi_raw = fetch_yahoo_chart("^HSI", range_str="3mo", interval="1d")
        hsi_bars = parse_bars(hsi_raw)
        if len(hsi_bars) >= 2:
            cur, prev = hsi_bars[-1], hsi_bars[-2]
            diff = cur["close"] - prev["close"]
            diff_pct = (diff / prev["close"]) * 100 if prev["close"] else 0.0
            hsi_info = {
                "price": round(cur["close"], 1),
                "change": round(diff, 1),
                "changePct": round(diff_pct, 2),
                "lastDate": cur["date"],
                "sparkline": [round(b["close"], 1) for b in hsi_bars[-15:]],
            }
            print(f"  ✓ ^HSI: {hsi_info['price']} ({hsi_info['changePct']:+.2f}%)")
    except Exception as exc:
        print(f"  ! 抓取 ^HSI 失敗：{exc}")

    stocks_out = []
    errors = []
    for meta in watchlist:
        code = meta["code"]
        try:
            raw = fetch_yahoo_chart(code, range_str="6mo", interval="1d")
            item = analyzer(meta, raw)
            stocks_out.append(item)
            print(
                f"  ✓ {code} {meta['name']}: HK${item['price']:.2f} "
                f"({item['changePct']:+.2f}%) | 均成交 {item['avgTurnoverM']:.1f}M | "
                f"量比 {item['volRatio']:.2f}x | 評分 {item['score']} | {item['signalLabel']}"
            )
        except Exception as exc:
            errors.append({"code": code, "error": str(exc)})
            print(f"  ✗ {code} {meta['name']} 失敗：{exc}")

    if not stocks_out:
        print("[錯誤] 無法從 Yahoo Finance 取得任何港股數據。", file=sys.stderr)
        return 1

    # 按評分高至低排序
    stocks_out.sort(key=lambda s: s["score"], reverse=True)

    payload = {
        "source": "Yahoo Finance",
        "mode": mode,
        "modeLabel": mode_label,
        "updatedAt": now_hk.strftime("%Y-%m-%d %H:%M HKT"),
        "hsi": hsi_info,
        "stocks": stocks_out,
        "errors": errors,
    }

    json_path = DATA_DIR / "latest_signals.json"
    js_path = DATA_DIR / "latest_signals.js"
    brief_path = DATA_DIR / "daily_brief.txt"

    json_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    js_path.write_text(
        "/* Auto-generated by fetch_yahoo.py — Do not edit manually */\n"
        f"window.HK_LIVE_DATA = {json.dumps(payload, ensure_ascii=False)};\n",
        encoding="utf-8",
    )

    # 同步產生每日簡報文字檔（供 Telegram 推送或直接查看）
    strong_list = [s for s in stocks_out if s["signal"] == "strong_buy"]
    buy_list = [s for s in stocks_out if s["signal"] == "buy"]
    trim_list = [s for s in stocks_out if s["signal"] == "trim"]

    lines = [
        f"📊 HSI Pulse AI 每日簡報 ({payload['updatedAt']})",
        f"模式：{mode_label} ｜ 共掃描 {len(stocks_out)} 隻港股",
    ]
    if hsi_info:
        lines.append(f"恒生指數 ^HSI：{hsi_info['price']:,.1f} ({hsi_info['changePct']:+.2f}%)")
    lines.append("")

    if strong_list:
        lines.append("🔥 【短線起爆 / 強力買入】")
        for s in strong_list[:6]:
            lines.append(
                f"• {s['code']} {s['name']} HK${s['price']:.2f} ({s['changePct']:+.2f}%) | "
                f"評分 {s['score']} | 區間 {s['entryLow']}-{s['entryHigh']} | 目標 {s['target']} / 止蝕 {s['stopLoss']}"
            )
        lines.append("")

    if buy_list:
        lines.append("🟢 【分注短打 / 分注買入】")
        for s in buy_list[:8]:
            lines.append(
                f"• {s['code']} {s['name']} HK${s['price']:.2f} ({s['changePct']:+.2f}%) | "
                f"評分 {s['score']} | 目標 {s['target']} / 止蝕 {s['stopLoss']}"
            )
        lines.append("")

    if not strong_list and not buy_list:
        lines.append("⏸ 今日未見符合放量突破條件嘅買入訊號，建議保持觀望、控制手癮。")
        lines.append("")

    if trim_list:
        risk_names = "、".join(f"{s['code']} {s['name']}" for s in trim_list[:8])
        lines.append(f"🔴 【避險 / 減持 / 低流動警示】：{risk_names}")
        lines.append("")

    lines.append("※ 以上為 Yahoo Finance 延遲日線技術分析，不構成投資建議，交易前請核實即時報價及滑價風險。")
    brief_path.write_text("\n".join(lines), encoding="utf-8")

    print(f"\n[完成] 已更新 {len(stocks_out)} 隻港股（{mode_label}）！")
    print(f"  → 每日簡報：{brief_path}")
    print("重新整理 index.html 即可查看最新結果。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
