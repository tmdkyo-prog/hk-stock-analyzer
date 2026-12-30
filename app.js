/* HSI Pulse AI — Interactive HK Stock Analysis Prototype */

const LIVE_PAYLOAD =
  typeof window !== "undefined" &&
  window.HK_LIVE_DATA &&
  Array.isArray(window.HK_LIVE_DATA.stocks) &&
  window.HK_LIVE_DATA.stocks.length > 0
    ? window.HK_LIVE_DATA
    : null;

const IS_LIVE_YAHOO = Boolean(LIVE_PAYLOAD);

const DEMO_STOCKS = [
  {
    code: "0700.HK",
    name: "騰訊控股",
    sector: "科技",
    lotSize: 100,
    price: 418.4,
    changePct: 2.15,
    score: 88,
    signal: "strong_buy",
    signalLabel: "強力買入",
    entryLow: 410.0,
    entryHigh: 422.0,
    target: 478.0,
    stopLoss: 392.0,
    horizon: "3–6 週",
    factors: { trend: 90, southbound: 92, valuation: 81, risk: 84 },
    thesis:
      "股價企穩 MA20 與 MA50 之上，配合港股通連續 6 日淨買入。現價接近突破區間下緣，扣除約 0.28% 來回交易成本後，盈虧比仍達 1:2.18，適合分批吸納並以 392 港元作防守。",
    trendSeed: [386, 389, 392, 388, 395, 398, 394, 401, 405, 402, 408, 412, 409, 415, 411, 413, 416, 418.4],
  },
  {
    code: "0941.HK",
    name: "中國移動",
    sector: "電訊高息",
    lotSize: 500,
    price: 76.25,
    changePct: 0.93,
    score: 84,
    signal: "strong_buy",
    signalLabel: "強力買入",
    entryLow: 74.5,
    entryHigh: 76.8,
    target: 84.5,
    stopLoss: 72.2,
    horizon: "4–8 週",
    factors: { trend: 80, southbound: 86, valuation: 90, risk: 88 },
    thesis:
      "防守性極強，波動率低於恒指均值，股息率吸引北水長線配置。每次回踩 MA20 均見承接，屬「穩健賺回年費」核心底倉候選。",
    trendSeed: [73.4, 73.8, 74.1, 73.6, 74.0, 74.5, 74.2, 74.8, 75.1, 74.9, 75.4, 75.2, 75.8, 75.6, 76.0, 75.7, 76.1, 76.25],
  },
  {
    code: "0388.HK",
    name: "香港交易所",
    sector: "金融",
    lotSize: 100,
    price: 312.6,
    changePct: 1.76,
    score: 79,
    signal: "buy",
    signalLabel: "分注買入",
    entryLow: 304.0,
    entryHigh: 315.0,
    target: 356.0,
    stopLoss: 292.0,
    horizon: "2–5 週",
    factors: { trend: 82, southbound: 76, valuation: 74, risk: 78 },
    thesis:
      "大市成交額回升直接利好港交所收入彈性。若港股日均成交維持高位，股價有望挑戰前高 356 港元；建議分兩注建倉，避免單日追高。",
    trendSeed: [288, 291, 295, 292, 296, 299, 297, 302, 305, 301, 304, 308, 306, 309, 307, 310, 311, 312.6],
  },
  {
    code: "2800.HK",
    name: "盈富基金",
    sector: "寬基 ETF",
    lotSize: 500,
    price: 21.18,
    changePct: 1.24,
    score: 76,
    signal: "buy",
    signalLabel: "分注買入",
    entryLow: 20.6,
    entryHigh: 21.3,
    target: 23.4,
    stopLoss: 20.1,
    horizon: "4–10 週",
    factors: { trend: 78, southbound: 74, valuation: 77, risk: 86 },
    thesis:
      "免除港股印花稅的 ETF 優勢（單次來回成本極低），適合本金較少或想捕捉恒指反彈波段的用戶，直接分散個股風險。",
    trendSeed: [19.8, 19.9, 20.1, 20.0, 20.3, 20.2, 20.4, 20.6, 20.5, 20.7, 20.6, 20.8, 20.9, 20.8, 21.0, 21.05, 21.12, 21.18],
  },
  {
    code: "0005.HK",
    name: "匯豐控股",
    sector: "銀行",
    lotSize: 400,
    price: 73.9,
    changePct: 0.41,
    score: 71,
    signal: "hold",
    signalLabel: "持有觀望",
    entryLow: 70.5,
    entryHigh: 72.5,
    target: 79.0,
    stopLoss: 69.2,
    horizon: "中長線",
    factors: { trend: 72, southbound: 62, valuation: 78, risk: 80 },
    thesis:
      "現價略高於理想買入區間，回購與高息支持下下行空間有限，但短線再追高的盈虧比收窄。已持貨者可續抱，未持貨者宜等回調至 71–72.5 港元。",
    trendSeed: [71.2, 71.5, 72.0, 71.8, 72.3, 72.6, 72.4, 72.9, 73.1, 72.8, 73.2, 73.5, 73.3, 73.6, 73.4, 73.7, 73.8, 73.9],
  },
  {
    code: "9988.HK",
    name: "阿里巴巴-W",
    sector: "電商雲端",
    lotSize: 100,
    price: 92.6,
    changePct: -0.86,
    score: 68,
    signal: "hold",
    signalLabel: "持有觀望",
    entryLow: 88.0,
    entryHigh: 91.0,
    target: 106.0,
    stopLoss: 84.5,
    horizon: "2–6 週",
    factors: { trend: 65, southbound: 75, valuation: 76, risk: 60 },
    thesis:
      "估值偏低且回購持續，惟短期仍受阻於 95 港元阻力位，技術形態處於橫行整固。建議等待明確放量突破 95 或回踩 89 附近再出手。",
    trendSeed: [94.8, 94.2, 93.5, 94.0, 93.2, 92.8, 93.6, 94.1, 93.4, 92.9, 93.3, 92.5, 92.1, 92.8, 93.5, 93.2, 93.4, 92.6],
  },
  {
    code: "1211.HK",
    name: "比亞迪股份",
    sector: "新能源車",
    lotSize: 500,
    price: 268.8,
    changePct: -1.47,
    score: 63,
    signal: "hold",
    signalLabel: "持有觀望",
    entryLow: 255.0,
    entryHigh: 263.0,
    target: 302.0,
    stopLoss: 246.0,
    horizon: "3–6 週",
    factors: { trend: 66, southbound: 70, valuation: 62, risk: 54 },
    thesis:
      "每手入場門檻超過 HK$130,000，對中小型本金用戶倉位集中度過高（不利分散風險）。技術面等待回測 MA50 確認承接。",
    trendSeed: [274, 276, 272, 270, 275, 278, 276, 273, 271, 274, 272, 269, 271, 273, 272, 270, 272.8, 268.8],
  },
  {
    code: "3690.HK",
    name: "美團-W",
    sector: "本地生活",
    lotSize: 100,
    price: 164.2,
    changePct: -2.61,
    score: 48,
    signal: "trim",
    signalLabel: "減持止賺",
    entryLow: 146.0,
    entryHigh: 152.0,
    target: 178.0,
    stopLoss: 158.0,
    horizon: "短線避險",
    factors: { trend: 42, southbound: 49, valuation: 58, risk: 40 },
    thesis:
      "股價跌穿 MA20 並伴隨放量回吐，短期動能轉弱。已獲利持倉建議分批鎖定利潤，未持貨者切勿急於接飛刀，等待企穩訊號。",
    trendSeed: [179, 177, 176, 178, 175, 174, 176, 173, 172, 170, 171, 169, 168, 169, 167, 166, 168.6, 164.2],
  },
];

const STOCKS = IS_LIVE_YAHOO ? LIVE_PAYLOAD.stocks : DEMO_STOCKS;

const LIVE_BACKTEST =
  typeof window !== "undefined" &&
  window.HK_BACKTEST_DATA &&
  Array.isArray(window.HK_BACKTEST_DATA.strategies) &&
  window.HK_BACKTEST_DATA.strategies.length > 0
    ? window.HK_BACKTEST_DATA
    : null;

const DEMO_STRATEGIES = [
  {
    id: "momentum",
    name: "趨勢突破 + 北水資金",
    tag: "推薦平衡型",
    winRate: "58.4%",
    netReturn: "+16.8%",
    maxDD: "-8.2%",
    profitFactor: "2.14",
    trades: 24,
    desc: "專攻恒指大中型藍籌股，要求股價企穩 MA20 且連續 5 日有南向資金淨流入，扣費後盈虧比 ≥ 1:2。",
    curve: [100, 101.8, 103.2, 102.1, 104.9, 107.6, 106.2, 109.4, 111.1, 110.3, 114.0, 116.8],
  },
  {
    id: "dividend",
    name: "高息防守 + 回踩均線",
    tag: "穩健收息型",
    winRate: "64.2%",
    netReturn: "+11.4%",
    maxDD: "-4.6%",
    profitFactor: "2.38",
    trades: 14,
    desc: "聚焦電訊、銀行及公用高息股，只於股息率高於歷史中位數及回踩 MA50 時低吸，適合追求極低回撤用戶。",
    curve: [100, 101.1, 102.0, 102.6, 103.5, 104.1, 105.4, 106.2, 107.8, 109.0, 110.2, 111.4],
  },
  {
    id: "etf",
    name: "盈富 ETF 波段擇時",
    tag: "低成本免印花稅",
    winRate: "55.0%",
    netReturn: "+9.7%",
    maxDD: "-6.1%",
    profitFactor: "1.82",
    trades: 18,
    desc: "僅操作 2800.HK，免除香港股票雙邊 0.20% 印花稅，交易摩擦極低，最適合 HK$30,000 以下起步本金。",
    curve: [100, 100.9, 102.4, 100.5, 101.8, 103.6, 104.2, 103.1, 105.8, 107.2, 108.4, 109.7],
  },
];

const HSI_BENCHMARK = LIVE_BACKTEST ? LIVE_BACKTEST.hsiCurve : [100, 98.6, 100.4, 97.9, 99.5, 101.2, 99.8, 102.1, 103.0, 101.5, 104.2, 105.4];
const MONTHS = LIVE_BACKTEST ? LIVE_BACKTEST.months : ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"];
const STRATEGIES = LIVE_BACKTEST ? LIVE_BACKTEST.strategies : DEMO_STRATEGIES;

// App state
const state = {
  filter: "all",
  search: "",
  sortKey: "score",
  sortDir: "desc",
  selectedCode: STOCKS[0] ? STOCKS[0].code : "0700.HK",
  capital: 2000,
  riskPct: 2.0,
  subFee: 2400,
  earned: 0,
  tradesPerYear: 12,
  commPct: 0.03,
  showMA: true,
  colorMode: "intl", // "intl" = green up / red down, "hk" = red up / green down
  selectedStrategyId: LIVE_BACKTEST ? LIVE_BACKTEST.strategies[0].id : "momentum",
};

// Derived HK fees helper (round-trip)
function getRoundTripFeeRate(code, commPct = state.commPct) {
  const isETF = code === "2800.HK" || code === "3033.HK" || code === "2828.HK";
  const stampDuty = isETF ? 0 : 0.20; // HK stocks 0.1% each side, Tracker Fund ETF stamp-duty exempt
  const levies = 0.0057 + 0.0113; // SFC + AFRC + HKEX levies approx round-trip
  const comm = commPct * 2;
  return (stampDuty + levies + comm) / 100;
}

function updateSourceBannerAndKPIs() {
  const pill = document.getElementById("dataSourcePill");
  const pillText = document.getElementById("dataSourceText");
  const allChip = document.querySelector('.filter-bar .chip[data-filter="all"]');
  if (allChip) allChip.textContent = `全部股份 (${STOCKS.length})`;
  const affChip = document.querySelector('.filter-bar .chip[data-filter="affordable"]');
  if (affChip) {
    const affCount = STOCKS.filter((s) => s.price * s.lotSize <= state.capital).length;
    affChip.textContent = `本金買得起 (${affCount})`;
  }

  const strongBuys = STOCKS.filter((s) => s.signal === "strong_buy").length;
  const buys = STOCKS.filter((s) => s.signal === "buy").length;
  const kpiBuyCount = document.getElementById("kpiBuyCount");
  const kpiBuySub = document.getElementById("kpiBuySub");
  if (kpiBuyCount) kpiBuyCount.textContent = `${strongBuys + buys} 隻`;
  if (kpiBuySub) kpiBuySub.innerHTML = `<span>強力買入 ${strongBuys} ｜ 分注買入 ${buys}</span>`;

  if (!IS_LIVE_YAHOO) return;

  if (pill) {
    pill.style.color = "#4ADE80";
    pill.style.background = "rgba(34, 197, 94, 0.12)";
    pill.style.borderColor = "rgba(34, 197, 94, 0.35)";
    pill.title = "數據來自 Yahoo Finance（每日收市/延遲日線），不含港股通北水資金";
  }
  if (pillText) {
    const modeTag = LIVE_PAYLOAD.mode === "smallcap" ? "短線細價股" : "藍籌波段";
    pillText.textContent = `Yahoo · ${modeTag} · ${LIVE_PAYLOAD.updatedAt}`;
  }

  if (LIVE_PAYLOAD.mode === "smallcap") {
    const pageTitle = document.querySelector("#view-dashboard .page-title");
    const pageSub = document.querySelector("#view-dashboard .page-subtitle");
    if (pageTitle) pageTitle.textContent = "港股細價／高彈性股短線起爆雷達（1–5 交易日）";
    if (pageSub) pageSub.textContent = "採用快線 MA5/MA10、RSI(6)、ATR(7) 及成交量異動，並自動計入買賣差價/滑價與「低流動性防伏」濾網。";

    const cSB = document.querySelector('.filter-bar .chip[data-filter="strong_buy"]');
    const cB = document.querySelector('.filter-bar .chip[data-filter="buy"]');
    const cH = document.querySelector('.filter-bar .chip[data-filter="hold"]');
    const cT = document.querySelector('.filter-bar .chip[data-filter="trim"]');
    if (cSB) cSB.textContent = "短線起爆";
    if (cB) cB.textContent = "分注短打";
    if (cH) cH.textContent = "觀察異動";
    if (cT) cT.textContent = "避險/低流動";
  }

  // Update HSI KPI card
  if (LIVE_PAYLOAD.hsi) {
    const h = LIVE_PAYLOAD.hsi;
    const isUp = h.change >= 0;
    const arrow = isUp ? "▲" : "▼";
    const sign = isUp ? "+" : "";
    const label = document.getElementById("kpiHsiLabel");
    const val = document.getElementById("kpiHsiVal");
    const chg = document.getElementById("kpiHsiChange");
    const spark = document.getElementById("kpiHsiSpark");

    if (label) label.textContent = `恒生指數 (${h.lastDate.slice(5)})`;
    if (val) val.textContent = Number(h.price).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    if (chg) {
      chg.className = `mono ${isUp ? "up-text" : "down-text"}`;
      chg.textContent = `${arrow} ${sign}${h.change.toFixed(1)} (${sign}${h.changePct.toFixed(2)}%)`;
    }
    if (spark && Array.isArray(h.sparkline) && h.sparkline.length > 1) {
      const minS = Math.min(...h.sparkline);
      const maxS = Math.max(...h.sparkline);
      const rng = maxS - minS || 1;
      const pts = h.sparkline
        .map((v, i) => {
          const px = (i / (h.sparkline.length - 1)) * 64;
          const py = 16 - ((v - minS) / rng) * 14;
          return `${px.toFixed(1)},${py.toFixed(1)}`;
        })
        .join(" ");
      spark.innerHTML = `<polyline fill="none" stroke="${isUp ? "var(--market-up)" : "var(--market-down)"}" stroke-width="1.8" points="${pts}"></polyline>`;
    }
  }

  // Update 4th KPI card with real Yahoo Finance metrics
  const avgScore = STOCKS.reduce((a, s) => a + s.score, 0) / STOCKS.length;
  const fLabel = document.getElementById("kpiFourthLabel");
  const fTag = document.getElementById("kpiFourthTag");
  const fVal = document.getElementById("kpiFourthVal");
  const fSub1 = document.getElementById("kpiFourthSub1");
  const fSub2 = document.getElementById("kpiFourthSub2");
  if (fLabel) fLabel.textContent = "觀察池平均技術評分";
  if (fTag) fTag.textContent = "Yahoo 免費版";
  if (fVal) {
    fVal.textContent = `${avgScore.toFixed(1)} / 100`;
    fVal.className = "kpi-val accent-text";
  }
  if (fSub1) fSub1.textContent = `涵蓋 ${STOCKS.length} 隻港股`;
  if (fSub2) fSub2.textContent = "含 MA20/RSI/ATR";
}

function enrichStock(stock) {
  const slippagePct = typeof stock.estSlippagePct === "number" ? stock.estSlippagePct : 0;
  const feeRate = getRoundTripFeeRate(stock.code) + slippagePct / 100;
  const grossReturnPct = ((stock.target - stock.price) / stock.price) * 100;
  const netReturnPct = grossReturnPct - feeRate * 100;
  const downsidePct = ((stock.price - stock.stopLoss) / stock.price) * 100;
  const rr = downsidePct > 0 ? netReturnPct / downsidePct : 0;
  const lotCost = stock.price * stock.lotSize;
  return {
    ...stock,
    feeRate,
    slippagePct,
    grossReturnPct,
    netReturnPct,
    downsidePct,
    rr,
    lotCost,
  };
}

function generateOHLC(seedCloses) {
  const candles = [];
  for (let i = 0; i < seedCloses.length; i++) {
    const close = seedCloses[i];
    const prev = i === 0 ? close * 0.992 : seedCloses[i - 1];
    const open = prev + (close - prev) * 0.18;
    const spread = Math.max(Math.abs(close - open), close * 0.011);
    const high = Math.max(open, close) + spread * (0.35 + ((i * 7) % 5) * 0.08);
    const low = Math.min(open, close) - spread * (0.30 + ((i * 11) % 5) * 0.07);
    const vol = Math.round(45 + ((i * 19) % 55) + Math.abs(close - open) / close * 2200);
    candles.push({
      day: `D-${seedCloses.length - 1 - i === 0 ? "今日" : seedCloses.length - 1 - i}`,
      open: +open.toFixed(2),
      high: +high.toFixed(2),
      low: +low.toFixed(2),
      close: +close.toFixed(2),
      vol,
    });
  }
  // MA5 (short smooth visual line representing MA20 proxy on 18-bar view)
  return candles.map((c, idx) => {
    const start = Math.max(0, idx - 4);
    const slice = candles.slice(start, idx + 1);
    const ma = slice.reduce((acc, item) => acc + item.close, 0) / slice.length;
    return { ...c, ma: +ma.toFixed(2) };
  });
}

function formatHKD(n) {
  return "HK$" + Math.round(n).toLocaleString("en-US");
}

function signalBadgeClass(signal) {
  if (signal === "strong_buy") return "badge badge-strong-buy";
  if (signal === "buy") return "badge badge-buy";
  if (signal === "hold") return "badge badge-hold";
  return "badge badge-trim";
}

function scoreColor(score) {
  if (score >= 80) return "#22C55E";
  if (score >= 70) return "#38BDF8";
  if (score >= 55) return "#F59E0B";
  return "#EF4444";
}

function getFilteredSortedStocks() {
  const q = state.search.trim().toLowerCase();
  const list = STOCKS.map(enrichStock).filter((s) => {
    if (state.filter === "affordable") {
      if (s.lotCost > state.capital) return false;
    } else if (state.filter !== "all" && s.signal !== state.filter) {
      return false;
    }
    if (q && !s.code.toLowerCase().includes(q) && !s.name.toLowerCase().includes(q) && !s.sector.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  list.sort((a, b) => {
    const dir = state.sortDir === "asc" ? 1 : -1;
    return (a[state.sortKey] - b[state.sortKey]) * dir;
  });
  return list;
}

function renderTable() {
  const tbody = document.getElementById("stockTableBody");
  const list = getFilteredSortedStocks();
  document.getElementById("tableCount").textContent = `${list.length} 隻港股`;

  if (list.length === 0) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="8">找不到符合條件的港股，請嘗試清空搜尋或切換篩選條件。</td></tr>`;
    return;
  }

  tbody.innerHTML = list
    .map((s) => {
      const selected = s.code === state.selectedCode ? "selected" : "";
      const chgCls = s.changePct >= 0 ? "up-text" : "down-text";
      const chgArrow = s.changePct >= 0 ? "▲" : "▼";
      const chgSign = s.changePct >= 0 ? "+" : "";
      const retCls = s.netReturnPct >= 0 ? "up-text" : "down-text";
      const retSign = s.netReturnPct >= 0 ? "+" : "";

      return `
        <tr class="${selected}" tabindex="0" data-code="${s.code}" aria-selected="${s.code === state.selectedCode}">
          <td>
            <div class="stock-cell">
              <div class="stock-code">${s.code}</div>
              <div class="stock-name">${s.name}<span class="sector-tag">${s.sector}</span></div>
            </div>
          </td>
          <td class="num">
            <div class="mono" style="font-weight:600;">${s.price.toFixed(2)}</div>
            <div class="mono ${chgCls}" style="font-size:11px;">${chgArrow} ${chgSign}${s.changePct.toFixed(2)}%</div>
          </td>
          <td class="num mono">
            <div>${formatHKD(s.lotCost)}</div>
            <div style="font-size:11px; color:var(--color-muted-foreground);">${s.lotSize}股/手</div>
          </td>
          <td class="num">
            <div class="score-cell">
              <div class="score-bar" aria-hidden="true">
                <div class="score-fill" style="width:${s.score}%; background:${scoreColor(s.score)};"></div>
              </div>
              <span class="mono" style="font-weight:600; min-width:24px;">${s.score}</span>
            </div>
          </td>
          <td><span class="${signalBadgeClass(s.signal)}">${s.signalLabel}</span></td>
          <td class="num mono" style="font-size:12px;">${s.entryLow.toFixed(1)}–${s.entryHigh.toFixed(1)}</td>
          <td class="num mono" style="font-size:12px;">
            <span class="up-text">${s.target.toFixed(1)}</span> / <span class="down-text">${s.stopLoss.toFixed(1)}</span>
          </td>
          <td class="num mono ${retCls}" style="font-weight:600;">
            <div>${retSign}${s.netReturnPct.toFixed(1)}%</div>
            <div style="font-size:11px; color:var(--color-muted-foreground);">R:R 1:${s.rr.toFixed(1)}</div>
          </td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll("tr[data-code]").forEach((row) => {
    row.addEventListener("click", () => {
      state.selectedCode = row.dataset.code;
      renderTable();
      renderDetail();
      if (window.innerWidth <= 980) {
        const dp = document.getElementById("detailPanel");
        if (dp) dp.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
    row.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        state.selectedCode = row.dataset.code;
        renderTable();
        renderDetail();
        if (window.innerWidth <= 980) {
          const dp = document.getElementById("detailPanel");
          if (dp) dp.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    });
  });
}

function buildCandlestickSVG(stock, candles) {
  const w = 520;
  const h = 236;
  const padL = 8;
  const padR = 54;
  const padT = 16;
  const padB = 46;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const allLows = candles.map((c) => c.low).concat([stock.stopLoss, stock.entryLow]);
  const allHighs = candles.map((c) => c.high).concat([stock.target, stock.entryHigh]);
  const minP = Math.min(...allLows) * 0.992;
  const maxP = Math.max(...allHighs) * 1.008;
  const rangeP = maxP - minP || 1;
  const maxVol = Math.max(...candles.map((c) => c.vol)) || 1;

  const y = (p) => padT + ((maxP - p) / rangeP) * plotH;
  const stepX = plotW / candles.length;
  const candleW = Math.max(6, Math.min(14, stepX * 0.56));

  // Horizontal grid lines (4)
  let gridSvg = "";
  for (let i = 0; i <= 4; i++) {
    const val = minP + (rangeP * i) / 4;
    const py = y(val);
    gridSvg += `
      <line x1="${padL}" y1="${py.toFixed(1)}" x2="${w - padR}" y2="${py.toFixed(1)}" stroke="#1E293B" stroke-width="1" />
      <text x="${w - padR + 6}" y="${(py + 3).toFixed(1)}" fill="#94A3B8" font-size="10" font-family="Fira Code, monospace">${val.toFixed(val < 30 ? 2 : 1)}</text>
    `;
  }

  // Buy Zone shaded band
  const entryTopY = y(stock.entryHigh);
  const entryBotY = y(stock.entryLow);
  const buyZoneSvg = `
    <rect x="${padL}" y="${Math.min(entryTopY, entryBotY).toFixed(1)}" width="${plotW}" height="${Math.max(4, Math.abs(entryBotY - entryTopY)).toFixed(1)}" fill="rgba(56,189,248,0.12)" />
  `;

  // Target & Stop Loss dashed reference lines with readable pill labels
  const targetY = y(stock.target);
  const stopY = y(stock.stopLoss);
  const tLabelY = Math.max(12, targetY - 4);
  const sLabelY = Math.min(padT + plotH - 3, stopY + 12);
  const refLinesSvg = `
    <line x1="${padL}" y1="${targetY.toFixed(1)}" x2="${w - padR}" y2="${targetY.toFixed(1)}" stroke="var(--market-up)" stroke-width="1.2" stroke-dasharray="4 3" />
    <rect x="${padL + 2}" y="${(tLabelY - 9).toFixed(1)}" width="62" height="12" rx="3" fill="rgba(7,11,25,0.88)" />
    <text x="${padL + 5}" y="${tLabelY.toFixed(1)}" fill="var(--market-up)" font-size="9.5" font-family="Fira Code, monospace">目標 ${stock.target.toFixed(1)}</text>
    <line x1="${padL}" y1="${stopY.toFixed(1)}" x2="${w - padR}" y2="${stopY.toFixed(1)}" stroke="var(--market-down)" stroke-width="1.2" stroke-dasharray="4 3" />
    <rect x="${padL + 2}" y="${(sLabelY - 9).toFixed(1)}" width="62" height="12" rx="3" fill="rgba(7,11,25,0.88)" />
    <text x="${padL + 5}" y="${sLabelY.toFixed(1)}" fill="var(--market-down)" font-size="9.5" font-family="Fira Code, monospace">止蝕 ${stock.stopLoss.toFixed(1)}</text>
  `;

  // Candles & Volume (Accessible: bullish = hollow body with thick stroke, bearish = filled body)
  let candlesSvg = "";
  let maPoints = [];
  candles.forEach((c, i) => {
    const cx = padL + i * stepX + stepX / 2;
    const isUp = c.close >= c.open;
    const color = isUp ? "var(--market-up)" : "var(--market-down)";
    const bodyTop = y(Math.max(c.open, c.close));
    const bodyBot = y(Math.min(c.open, c.close));
    const bodyH = Math.max(2, bodyBot - bodyTop);
    const wickTop = y(c.high);
    const wickBot = y(c.low);
    const volH = (c.vol / maxVol) * 26;
    const volY = h - 10 - volH;

    maPoints.push(`${cx.toFixed(1)},${y(c.ma).toFixed(1)}`);

    candlesSvg += `
      <g class="candle-group" data-idx="${i}">
        <rect x="${(padL + i * stepX).toFixed(1)}" y="${padT}" width="${stepX.toFixed(1)}" height="${h - padT - 10}" fill="transparent" />
        <rect x="${(cx - candleW / 2).toFixed(1)}" y="${volY.toFixed(1)}" width="${candleW.toFixed(1)}" height="${volH.toFixed(1)}" fill="${color}" fill-opacity="0.32" rx="1" />
        <line x1="${cx.toFixed(1)}" y1="${wickTop.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${wickBot.toFixed(1)}" stroke="${color}" stroke-width="1.3" />
        <rect x="${(cx - candleW / 2).toFixed(1)}" y="${bodyTop.toFixed(1)}" width="${candleW.toFixed(1)}" height="${bodyH.toFixed(1)}"
          fill="${isUp ? "#070B19" : color}" stroke="${color}" stroke-width="1.5" rx="1" />
      </g>
    `;
  });

  const maSvg = state.showMA
    ? `<polyline fill="none" stroke="#F59E0B" stroke-width="1.6" points="${maPoints.join(" ")}" />`
    : "";

  return `
    <svg id="candleSvg" viewBox="0 0 ${w} ${h}" width="100%" style="display:block; height:auto;" role="img" aria-label="${stock.name} (${stock.code}) K線與買賣區間圖">
      ${gridSvg}
      ${buyZoneSvg}
      ${refLinesSvg}
      ${candlesSvg}
      ${maSvg}
    </svg>
  `;
}

function renderDetail() {
  const stockRaw = STOCKS.find((s) => s.code === state.selectedCode) || STOCKS[0];
  const s = enrichStock(stockRaw);
  const candles = Array.isArray(s.candles) && s.candles.length > 0 ? s.candles : generateOHLC(s.trendSeed);

  // Position sizing based on user capital & risk%
  const maxRiskHKD = state.capital * (state.riskPct / 100);
  const perShareRisk = Math.max(0.1, s.price - s.stopLoss);
  const rawLots = Math.floor(maxRiskHKD / (perShareRisk * s.lotSize));
  const affordableLots = Math.floor(state.capital / (s.lotCost * (1 + s.feeRate / 2)));
  const recLots = Math.max(0, Math.min(rawLots, affordableLots));
  const entryTotal = recLots * s.lotCost;
  const estFees = entryTotal * s.feeRate;
  const estNetProfit = recLots > 0 ? recLots * s.lotSize * (s.target - s.price) - estFees : 0;
  const estMaxLoss = recLots > 0 ? recLots * s.lotSize * (s.price - s.stopLoss) + estFees : 0;
  const feeCoverPct = state.subFee > 0 ? (estNetProfit / state.subFee) * 100 : 0;

  const chgCls = s.changePct >= 0 ? "up-text" : "down-text";
  const chgSign = s.changePct >= 0 ? "+" : "";
  const container = document.getElementById("detailContent");

  container.innerHTML = `
    <div class="detail-header">
      <div>
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <h2 style="margin:0; font-size:18px; font-weight:700;">${s.name}</h2>
          <span class="mono" style="font-size:13px; color:var(--color-muted-foreground);">${s.code}</span>
          <span class="${signalBadgeClass(s.signal)}">${s.signalLabel}</span>
        </div>
        <div style="font-size:12px; color:var(--color-muted-foreground); margin-top:4px;">
          ${s.sector} ｜ 每手 ${s.lotSize} 股（${formatHKD(s.lotCost)}）｜ 建議週期：${s.horizon}${
            IS_LIVE_YAHOO && s.rsi14 !== undefined
              ? ` ｜ <span class="mono">${s.rsiLabel || "RSI(14)"} ${s.rsi14} · ATR ${s.atrPct}%</span>`
              : ""
          }${
            IS_LIVE_YAHOO && s.avgTurnoverM !== undefined
              ? ` ｜ <span class="mono">均成交 HK$${s.avgTurnoverM}M</span>`
              : ""
          }
        </div>
      </div>
      <div class="detail-price-block">
        <div class="detail-price">HK$${s.price.toFixed(2)}</div>
        <div class="mono ${chgCls}" style="font-size:12px;">${chgSign}${s.changePct.toFixed(2)}%</div>
      </div>
    </div>

    <div class="chart-controls" style="margin-top:12px;">
      <div class="legend-row">
        <span class="legend-item"><span class="swatch" style="background:rgba(56,189,248,0.6); height:8px;"></span>買入區間</span>
        <span class="legend-item"><span class="swatch" style="background:#F59E0B;"></span>短期均線</span>
        <span class="legend-item">空心陽燭 / 實心陰燭</span>
      </div>
      <button id="toggleMaBtn" class="chip ${state.showMA ? "active" : ""}" style="height:26px; font-size:11px; padding:0 9px;" type="button">
        均線 ${state.showMA ? "開" : "關"}
      </button>
    </div>

    <div class="chart-box">
      <div id="chartTooltip" class="chart-tooltip"></div>
      ${buildCandlestickSVG(s, candles)}
    </div>

    <div class="plan-grid">
      <div class="plan-box">
        <div class="plan-label">幾時買（建議區間）</div>
        <div class="plan-val accent-text">${s.entryLow.toFixed(1)}–${s.entryHigh.toFixed(1)}</div>
      </div>
      <div class="plan-box">
        <div class="plan-label">幾時賣（目標價）</div>
        <div class="plan-val up-text">${s.target.toFixed(1)} (+${s.netReturnPct.toFixed(1)}%淨)</div>
      </div>
      <div class="plan-box">
        <div class="plan-label">防守線（止蝕價）</div>
        <div class="plan-val down-text">${s.stopLoss.toFixed(1)} (-${s.downsidePct.toFixed(1)}%)</div>
      </div>
    </div>

    <div class="factors-list">
      ${[
        [IS_LIVE_YAHOO && LIVE_PAYLOAD.mode === "smallcap" ? "短線突破動能" : "技術趨勢", s.factors.trend],
        [IS_LIVE_YAHOO ? (LIVE_PAYLOAD.mode === "smallcap" ? "放量異動" : "量價動能") : "南向北水資金", s.factors.southbound],
        [IS_LIVE_YAHOO ? `${s.rsiLabel || "RSI"} 位置` : "估值與股息", s.factors.valuation],
        [IS_LIVE_YAHOO && LIVE_PAYLOAD.mode === "smallcap" ? "流動性防伏" : "波動安全度", s.factors.risk],
      ]
        .map(
          ([label, val]) => `
        <div class="factor-row">
          <span style="color:var(--color-muted-foreground);">${label}</span>
          <div class="factor-track"><div class="factor-fill" style="width:${val}%; background:${scoreColor(val)};"></div></div>
          <span class="mono" style="text-align:right; font-weight:600;">${val}</span>
        </div>`
        )
        .join("")}
    </div>

    <div class="thesis-box">${s.thesis}</div>

    <div class="sizing-box">
      <div class="sizing-head">
        <span>智能倉位試算（以本金 ${formatHKD(state.capital)} / 風險 ${state.riskPct}%）</span>
        <div style="display:flex; align-items:center; gap:8px;">
          <span class="mono" style="font-size:11px; color:var(--color-muted-foreground);">總摩擦 ${(s.feeRate * 100).toFixed(2)}%${s.slippagePct ? `（含滑價 ${s.slippagePct.toFixed(2)}%）` : ""}</span>
          <button id="quickAddPosBtn" class="btn-quick-add" type="button">下單模擬</button>
        </div>
      </div>
      <div class="sizing-grid">
        <div class="sizing-stat">
          <div class="sizing-stat-label">建議買入整手數</div>
          <div class="sizing-stat-val accent-text">${recLots > 0 ? `${recLots} 手（${recLots * s.lotSize} 股）` : "門檻過高（0 手）"}</div>
        </div>
        <div class="sizing-stat">
          <div class="sizing-stat-label">投入資金（不含費）</div>
          <div class="sizing-stat-val">${formatHKD(entryTotal)}</div>
        </div>
        <div class="sizing-stat">
          <div class="sizing-stat-label">達標淨利 / 佔年費</div>
          <div class="sizing-stat-val up-text">${formatHKD(estNetProfit)} <span style="font-size:11px;">(${feeCoverPct.toFixed(0)}%)</span></div>
        </div>
        <div class="sizing-stat">
          <div class="sizing-stat-label">觸及止蝕最大虧損</div>
          <div class="sizing-stat-val down-text">-${formatHKD(estMaxLoss)}</div>
        </div>
      </div>
      ${
        s.code === "2800.HK"
          ? `<div style="font-size:11px; color:#4ADE80; margin-top:7px;">提示：盈富基金免除雙邊 0.20% 香港股票印花稅，摩擦成本遠低於個股。</div>`
          : recLots === 0
          ? `<div style="font-size:11px; color:#FCD34D; margin-top:7px;">提示：此股單手風險或入場費超出你設定的本金／單筆風險上限，可調高本金或改看 2800.HK / 0941.HK。</div>`
          : ""
      }
    </div>

    <details class="ohlc-details">
      <summary>無障礙文字數據表（最近 6 日模擬 OHLC）</summary>
      <table class="data-table" style="min-width:100%; margin-top:6px;">
        <thead>
          <tr><th>時段</th><th class="num">開</th><th class="num">高</th><th class="num">低</th><th class="num">收</th><th class="num">成交</th></tr>
        </thead>
        <tbody>
          ${candles
            .slice(-6)
            .reverse()
            .map(
              (c) => `<tr><td class="mono">${c.day}</td><td class="num mono">${c.open}</td><td class="num mono">${c.high}</td><td class="num mono">${c.low}</td><td class="num mono">${c.close}</td><td class="num mono">${c.vol}M</td></tr>`
            )
            .join("")}
        </tbody>
      </table>
    </details>
  `;

  document.getElementById("toggleMaBtn").addEventListener("click", () => {
    state.showMA = !state.showMA;
    renderDetail();
  });

  const quickAddBtn = document.getElementById("quickAddPosBtn");
  if (quickAddBtn) {
    quickAddBtn.addEventListener("click", () => {
      switchView("positions");
      setOrderSide("buy");
      const codeSel = document.getElementById("ordCode");
      if (codeSel) {
        codeSel.value = s.code;
        syncOrderStockFields(true);
        document.getElementById("ordLots").value = Math.max(1, recLots);
        document.getElementById("ordTarget").value = s.target.toFixed(2);
        document.getElementById("ordStop").value = s.stopLoss.toFixed(2);
        updateOrderPreview();
      }
    });
  }

  // Hover tooltip on candlestick bars
  const tooltip = document.getElementById("chartTooltip");
  document.querySelectorAll("#candleSvg .candle-group").forEach((g) => {
    g.addEventListener("mouseenter", () => {
      const c = candles[Number(g.dataset.idx)];
      tooltip.innerHTML = `${c.day}<br>O:${c.open} H:${c.high}<br>L:${c.low} C:${c.close}<br>Vol:${c.vol}M`;
      tooltip.classList.add("show");
    });
    g.addEventListener("mouseleave", () => {
      tooltip.classList.remove("show");
    });
  });
}

function updateGoalMetrics() {
  const pct = state.subFee > 0 ? Math.min(100, (state.earned / state.subFee) * 100) : 0;
  const rawPct = state.subFee > 0 ? (state.earned / state.subFee) * 100 : 0;
  const remaining = Math.max(0, state.subFee - state.earned);

  document.getElementById("sidebarGoalPct").textContent = `${rawPct.toFixed(1)}%`;
  document.getElementById("sidebarGoalText").textContent = `${formatHKD(state.earned)} / ${state.subFee.toLocaleString("en-US")}`;
  document.getElementById("sidebarGoalBar").style.width = `${pct}%`;
  document.getElementById("sidebarGoalNote").textContent =
    remaining === 0
      ? "已達成今年訂閱費回本目標（模擬數據）。"
      : `距離目標尚差 ${formatHKD(remaining)}，以扣費後模擬淨利計算。`;

  document.getElementById("kpiFeeRate").textContent = `${rawPct.toFixed(1)}% →`;
  document.getElementById("kpiFeeProgress").textContent = formatHKD(state.earned);
  document.getElementById("kpiFeeTarget").textContent = `目標年費：${formatHKD(state.subFee)}`;
  document.querySelector("#kpiFeeTarget + span").textContent = remaining === 0 ? "已回本" : `差額 ${formatHKD(remaining)}`;
}

function openBuySignalsModal() {
  const backdrop = document.getElementById("buyModalBackdrop");
  const tbody = document.getElementById("buyModalBody");
  const sub = document.getElementById("buyModalSub");
  if (!backdrop || !tbody) return;

  const buys = STOCKS.map(enrichStock)
    .filter((s) => s.signal === "strong_buy" || s.signal === "buy")
    .sort((a, b) => b.score - a.score);

  const fitCount = buys.filter((s) => s.lotCost <= state.capital).length;
  if (sub) {
    sub.textContent = `目前共 ${buys.length} 隻買入訊號，其中 ${fitCount} 隻每手入場費 ≤ 你嘅本金 ${formatHKD(state.capital)}。`;
  }

  if (buys.length === 0) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="8">今日暫無符合條件之可執行買入訊號，建議觀望。</td></tr>`;
  } else {
    tbody.innerHTML = buys
      .map((s) => {
        const canAfford = s.lotCost <= state.capital;
        const retCls = s.netReturnPct >= 0 ? "up-text" : "down-text";
        const retSign = s.netReturnPct >= 0 ? "+" : "";
        return `
          <tr>
            <td>
              <div class="stock-cell">
                <div class="stock-code">${s.code}</div>
                <div class="stock-name">${s.name}</div>
              </div>
            </td>
            <td class="num mono">${s.price.toFixed(2)}</td>
            <td class="num mono">
              <div>${formatHKD(s.lotCost)}</div>
              <span class="fit-tag ${canAfford ? "fit-ok" : "fit-no"}">${canAfford ? "本金足夠" : "超出本金"}</span>
            </td>
            <td><span class="${signalBadgeClass(s.signal)}">${s.signalLabel}</span> <span class="mono" style="font-size:11px; margin-left:4px;">${s.score}</span></td>
            <td class="num mono" style="font-size:12px;">${s.entryLow.toFixed(1)}–${s.entryHigh.toFixed(1)}</td>
            <td class="num mono" style="font-size:12px;"><span class="up-text">${s.target.toFixed(1)}</span> / <span class="down-text">${s.stopLoss.toFixed(1)}</span></td>
            <td class="num mono ${retCls}" style="font-weight:600;">${retSign}${s.netReturnPct.toFixed(1)}%</td>
            <td class="num"><button class="btn-quick-add" data-pick-code="${s.code}" type="button">查看 K 線</button></td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("[data-pick-code]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedCode = btn.dataset.pickCode;
        backdrop.hidden = true;
        switchView("dashboard");
        renderTable();
        renderDetail();
      });
    });
  }

  backdrop.hidden = false;
}

function closeBuySignalsModal() {
  const backdrop = document.getElementById("buyModalBackdrop");
  if (backdrop) backdrop.hidden = true;
}

function updateBreakevenView() {
  const roundTripPct = 0.20 + 0.0057 + 0.0113 + state.commPct * 2;
  // Assume average position per trade is 35% of capital
  const avgPos = state.capital * 0.35;
  const annualFees = avgPos * (roundTripPct / 100) * state.tradesPerYear;
  const requiredNetPct = state.capital > 0 ? (state.subFee / state.capital) * 100 : 0;
  const requiredGrossPct = state.capital > 0 ? ((state.subFee + annualFees) / state.capital) * 100 : 0;
  const pct = state.subFee > 0 ? Math.min(100, (state.earned / state.subFee) * 100) : 0;
  const rawPct = state.subFee > 0 ? (state.earned / state.subFee) * 100 : 0;
  const avgNeed = state.tradesPerYear > 0 ? state.subFee / state.tradesPerYear : 0;

  document.getElementById("beSubFeeHint").textContent = `${formatHKD(state.subFee / 12)} / 月`;
  document.getElementById("beEarnedPct").textContent = `${rawPct.toFixed(1)}%`;
  document.getElementById("beTradesVal").textContent = `${state.tradesPerYear} 次`;
  document.getElementById("beCommHint").textContent = `${state.commPct.toFixed(2)}%（雙邊 ${(state.commPct * 2).toFixed(2)}%）`;
  document.getElementById("beRoundTripCost").textContent = `${roundTripPct.toFixed(3)}%`;
  document.getElementById("beRequiredNetPct").textContent = `${requiredNetPct.toFixed(2)}%`;
  document.getElementById("beRequiredGrossPct").textContent = `${requiredGrossPct.toFixed(2)}%`;
  document.getElementById("beProgressLabel").textContent = `${formatHKD(state.earned)} / ${formatHKD(state.subFee)} (${rawPct.toFixed(1)}%)`;
  document.getElementById("beProgressBar").style.width = `${pct}%`;
  document.getElementById("beAnnualFees").textContent = formatHKD(annualFees);
  document.getElementById("beAvgTradeNeed").textContent = formatHKD(avgNeed);

  const diffEl = document.getElementById("beDifficulty");
  if (requiredGrossPct <= 5) {
    diffEl.textContent = "合理可行";
    diffEl.className = "sizing-stat-val up-text";
  } else if (requiredGrossPct <= 10) {
    diffEl.textContent = "具挑戰性";
    diffEl.className = "sizing-stat-val warn-text";
  } else {
    diffEl.textContent = "壓力偏高";
    diffEl.className = "sizing-stat-val down-text";
  }
}

function renderBacktest() {
  const cardsEl = document.getElementById("strategyCards");
  cardsEl.innerHTML = STRATEGIES.map((st) => {
    const active = st.id === state.selectedStrategyId ? "active" : "";
    return `
      <div class="strategy-card ${active}" role="button" tabindex="0" data-st-id="${st.id}">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <strong style="font-size:15px;">${st.name}</strong>
          <span class="badge badge-buy">${st.tag}</span>
        </div>
        <p style="font-size:12px; color:var(--color-muted-foreground); margin:8px 0 0; line-height:1.5;">${st.desc}</p>
        <div class="strategy-metrics">
          <div class="sizing-stat">
            <div class="sizing-stat-label">扣費後年回報</div>
            <div class="sizing-stat-val up-text">${st.netReturn}</div>
          </div>
          <div class="sizing-stat">
            <div class="sizing-stat-label">勝率 / 盈虧因子</div>
            <div class="sizing-stat-val">${st.winRate} / ${st.profitFactor}</div>
          </div>
          <div class="sizing-stat">
            <div class="sizing-stat-label">最大回撤</div>
            <div class="sizing-stat-val down-text">${st.maxDD}</div>
          </div>
          <div class="sizing-stat">
            <div class="sizing-stat-label">全年交易次數</div>
            <div class="sizing-stat-val">${st.trades} 次</div>
          </div>
        </div>
      </div>
    `;
  }).join("");

  cardsEl.querySelectorAll(".strategy-card").forEach((card) => {
    card.addEventListener("click", () => {
      state.selectedStrategyId = card.dataset.stId;
      renderBacktest();
    });
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        state.selectedStrategyId = card.dataset.stId;
        renderBacktest();
      }
    });
  });

  const activeSt = STRATEGIES.find((x) => x.id === state.selectedStrategyId) || STRATEGIES[0];
  const btHead = document.querySelector("#view-backtest .page-subtitle");
  if (btHead && LIVE_BACKTEST) {
    btHead.textContent = `已接駁 Yahoo Finance 過去 1 年真實日線數據（更新於 ${LIVE_BACKTEST.updatedAt}），已扣除雙邊印花稅（ETF 免稅）、徵費、佣金及滑價。`;
  }
  document.getElementById("btChartTitle").textContent = `${activeSt.name} vs 恒生指數基準（${LIVE_BACKTEST ? "1年真實回測淨值" : "模擬淨值"}，基點 100）`;

  const w = 780;
  const h = 250;
  const padL = 46;
  const padR = 24;
  const padT = 20;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const allVals = activeSt.curve.concat(HSI_BENCHMARK);
  const minV = Math.floor(Math.min(...allVals) - 2);
  const maxV = Math.ceil(Math.max(...allVals) + 2);
  const x = (i) => padL + (i / (MONTHS.length - 1)) * plotW;
  const y = (v) => padT + ((maxV - v) / (maxV - minV)) * plotH;

  let grid = "";
  for (let i = 0; i <= 4; i++) {
    const val = minV + ((maxV - minV) * i) / 4;
    const py = y(val);
    grid += `
      <line x1="${padL}" y1="${py.toFixed(1)}" x2="${w - padR}" y2="${py.toFixed(1)}" stroke="#1E293B" stroke-width="1" />
      <text x="${padL - 8}" y="${(py + 3).toFixed(1)}" text-anchor="end" fill="#94A3B8" font-size="11" font-family="Fira Code, monospace">${val.toFixed(0)}</text>
    `;
  }

  const xLabels = MONTHS.map((m, i) => `<text x="${x(i).toFixed(1)}" y="${h - 10}" text-anchor="middle" fill="#94A3B8" font-size="11">${m}</text>`).join("");
  const stratPts = activeSt.curve.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const benchPts = HSI_BENCHMARK.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const areaPts = `${x(0).toFixed(1)},${(padT + plotH).toFixed(1)} ${stratPts} ${x(MONTHS.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)}`;

  document.getElementById("equityChartWrap").innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" width="100%" style="display:block; height:auto;" role="img" aria-label="策略模擬淨值曲線對比">
      ${grid}
      ${xLabels}
      <polygon points="${areaPts}" fill="rgba(34,197,94,0.12)" />
      <polyline fill="none" stroke="#94A3B8" stroke-width="2" stroke-dasharray="6 4" points="${benchPts}" />
      <polyline fill="none" stroke="#22C55E" stroke-width="2.5" points="${stratPts}" />
      ${activeSt.curve.map((v, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3" fill="#22C55E" />`).join("")}
      <text x="${x(MONTHS.length - 1).toFixed(1)}" y="${(y(activeSt.curve[11]) - 8).toFixed(1)}" text-anchor="end" fill="#4ADE80" font-size="11" font-family="Fira Code, monospace">${activeSt.curve[11].toFixed(1)}</text>
      <text x="${x(MONTHS.length - 1).toFixed(1)}" y="${(y(HSI_BENCHMARK[11]) + 15).toFixed(1)}" text-anchor="end" fill="#CBD5E1" font-size="11" font-family="Fira Code, monospace">${HSI_BENCHMARK[11].toFixed(1)}</text>
    </svg>
  `;
}

// === SIMULATED BROKERAGE ACCOUNT (localStorage) ===
const ACCT_STORAGE_KEY = "hsi_pulse_account_v1";
let orderSide = "buy";

function defaultAccount() {
  return {
    cash: 2000,
    realizedPnl: 0,
    totalFees: 0,
    holdings: [],
    ledger: [
      {
        time: new Date().toLocaleString("zh-HK", { hour12: false }),
        action: "DEPOSIT",
        code: "CASH",
        note: "初始模擬本金",
        price: 0,
        shares: 0,
        fees: 0,
        cashDelta: 2000,
        realizedPnl: null,
      },
    ],
  };
}

function loadAccount() {
  try {
    const raw = localStorage.getItem(ACCT_STORAGE_KEY);
    if (!raw) return defaultAccount();
    const parsed = JSON.parse(raw);
    if (typeof parsed.cash !== "number" || !Array.isArray(parsed.holdings)) return defaultAccount();
    return parsed;
  } catch {
    return defaultAccount();
  }
}

// === SUPABASE CLOUD SYNC (zero-dependency REST fetch) ===
const SB_CFG_KEY = "hsi_pulse_supabase_cfg_v1";

function loadSbConfig() {
  try {
    const raw = localStorage.getItem(SB_CFG_KEY);
    if (!raw) return { url: "", key: "", syncKey: "" };
    const p = JSON.parse(raw);
    return {
      url: String(p.url || "").trim().replace(/\/+$/, ""),
      key: String(p.key || "").trim(),
      syncKey: String(p.syncKey || "").trim(),
    };
  } catch {
    return { url: "", key: "", syncKey: "" };
  }
}

function saveSbConfig(cfg) {
  localStorage.setItem(SB_CFG_KEY, JSON.stringify(cfg));
}

function isSbConfigured(cfg = loadSbConfig()) {
  return Boolean(cfg.url && cfg.key && cfg.syncKey && cfg.syncKey.length >= 8);
}

function setSyncUI(status, text) {
  const dot = document.getElementById("cloudSyncDot");
  const label = document.getElementById("cloudSyncLabel");
  const box = document.getElementById("syncStatusBox");
  if (dot) dot.className = `sync-dot ${status}`;
  if (label) {
    label.textContent =
      status === "online" ? "已同步" : status === "syncing" ? "同步中…" : status === "error" ? "同步失敗" : "雲端同步";
  }
  if (box && text) box.textContent = text;
}

async function sbPushAccount(silent = false) {
  const cfg = loadSbConfig();
  if (!isSbConfigured(cfg)) return false;
  if (!silent) setSyncUI("syncing", "正在上傳戶口數據到 Supabase…");
  try {
    const resp = await fetch(`${cfg.url}/rest/v1/hsi_pulse_accounts?on_conflict=sync_key`, {
      method: "POST",
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({
        sync_key: cfg.syncKey,
        account_data: account,
        updated_at: new Date().toISOString(),
      }),
    });
    if (!resp.ok) {
      const errTxt = await resp.text();
      throw new Error(`HTTP ${resp.status}: ${errTxt.slice(0, 140)}`);
    }
    const t = new Date().toLocaleTimeString("zh-HK", { hour12: false });
    setSyncUI("online", `已成功上傳至雲端（${t}）！手機打開並撳拉取即可同步。`);
    return true;
  } catch (err) {
    setSyncUI("error", `上傳失敗：${err.message}`);
    return false;
  }
}

async function sbPullAccount() {
  const cfg = loadSbConfig();
  if (!isSbConfigured(cfg)) {
    setSyncUI("offline", "請填齊 Project URL、Anon Key 及最少 8 字 Sync Key。");
    return false;
  }
  setSyncUI("syncing", "正在從 Supabase 拉取最新戶口紀錄…");
  try {
    const q = encodeURIComponent(cfg.syncKey);
    const resp = await fetch(
      `${cfg.url}/rest/v1/hsi_pulse_accounts?sync_key=eq.${q}&select=account_data,updated_at`,
      {
        headers: {
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
        },
      }
    );
    if (!resp.ok) {
      const errTxt = await resp.text();
      throw new Error(`HTTP ${resp.status}: ${errTxt.slice(0, 140)}`);
    }
    const rows = await resp.json();
    if (!Array.isArray(rows) || rows.length === 0) {
      // 雲端仲未有呢個 sync_key 嘅紀錄，自動幫佢建立並上傳本機戶口！
      setSyncUI("syncing", "雲端暫無紀錄，正在首次上傳你目前嘅模擬戶口…");
      return await sbPushAccount(true);
    }
    const remote = rows[0].account_data;
    if (remote && typeof remote.cash === "number" && Array.isArray(remote.holdings)) {
      account = remote;
      localStorage.setItem(ACCT_STORAGE_KEY, JSON.stringify(account));
      syncAccountToGlobalGoal();
      renderPositions();
      syncOrderStockFields(false);
      const t = new Date(rows[0].updated_at || Date.now()).toLocaleString("zh-HK", { hour12: false });
      setSyncUI("online", `已同步雲端紀錄（更新於 ${t}）！現金 ${formatHKD2(account.cash)}，持倉 ${account.holdings.length} 隻。`);
      return true;
    }
    setSyncUI("error", "雲端資料格式不正確。");
    return false;
  } catch (err) {
    setSyncUI("error", `拉取失敗：${err.message}`);
    return false;
  }
}

function saveAccount() {
  try {
    localStorage.setItem(ACCT_STORAGE_KEY, JSON.stringify(account));
  } catch {
    // ignore storage quota errors
  }
  // 若經由 start_server.bat (localhost:8787) 開啟，自動即時同步至 data/holdings.json
  if (typeof window !== "undefined" && window.location && window.location.protocol.startsWith("http")) {
    fetch("/api/holdings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ holdings: account.holdings }),
    }).catch(() => {});
  }
  // 若已設定 Supabase 雲端同步，自動背景上傳
  if (isSbConfigured()) {
    sbPushAccount(true);
  }
}

let account = loadAccount();

function formatHKD2(n) {
  return "HK$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function calcOneSideFees(code, principal) {
  if (principal <= 0) return { stamp: 0, levies: 0, comm: 0, total: 0 };
  const isETF = code === "2800.HK" || code === "3033.HK" || code === "2828.HK";
  // HKEX Stamp duty: 0.1% per side, rounded up to nearest HK$1 for stocks (exempt for Tracker Fund ETF)
  const stamp = isETF ? 0 : Math.ceil(principal * 0.001);
  // SFC + AFRC + HKEX levies approx 0.0085% per side
  const levies = +(principal * 0.000085).toFixed(2);
  const comm = +(principal * (state.commPct / 100)).toFixed(2);
  const total = +(stamp + levies + comm).toFixed(2);
  return { stamp, levies, comm, total };
}

function setOrderSide(side) {
  orderSide = side;
  const buyBtn = document.getElementById("sideBuyBtn");
  const sellBtn = document.getElementById("sideSellBtn");
  const submitBtn = document.getElementById("ordSubmitBtn");
  const protRow = document.getElementById("ordProtectRow");
  const totalLabel = document.getElementById("prevTotalLabel");
  if (buyBtn) buyBtn.classList.toggle("active", side === "buy");
  if (sellBtn) sellBtn.classList.toggle("active", side === "sell");
  if (submitBtn) {
    submitBtn.className = side === "buy" ? "btn-order-buy" : "btn-order-sell";
    submitBtn.textContent = side === "buy" ? "確認買入下單" : "確認賣出平倉";
  }
  if (protRow) protRow.style.display = side === "buy" ? "grid" : "none";
  if (totalLabel) totalLabel.textContent = side === "buy" ? "預計總扣款" : "預計實收淨額";
  hideOrderMsg();
  updateOrderPreview();
}

function hideOrderMsg() {
  const errEl = document.getElementById("ordError");
  const okEl = document.getElementById("ordFeedback");
  if (errEl) errEl.hidden = true;
  if (okEl) okEl.hidden = true;
}

function showOrderError(msg) {
  const errEl = document.getElementById("ordError");
  const okEl = document.getElementById("ordFeedback");
  if (okEl) okEl.hidden = true;
  if (errEl) {
    errEl.textContent = msg;
    errEl.hidden = false;
  }
}

function showOrderOk(msg) {
  const errEl = document.getElementById("ordError");
  const okEl = document.getElementById("ordFeedback");
  if (errEl) errEl.hidden = true;
  if (okEl) {
    okEl.textContent = msg;
    okEl.hidden = false;
  }
}

function populatePositionSelect() {
  const sel = document.getElementById("ordCode");
  if (!sel) return;
  sel.innerHTML = STOCKS.map(
    (s) => `<option value="${s.code}">${s.code} ${s.name}（現價 ${s.price.toFixed(2)}｜${s.lotSize}股/手）</option>`
  ).join("");
  syncOrderStockFields(true);
}

function syncOrderStockFields(resetPrice = false) {
  const sel = document.getElementById("ordCode");
  if (!sel) return;
  const s = STOCKS.find((x) => x.code === sel.value);
  if (!s) return;
  const lotHint = document.getElementById("ordLotHint");
  const ordType = document.getElementById("ordType")?.value || "market";
  const priceInput = document.getElementById("ordPrice");
  const held = account.holdings.find((h) => h.code === s.code);
  if (lotHint) {
    const heldLots = held ? Math.floor(held.shares / s.lotSize) : 0;
    lotHint.textContent = `每手 ${s.lotSize} 股｜持有 ${heldLots} 手`;
  }
  if (priceInput && (resetPrice || ordType === "market")) {
    priceInput.value = s.price.toFixed(s.price < 5 ? 3 : 2);
    priceInput.readOnly = ordType === "market";
  }
  updateOrderPreview();
}

function updateOrderPreview() {
  const code = document.getElementById("ordCode")?.value;
  const s = STOCKS.find((x) => x.code === code);
  if (!s) return;
  const lots = Math.max(0, Math.floor(Number(document.getElementById("ordLots")?.value) || 0));
  const price = Number(document.getElementById("ordPrice")?.value) || s.price;
  const shares = lots * s.lotSize;
  const principal = shares * price;
  const fees = calcOneSideFees(code, principal);

  const sharesHint = document.getElementById("ordSharesHint");
  if (sharesHint) sharesHint.textContent = `${shares.toLocaleString()} 股`;

  document.getElementById("prevPrincipal").textContent = formatHKD2(principal);
  document.getElementById("prevStamp").textContent = (code === "2800.HK" || code === "3033.HK" || code === "2828.HK") ? "免印花稅" : formatHKD2(fees.stamp);
  document.getElementById("prevLevies").textContent = formatHKD2(fees.levies);
  document.getElementById("prevCommLabel").textContent = `經紀佣金 (${state.commPct.toFixed(2)}%)`;
  document.getElementById("prevComm").textContent = formatHKD2(fees.comm);

  const totalEl = document.getElementById("prevTotal");
  const cashAfterEl = document.getElementById("prevCashAfter");
  if (orderSide === "buy") {
    const totalOut = principal + fees.total;
    const afterCash = account.cash - totalOut;
    totalEl.textContent = formatHKD2(totalOut);
    totalEl.className = totalOut > account.cash ? "down-text" : "accent-text";
    if (cashAfterEl) {
      if (afterCash < 0) {
        cashAfterEl.textContent = `不足 ${formatHKD2(Math.abs(afterCash))}`;
        cashAfterEl.className = "mono down-text";
      } else {
        cashAfterEl.textContent = formatHKD2(afterCash);
        cashAfterEl.className = "mono up-text";
      }
    }
  } else {
    const netIn = Math.max(0, principal - fees.total);
    const afterCash = account.cash + netIn;
    totalEl.textContent = formatHKD2(netIn);
    totalEl.className = "up-text";
    if (cashAfterEl) {
      cashAfterEl.textContent = formatHKD2(afterCash);
      cashAfterEl.className = "mono up-text";
    }
  }
}

function handleOrderSubmit(e) {
  e.preventDefault();
  hideOrderMsg();
  const code = document.getElementById("ordCode").value;
  const s = STOCKS.find((x) => x.code === code);
  if (!s) return;

  const lots = Math.floor(Number(document.getElementById("ordLots").value) || 0);
  const price = Number(document.getElementById("ordPrice").value) || 0;
  if (lots < 1 || price <= 0) {
    showOrderError("請輸入有效嘅整手數（≥ 1）同成交價。");
    return;
  }

  const shares = lots * s.lotSize;
  const principal = shares * price;
  const fees = calcOneSideFees(code, principal);
  const nowStr = new Date().toLocaleString("zh-HK", { hour12: false });

  if (orderSide === "buy") {
    const totalCost = principal + fees.total;
    if (totalCost > account.cash) {
      showOrderError(`可用現金不足！需要 ${formatHKD2(totalCost)}，目前現金只有 ${formatHKD2(account.cash)}（可按上方「＋ 入金」）。`);
      return;
    }
    const targetVal = Number(document.getElementById("ordTarget").value) || s.target;
    const stopVal = Number(document.getElementById("ordStop").value) || s.stopLoss;

    account.cash = +(account.cash - totalCost).toFixed(2);
    account.totalFees = +(account.totalFees + fees.total).toFixed(2);

    const existing = account.holdings.find((h) => h.code === code);
    if (existing) {
      const oldCost = existing.avgCost * existing.shares;
      existing.shares += shares;
      existing.avgCost = +((oldCost + totalCost) / existing.shares).toFixed(4);
      existing.target = targetVal;
      existing.stop = stopVal;
    } else {
      account.holdings.unshift({
        code,
        name: s.name,
        lotSize: s.lotSize,
        shares,
        avgCost: +(totalCost / shares).toFixed(4), // 含買入稅費攤分成本
        target: targetVal,
        stop: stopVal,
      });
    }

    account.ledger.unshift({
      time: nowStr,
      action: "BUY",
      code,
      note: s.name,
      price,
      shares,
      fees: fees.total,
      cashDelta: -totalCost,
      realizedPnl: null,
    });

    showOrderOk(`已模擬買入 ${code} ${s.name} ${lots} 手（${shares} 股）@${price.toFixed(2)}，扣款 ${formatHKD2(totalCost)}（含稅費 ${formatHKD2(fees.total)}）。`);
  } else {
    const existingIdx = account.holdings.findIndex((h) => h.code === code);
    if (existingIdx === -1) {
      showOrderError(`你目前冇持有 ${code} ${s.name}，無法賣出。`);
      return;
    }
    const existing = account.holdings[existingIdx];
    if (shares > existing.shares) {
      showOrderError(`持倉不足！最多只可賣出 ${Math.floor(existing.shares / s.lotSize)} 手（${existing.shares} 股）。`);
      return;
    }

    const netProceeds = principal - fees.total;
    const costPortion = existing.avgCost * shares;
    const realized = +(netProceeds - costPortion).toFixed(2);

    account.cash = +(account.cash + netProceeds).toFixed(2);
    account.totalFees = +(account.totalFees + fees.total).toFixed(2);
    account.realizedPnl = +(account.realizedPnl + realized).toFixed(2);

    existing.shares -= shares;
    if (existing.shares <= 0) {
      account.holdings.splice(existingIdx, 1);
    }

    account.ledger.unshift({
      time: nowStr,
      action: "SELL",
      code,
      note: s.name,
      price,
      shares,
      fees: fees.total,
      cashDelta: netProceeds,
      realizedPnl: realized,
    });

    const sign = realized >= 0 ? "+" : "";
    showOrderOk(`已模擬賣出 ${code} ${s.name} ${lots} 手 @${price.toFixed(2)}，實收 ${formatHKD2(netProceeds)}，已實現淨盈虧 ${sign}${formatHKD2(realized)}！`);
  }

  saveAccount();
  syncAccountToGlobalGoal();
  renderPositions();
  syncOrderStockFields(false);
}

function syncAccountToGlobalGoal() {
  state.earned = Math.max(0, Math.round(account.realizedPnl));
  const beEarned = document.getElementById("beEarned");
  if (beEarned) beEarned.value = state.earned;
  updateGoalMetrics();
  updateBreakevenView();
}

function switchView(target) {
  document.querySelectorAll(".nav-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.view === target);
  });
  document.querySelectorAll(".view-panel").forEach((v) => {
    v.classList.toggle("active", v.id === `view-${target}`);
  });
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebarBackdrop").classList.remove("open");
}

function evaluatePositionStatus(curPrice, target, stop, stockRef, avgCost) {
  if (curPrice >= target) return { label: "已達止賺 · 可賣", cls: "badge badge-strong-buy", alert: true };
  if (curPrice <= stop) return { label: "觸及止蝕 · 警戒", cls: "badge badge-trim", alert: true };
  if (avgCost && curPrice >= avgCost * 1.03) {
    return { label: "浮盈 >3% · 建議移動止蝕", cls: "badge badge-strong-buy", alert: true };
  }
  if ((target - curPrice) / curPrice <= 0.02) return { label: "接近止賺區", cls: "badge badge-buy", alert: true };
  if ((curPrice - stop) / curPrice <= 0.02) return { label: "接近止蝕線", cls: "badge badge-hold", alert: true };
  if (stockRef) {
    if (stockRef.isBreakout && stockRef.volRatio >= 1.2 && stockRef.rsi14 <= 74) {
      return { label: "放量突破 · 可追加", cls: "badge badge-strong-buy", alert: true };
    }
    if (stockRef.ma20 && curPrice >= stockRef.ma20 * 0.99 && curPrice <= stockRef.ma20 * 1.02 && stockRef.rsi14 >= 40 && stockRef.rsi14 <= 58) {
      return { label: "回踩均線 · 可追加", cls: "badge badge-buy", alert: true };
    }
  }
  return { label: "重點監測中", cls: "badge badge-hold", alert: false };
}

function renderPositions() {
  const tbody = document.getElementById("positionsTableBody");
  const ledgerBody = document.getElementById("ledgerTableBody");
  if (!tbody) return;

  let marketTotal = 0;
  let totalUnrealized = 0;
  let alertCount = 0;

  if (account.holdings.length === 0) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="7">暫無持倉。可以喺左邊「買入」落單，或者喺「總覽儀表板」點股票按「下單模擬」。</td></tr>`;
  } else {
    tbody.innerHTML = account.holdings
      .map((h) => {
        const ref = STOCKS.find((s) => s.code === h.code);
        const curPrice = ref ? ref.price : h.avgCost;
        const lots = Math.floor(h.shares / h.lotSize);
        const target = h.target || (ref ? ref.target : h.avgCost * 1.1);
        const stop = h.stop || (ref ? ref.stopLoss : h.avgCost * 0.94);

        const marketVal = h.shares * curPrice;
        const exitFees = calcOneSideFees(h.code, marketVal).total;
        const costBasis = h.shares * h.avgCost;
        const unreal = marketVal - exitFees - costBasis;
        const unrealPct = costBasis > 0 ? (unreal / costBasis) * 100 : 0;

        marketTotal += marketVal;
        totalUnrealized += unreal;

        const st = evaluatePositionStatus(curPrice, target, stop, ref, h.avgCost);
        if (st.alert) alertCount++;
        const pnlCls = unreal >= 0 ? "up-text" : "down-text";
        const sign = unreal >= 0 ? "+" : "";

        return `
          <tr>
            <td>
              <div class="stock-cell">
                <div class="stock-code">${h.code}</div>
                <div class="stock-name">${h.name}</div>
              </div>
            </td>
            <td class="num mono">${lots} 手<div style="font-size:11px; color:var(--color-muted-foreground);">${h.shares.toLocaleString()} 股</div></td>
            <td class="num mono">${h.avgCost.toFixed(2)}<div style="font-size:11px; color:var(--color-muted-foreground);">現 ${curPrice.toFixed(2)}</div></td>
            <td class="num mono"><span class="up-text">${target.toFixed(2)}</span> / <span class="down-text">${stop.toFixed(2)}</span></td>
            <td class="num mono ${pnlCls}" style="font-weight:600;">${sign}${formatHKD(unreal)}<div style="font-size:11px;">${sign}${unrealPct.toFixed(2)}%</div></td>
            <td><span class="${st.cls}">${st.label}</span></td>
            <td class="num"><button class="btn-danger-sm" data-sell-code="${h.code}" type="button">賣出</button></td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("[data-sell-code]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const code = btn.dataset.sellCode;
        const h = account.holdings.find((x) => x.code === code);
        if (!h) return;
        setOrderSide("sell");
        document.getElementById("ordCode").value = code;
        syncOrderStockFields(true);
        document.getElementById("ordLots").value = Math.max(1, Math.floor(h.shares / h.lotSize));
        updateOrderPreview();
      });
    });
  }

  // Ledger table
  if (ledgerBody) {
    if (account.ledger.length === 0) {
      ledgerBody.innerHTML = `<tr class="empty-row"><td colspan="7">暫無成交或資金紀錄。</td></tr>`;
    } else {
      ledgerBody.innerHTML = account.ledger
        .slice(0, 60)
        .map((row) => {
          const actBadge =
            row.action === "BUY"
              ? `<span class="badge badge-buy">買入</span>`
              : row.action === "SELL"
              ? `<span class="badge badge-trim">賣出</span>`
              : row.action === "DEPOSIT"
              ? `<span class="badge badge-strong-buy">入金</span>`
              : `<span class="badge badge-hold">出金</span>`;
          const deltaCls = row.cashDelta >= 0 ? "up-text" : "down-text";
          const deltaSign = row.cashDelta >= 0 ? "+" : "";
          const pnlHtml =
            row.realizedPnl === null || row.realizedPnl === undefined
              ? "—"
              : `<span class="${row.realizedPnl >= 0 ? "up-text" : "down-text"}">${row.realizedPnl >= 0 ? "+" : ""}${formatHKD2(row.realizedPnl)}</span>`;
          const detailStr =
            row.shares > 0 ? `${row.price.toFixed(2)} × ${row.shares.toLocaleString()}` : "—";
          return `
            <tr>
              <td class="mono" style="font-size:11px; white-space:nowrap;">${row.time}</td>
              <td>${actBadge}</td>
              <td><div class="stock-code">${row.code}</div><div class="stock-name">${row.note || ""}</div></td>
              <td class="num mono" style="font-size:12px;">${detailStr}</td>
              <td class="num mono" style="font-size:12px;">${row.fees ? formatHKD2(row.fees) : "—"}</td>
              <td class="num mono ${deltaCls}" style="font-weight:600;">${deltaSign}${formatHKD2(row.cashDelta)}</td>
              <td class="num mono" style="font-weight:600;">${pnlHtml}</td>
            </tr>
          `;
        })
        .join("");
    }
  }

  const equity = account.cash + marketTotal;
  const allocPct = equity > 0 ? (marketTotal / equity) * 100 : 0;
  const rSign = account.realizedPnl >= 0 ? "+" : "";
  const uSign = totalUnrealized >= 0 ? "+" : "";

  document.getElementById("acctEquity").textContent = formatHKD(equity);
  document.getElementById("acctCashSub").textContent = `可用現金 ${formatHKD2(account.cash)}`;
  const ordAvailCash = document.getElementById("ordAvailCash");
  const ordTotalEquity = document.getElementById("ordTotalEquity");
  const topbarCashVal = document.getElementById("topbarCashVal");
  if (ordAvailCash) ordAvailCash.textContent = formatHKD2(account.cash);
  if (ordTotalEquity) ordTotalEquity.textContent = formatHKD2(equity);
  if (topbarCashVal) topbarCashVal.textContent = formatHKD2(account.cash);
  document.getElementById("acctMarketVal").textContent = formatHKD(marketTotal);
  document.getElementById("acctPosCount").textContent = `${account.holdings.length} 隻`;
  document.getElementById("acctAllocPct").textContent = `倉位佔比 ${allocPct.toFixed(1)}%`;

  const rEl = document.getElementById("acctRealizedPnl");
  rEl.textContent = `${rSign}${formatHKD(account.realizedPnl)}`;
  rEl.className = `kpi-val ${account.realizedPnl > 0 ? "up-text" : account.realizedPnl < 0 ? "down-text" : ""}`;
  document.getElementById("acctUnrealizedSub").textContent = `未實現 ${uSign}${formatHKD(totalUnrealized)}`;
  document.getElementById("acctTotalFees").textContent = formatHKD2(account.totalFees);
  document.getElementById("acctAlertSub").textContent = `賣出提醒：${alertCount} 隻`;

  document.getElementById("holdTabCount").textContent = String(account.holdings.length);
  document.getElementById("ledgerTabCount").textContent = String(account.ledger.length);

  const navBadge = document.getElementById("navPosBadge");
  if (navBadge) {
    navBadge.textContent = String(alertCount);
    navBadge.style.display = alertCount > 0 ? "inline-flex" : "none";
  }
}

function initEvents() {
  // Navigation
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchView(btn.dataset.view);
    });
  });

  // Order Ticket Events
  const sideBuyBtn = document.getElementById("sideBuyBtn");
  const sideSellBtn = document.getElementById("sideSellBtn");
  if (sideBuyBtn) sideBuyBtn.addEventListener("click", () => setOrderSide("buy"));
  if (sideSellBtn) sideSellBtn.addEventListener("click", () => setOrderSide("sell"));

  const ordCode = document.getElementById("ordCode");
  if (ordCode) ordCode.addEventListener("change", () => syncOrderStockFields(true));

  const ordType = document.getElementById("ordType");
  if (ordType) {
    ordType.addEventListener("change", () => {
      const priceInput = document.getElementById("ordPrice");
      if (ordType.value === "market") {
        syncOrderStockFields(true);
      } else if (priceInput) {
        priceInput.readOnly = false;
        priceInput.focus();
      }
    });
  }

  ["ordPrice", "ordLots"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("input", updateOrderPreview);
  });

  const oneLotBtn = document.getElementById("ordOneLotBtn");
  if (oneLotBtn) {
    oneLotBtn.addEventListener("click", () => {
      document.getElementById("ordLots").value = 1;
      updateOrderPreview();
    });
  }

  const maxLotBtn = document.getElementById("ordMaxLotBtn");
  if (maxLotBtn) {
    maxLotBtn.addEventListener("click", () => {
      const code = document.getElementById("ordCode").value;
      const s = STOCKS.find((x) => x.code === code);
      const price = Number(document.getElementById("ordPrice").value) || (s ? s.price : 0);
      if (!s || price <= 0) return;

      if (orderSide === "sell") {
        const held = account.holdings.find((h) => h.code === code);
        const maxLots = held ? Math.floor(held.shares / s.lotSize) : 0;
        document.getElementById("ordLots").value = Math.max(1, maxLots);
      } else {
        let lots = 0;
        while (lots < 500) {
          const next = lots + 1;
          const p = next * s.lotSize * price;
          const fees = calcOneSideFees(code, p).total;
          if (p + fees <= account.cash) lots = next;
          else break;
        }
        document.getElementById("ordLots").value = Math.max(1, lots);
      }
      updateOrderPreview();
    });
  }

  const orderForm = document.getElementById("orderForm");
  if (orderForm) orderForm.addEventListener("submit", handleOrderSubmit);

  // Holdings / Ledger tab switcher
  const tabHoldBtn = document.getElementById("tabHoldingsBtn");
  const tabLedBtn = document.getElementById("tabLedgerBtn");
  const holdPane = document.getElementById("holdingsPane");
  const ledPane = document.getElementById("ledgerPane");
  if (tabHoldBtn && tabLedBtn && holdPane && ledPane) {
    tabHoldBtn.addEventListener("click", () => {
      tabHoldBtn.classList.add("active");
      tabLedBtn.classList.remove("active");
      holdPane.hidden = false;
      ledPane.hidden = true;
    });
    tabLedBtn.addEventListener("click", () => {
      tabLedBtn.classList.add("active");
      tabHoldBtn.classList.remove("active");
      holdPane.hidden = true;
      ledPane.hidden = false;
    });
  }

  // Deposit / Withdraw / Reset Account
  const depBtn = document.getElementById("acctDepositBtn");
  if (depBtn) {
    depBtn.addEventListener("click", () => {
      const raw = prompt("輸入模擬入金金額（HK$）：", "2000");
      const amt = Number(raw);
      if (!amt || amt <= 0) return;
      account.cash = +(account.cash + amt).toFixed(2);
      account.ledger.unshift({
        time: new Date().toLocaleString("zh-HK", { hour12: false }),
        action: "DEPOSIT",
        code: "CASH",
        note: "模擬入金",
        price: 0,
        shares: 0,
        fees: 0,
        cashDelta: amt,
        realizedPnl: null,
      });
      saveAccount();
      renderPositions();
      updateOrderPreview();
    });
  }

  const wdBtn = document.getElementById("acctWithdrawBtn");
  if (wdBtn) {
    wdBtn.addEventListener("click", () => {
      const raw = prompt(`輸入模擬出金金額（上限 HK$${account.cash.toFixed(2)}）：`, "500");
      const amt = Number(raw);
      if (!amt || amt <= 0) return;
      if (amt > account.cash) {
        alert("可用現金不足，無法出金。");
        return;
      }
      account.cash = +(account.cash - amt).toFixed(2);
      account.ledger.unshift({
        time: new Date().toLocaleString("zh-HK", { hour12: false }),
        action: "WITHDRAW",
        code: "CASH",
        note: "模擬出金",
        price: 0,
        shares: 0,
        fees: 0,
        cashDelta: -amt,
        realizedPnl: null,
      });
      saveAccount();
      renderPositions();
      updateOrderPreview();
    });
  }

  const expBtn = document.getElementById("exportHoldingsBtn");
  if (expBtn) {
    expBtn.addEventListener("click", () => {
      const payload = {
        updatedAt: new Date().toISOString(),
        holdings: account.holdings,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "holdings.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      expBtn.textContent = "已匯出！";
      setTimeout(() => {
        expBtn.textContent = "匯出監測清單";
      }, 1600);
    });
  }

  const rstBtn = document.getElementById("acctResetBtn");
  if (rstBtn) {
    rstBtn.addEventListener("click", () => {
      if (!confirm("確定重置模擬戶口至 HK$2,000 並清空所有持倉與成交紀錄？")) return;
      account = defaultAccount();
      saveAccount();
      syncAccountToGlobalGoal();
      renderPositions();
      syncOrderStockFields(true);
    });
  }

  // Mobile sidebar
  const menuBtn = document.getElementById("menuBtn");
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("sidebarBackdrop");
  menuBtn.addEventListener("click", () => {
    sidebar.classList.toggle("open");
    backdrop.classList.toggle("open");
  });
  backdrop.addEventListener("click", () => {
    sidebar.classList.remove("open");
    backdrop.classList.remove("open");
  });

  // Search
  document.getElementById("searchInput").addEventListener("input", (e) => {
    state.search = e.target.value;
    renderTable();
  });

  // Filter chips
  document.querySelectorAll(".filter-bar .chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll(".filter-bar .chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      state.filter = chip.dataset.filter;
      renderTable();
    });
  });

  // Sort buttons
  document.querySelectorAll(".sort-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.sort;
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === "desc" ? "asc" : "desc";
      } else {
        state.sortKey = key;
        state.sortDir = "desc";
      }
      renderTable();
    });
  });

  // Color convention toggle (綠升紅跌 vs 紅升綠跌)
  document.getElementById("colorToggleBtn").addEventListener("click", () => {
    state.colorMode = state.colorMode === "intl" ? "hk" : "intl";
    document.documentElement.setAttribute("data-color-mode", state.colorMode);
    document.getElementById("colorToggleLabel").textContent =
      state.colorMode === "hk" ? "紅升綠跌" : "綠升紅跌";
  });

  // Quick capital & risk inputs
  document.getElementById("quickCapital").addEventListener("input", (e) => {
    const val = Number(e.target.value);
    if (val > 0) {
      state.capital = val;
      document.getElementById("beCapital").value = val;
      updateSourceBannerAndKPIs();
      renderTable();
      renderDetail();
      updateBreakevenView();
    }
  });

  // Clickable KPI Cards & Modal
  const bindCardAction = (id, fn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("click", fn);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fn();
      }
    });
  };
  bindCardAction("kpiBuyCard", openBuySignalsModal);
  bindCardAction("kpiFeeCard", () => switchView("breakeven"));
  bindCardAction("sidebarGoalCard", () => switchView("breakeven"));
  bindCardAction("topbarCashBtn", () => switchView("positions"));

  const modalClose = document.getElementById("buyModalClose");
  const modalBackdrop = document.getElementById("buyModalBackdrop");
  if (modalClose) modalClose.addEventListener("click", closeBuySignalsModal);
  if (modalBackdrop) {
    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closeBuySignalsModal();
    });
  }

  // 僅於本機一體化 App (localhost:8787) 顯示「更新數據」按鈕
  const refreshBtn = document.getElementById("refreshScanBtn");
  if (refreshBtn && window.location && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")) {
    refreshBtn.hidden = false;
    refreshBtn.addEventListener("click", async () => {
      refreshBtn.disabled = true;
      refreshBtn.textContent = "掃描中…";
      try {
        const resp = await fetch("/api/refresh", { method: "POST" });
        const data = await resp.json();
        if (data && data.ok) {
          refreshBtn.textContent = "已更新！";
          setTimeout(() => window.location.reload(), 600);
          return;
        }
        refreshBtn.textContent = "重試更新";
      } catch {
        refreshBtn.textContent = "更新失敗";
      } finally {
        refreshBtn.disabled = false;
      }
    });
  }

  // Supabase Cloud Sync Modal
  const syncBtn = document.getElementById("cloudSyncBtn");
  const syncBackdrop = document.getElementById("syncModalBackdrop");
  const syncClose = document.getElementById("syncModalClose");
  const openSyncModal = () => {
    const cfg = loadSbConfig();
    document.getElementById("sbUrl").value = cfg.url;
    document.getElementById("sbKey").value = cfg.key;
    document.getElementById("sbSyncKey").value = cfg.syncKey;
    if (syncBackdrop) syncBackdrop.hidden = false;
  };
  const closeSyncModal = () => {
    if (syncBackdrop) syncBackdrop.hidden = true;
  };
  if (syncBtn) syncBtn.addEventListener("click", openSyncModal);
  if (syncClose) syncClose.addEventListener("click", closeSyncModal);
  if (syncBackdrop) {
    syncBackdrop.addEventListener("click", (e) => {
      if (e.target === syncBackdrop) closeSyncModal();
    });
  }

  const readSbForm = () => {
    const cfg = {
      url: document.getElementById("sbUrl").value.trim().replace(/\/+$/, ""),
      key: document.getElementById("sbKey").value.trim(),
      syncKey: document.getElementById("sbSyncKey").value.trim(),
    };
    saveSbConfig(cfg);
    return cfg;
  };
  const savePullBtn = document.getElementById("sbSavePullBtn");
  if (savePullBtn) {
    savePullBtn.addEventListener("click", async () => {
      readSbForm();
      await sbPullAccount();
    });
  }
  const pushBtn = document.getElementById("sbPushBtn");
  if (pushBtn) {
    pushBtn.addEventListener("click", async () => {
      readSbForm();
      await sbPushAccount(false);
    });
  }

  // Offline Backup Export / Import
  const bExp = document.getElementById("backupExportBtn");
  const bImp = document.getElementById("backupImportBtn");
  const bFile = document.getElementById("backupImportFile");
  if (bExp) {
    bExp.addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(account, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `hsi_pulse_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });
  }
  if (bImp && bFile) {
    bImp.addEventListener("click", () => bFile.click());
    bFile.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (typeof parsed.cash !== "number" || !Array.isArray(parsed.holdings)) {
            throw new Error("格式不正確");
          }
          account = parsed;
          saveAccount();
          syncAccountToGlobalGoal();
          renderPositions();
          syncOrderStockFields(false);
          setSyncUI("online", `已成功從備份檔還原！現金 ${formatHKD2(account.cash)}，持倉 ${account.holdings.length} 隻。`);
        } catch (err) {
          setSyncUI("error", `匯入失敗：${err.message}`);
        }
      };
      reader.readAsText(file);
      bFile.value = "";
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeBuySignalsModal();
      closeSyncModal();
    }
  });
  document.getElementById("quickRisk").addEventListener("input", (e) => {
    const val = Number(e.target.value);
    if (val > 0) {
      state.riskPct = val;
      renderDetail();
    }
  });

  // Breakeven tracker inputs
  document.getElementById("beSubFee").addEventListener("input", (e) => {
    state.subFee = Math.max(0, Number(e.target.value) || 0);
    updateGoalMetrics();
    updateBreakevenView();
    renderDetail();
  });
  document.getElementById("beCapital").addEventListener("input", (e) => {
    const val = Math.max(500, Number(e.target.value) || 500);
    state.capital = val;
    document.getElementById("quickCapital").value = val;
    updateBreakevenView();
    renderDetail();
  });
  document.getElementById("beEarned").addEventListener("input", (e) => {
    state.earned = Math.max(0, Number(e.target.value) || 0);
    updateGoalMetrics();
    updateBreakevenView();
  });
  document.getElementById("beTrades").addEventListener("input", (e) => {
    state.tradesPerYear = Number(e.target.value) || 12;
    updateBreakevenView();
  });
  document.getElementById("beCommPct").addEventListener("input", (e) => {
    state.commPct = Math.max(0, Number(e.target.value) || 0);
    updateBreakevenView();
    renderTable();
    renderDetail();
  });
}

// Boot
initEvents();
updateSourceBannerAndKPIs();
populatePositionSelect();
setOrderSide("buy");
syncAccountToGlobalGoal();
renderTable();
renderDetail();
renderPositions();
renderBacktest();
// 若已設定 Supabase 雲端同步，打開網頁自動拉取最新進度
if (isSbConfigured()) {
  sbPullAccount();
}
