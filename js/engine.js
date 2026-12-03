/* ==========================================================
 * 台灣各機場真實 FIDS 看板核心引擎
 *
 * 支援兩大模式：
 *   1. 桃園國際機場 (TPE) 實景雙螢幕並排引擎（左中文＋右英文、整點藍光分隔列、深寶藍登機門欄）
 *   2. 全台其餘 16 座機場專屬實景原貌引擎（依 js/airport-themes.js 還原各機場真實配色、
 *      欄位順序、航空公司標誌、時鐘、跑馬燈、花蓮五世界鐘、金門風獅爺側欄、七美上下合屏、
 *      恆春紅光 LED 點陣板等）
 *   ※ 任何機場皆可按 L 鍵或右下角按鈕在「機場原貌／雙螢幕／僅中文／僅英文」間切換。
 * ========================================================== */
(() => {
  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, "0");
  const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const hhmmCompact = (d) => `${pad(d.getHours())}${pad(d.getMinutes())}`;
  const params = new URLSearchParams(location.search);
  const root = $("fids");
  const screensEl = $("screens");
  const biStageEl = $("bilingual-stage");

  const CODE = (params.get("airport") || "TPE").toUpperCase();
  const THEME = (window.AIRPORT_THEMES && window.AIRPORT_THEMES[CODE]) || {
    theme: "tpe",
    defaultLayout: "dual",
    rowsPerPage: 20,
    hourDividers: true,
    headerMode: "tpe",
  };
  const HAS_CUSTOM_BOARD = THEME.theme !== "tpe";
  const MODE_SWITCH_CYCLES = 2; // 自動輪播時，每翻完幾輪切換出發／抵達
  const LAYOUTS = HAS_CUSTOM_BOARD ? ["bilingual", "dual", "zh", "en"] : ["dual", "zh", "en"];
  const LAYOUT_LABELS = {
    bilingual: "機場原貌 Real",
    dual: "雙螢幕 Dual",
    zh: "僅中文 ZH",
    en: "僅英文 EN",
  };

  let airport = null;
  let flights = [];
  let hasLoadedOnce = false;
  let refreshTimer = null;
  let lastInteractionAt = Date.now();
  const IDLE_PAUSE_MS = 45 * 60 * 1000;

  const requestedLayout = (params.get("layout") || "").toLowerCase();
  const initialLayout = LAYOUTS.includes(requestedLayout)
    ? requestedLayout
    : (THEME.defaultLayout || "dual");

  const state = {
    view: "dep",
    layout: initialLayout,
    auto: false,
    terminal: params.get("terminal") ? params.get("terminal").toUpperCase() : null,
    page: 0,
    cyclesShown: 0,
  };

  /* ---------- 看板模式定義 ---------- */
  const VIEWS = {
    dep: {
      zh: "出發航班",
      en: "Departure",
      dir: "D",
      city: { zh: "目的地", en: "To" },
      gateCol: { zh: "登機門", en: "Gate", field: "gate" },
    },
    arr: {
      zh: "抵達航班",
      en: "Arrival",
      dir: "A",
      city: { zh: "出發地", en: "From" },
      gateCol: { zh: "登機門", en: "Gate", field: "gate" },
    },
    belt: {
      zh: "行李轉盤",
      en: "Baggage Claim",
      dir: "A",
      city: { zh: "出發地", en: "From" },
      gateCol: { zh: "轉盤", en: "Belt", field: "belt" },
    },
    counter: {
      zh: "報到櫃檯",
      en: "Check-in",
      dir: "D",
      city: { zh: "目的地", en: "To" },
      gateCol: { zh: "櫃檯", en: "Counter", field: "counter" },
    },
  };

  /* ---------- 國內／區域看板精簡地名對照（還原實拍精簡字樣） ---------- */
  const SHORT_CITY = {
    TSA: { zh: "臺北", en: "Taipei" },
    KHH: { zh: "高雄", en: "Kaohsiung" },
    RMQ: { zh: "臺中", en: "Taichung" },
    TNN: { zh: "臺南", en: "Tainan" },
    CYI: { zh: "嘉義", en: "Chiayi" },
    MZG: { zh: "澎湖", en: "Penghu" },
    KNH: { zh: "金門", en: "Kinmen" },
    LZN: { zh: "南竿", en: "Nangan" },
    MFK: { zh: "北竿", en: "Beigan" },
    TTT: { zh: "臺東", en: "Taitung" },
    HUN: { zh: "花蓮", en: "Hualien" },
    KYD: { zh: "蘭嶼", en: "Lanyu" },
    GNI: { zh: "綠島", en: "Lyudao" },
    CMJ: { zh: "七美", en: "Qimei" },
    WOT: { zh: "望安", en: "Wang-an" },
    HCN: { zh: "恆春", en: "Hengchun" },
    NRT: { zh: "東京", en: "Tokyo" },
    HND: { zh: "羽田", en: "Haneda" },
    KIX: { zh: "大阪", en: "Osaka" },
    ICN: { zh: "仁川", en: "Incheon" },
    GMP: { zh: "金浦", en: "Gimpo" },
    PVG: { zh: "上海", en: "Shanghai" },
    SHA: { zh: "虹橋", en: "Hongqiao" },
    SGN: { zh: "胡志明", en: "Ho Chi Minh" },
    DMK: { zh: "曼谷", en: "Bangkok" },
  };

  function getShortCity(code) {
    return SHORT_CITY[code] || CITIES[code] || { zh: code, en: code };
  }

  /* ---------- 共用 SVG 圖示（起飛／降落飛機、高雄 KHH 翼徽、金門風獅爺） ---------- */
  const PLANE_TAKEOFF_SVG = `<svg viewBox="0 0 36 28" fill="currentColor"><path d="M32.4 7.8c1-.3 1.7.2 1.4 1.1-.4 1.1-1.6 2-3.2 2.5L19.4 15l-6.2 6.8-2.6.8 2.8-6.2-6.8 2.2-3.2 2.5-1.8.5 1.5-3.9L1 14.3l1.8-.6 3.7 1.3 6.8-2.2-7.2-5.4 2.6-.8 9.8 4.6 10.7-3.4c1.2-.4 2.3-.3 3.2 0z"/><rect x="3" y="24" width="30" height="2.4" rx="1"/></svg>`;
  const PLANE_LANDING_SVG = `<svg viewBox="0 0 36 28" fill="currentColor"><path d="M31.6 17.6c.8.5.9 1.4.1 1.9-.9.6-2.3.6-3.9.1l-11-3.6-8.4 1.7-2.5-.8 5.8-3.4-6.7-2.2-3.9.2-1.8-.6 3.4-2.3-.2-4 1.8.6 2.3 3.2 6.7 2.2-2.7-8.7 2.5.8 5.2 9.5 10.5 3.4c1.2.4 2.1 1.1 2.8 2z"/><rect x="3" y="24" width="30" height="2.4" rx="1"/></svg>`;

  const KHH_LOGO_SVG = `
    <div class="khh-brand" aria-label="KHH Kaohsiung International Airport">
      <svg viewBox="0 0 74 34" class="khh-brand__wing">
        <path d="M8 22 C22 25, 42 18, 68 3 C56 14, 38 26, 12 27 Z" fill="#f39200"/>
        <path d="M4 17 C16 22, 32 19, 54 9 C38 20, 20 26, 7 24 Z" fill="#c83795"/>
        <path d="M10 15 C22 18, 36 14, 52 5 C40 13, 25 18, 12 18 Z" fill="#4ec4f6"/>
      </svg>
      <span class="khh-brand__text">KHH</span>
    </div>`;

  const WIND_LION_SVG = `
    <svg viewBox="0 0 180 96" class="knh-mascots" aria-hidden="true">
      <!-- 左側藍綠風獅爺 -->
      <g transform="translate(14,10)">
        <rect x="16" y="42" width="30" height="30" rx="8" fill="#1e88c9"/>
        <circle cx="31" cy="28" r="18" fill="#2ba6e0"/>
        <circle cx="15" cy="22" r="6" fill="#0d5b96"/>
        <circle cx="47" cy="22" r="6" fill="#0d5b96"/>
        <circle cx="24" cy="26" r="4.5" fill="#fff"/><circle cx="25" cy="26" r="2.2" fill="#111"/>
        <circle cx="38" cy="26" r="4.5" fill="#fff"/><circle cx="37" cy="26" r="2.2" fill="#111"/>
        <ellipse cx="31" cy="36" rx="9" ry="5" fill="#f6c445"/>
        <path d="M25 36 Q31 41 37 36" stroke="#8a2c0e" stroke-width="2" fill="none"/>
        <rect x="20" y="48" width="22" height="12" rx="4" fill="#ffd23f"/>
        <rect x="16" y="68" width="12" height="10" rx="4" fill="#0d5b96"/>
        <rect x="34" y="68" width="12" height="10" rx="4" fill="#0d5b96"/>
      </g>
      <!-- 中央金門平安福印 -->
      <g transform="translate(73,34)">
        <rect x="2" y="10" width="30" height="36" rx="6" fill="#e53935"/>
        <rect x="6" y="14" width="22" height="28" rx="3" fill="none" stroke="#ffd54f" stroke-width="1.6"/>
        <text x="17" y="34" text-anchor="middle" fill="#ffd54f" font-size="14" font-weight="900">金</text>
      </g>
      <!-- 右側橘紅風獅爺 -->
      <g transform="translate(106,10)">
        <rect x="16" y="42" width="30" height="30" rx="8" fill="#e65100"/>
        <circle cx="31" cy="28" r="18" fill="#ff7043"/>
        <circle cx="15" cy="22" r="6" fill="#bf360c"/>
        <circle cx="47" cy="22" r="6" fill="#bf360c"/>
        <circle cx="24" cy="26" r="4.5" fill="#fff"/><circle cx="25" cy="26" r="2.2" fill="#111"/>
        <circle cx="38" cy="26" r="4.5" fill="#fff"/><circle cx="37" cy="26" r="2.2" fill="#111"/>
        <ellipse cx="31" cy="36" rx="9" ry="5" fill="#ffe082"/>
        <path d="M25 36 Q31 41 37 36" stroke="#7f1d1d" stroke-width="2" fill="none"/>
        <rect x="20" y="48" width="22" height="12" rx="4" fill="#ffca28"/>
        <rect x="16" y="68" width="12" height="10" rx="4" fill="#bf360c"/>
        <rect x="34" y="68" width="12" height="10" rx="4" fill="#bf360c"/>
      </g>
    </svg>`;

  /* ---------- 航空公司尾翼／標誌產生器 ---------- */
  function airlineCodeOf(no) {
    const s = String(no || "").trim().toUpperCase();
    if (AIRLINES[s.slice(0, 2)]) return s.slice(0, 2);
    return s.replace(/[0-9].*$/, "").slice(0, 2) || "XX";
  }

  function airlineNumberOnly(no) {
    const s = String(no || "").trim().toUpperCase();
    const code = airlineCodeOf(s);
    const rest = s.startsWith(code) ? s.slice(code.length) : s.replace(/^[A-Z]+/, "");
    return rest.replace(/^[-\s]+/, "");
  }

  function airlineBadgeHTML(code) {
    const safe = String(code || "XX").replace(/[^A-Z0-9]/gi, "").toUpperCase();
    return `<img class="airline-logo" src="assets/airlines/${safe}.png" alt="${safe}" onerror="if(!this.dataset.remote){this.dataset.remote='1';this.src='https://www.gstatic.com/flights/airline_logos/70px/${safe}.png';}else{this.style.display='none';this.nextElementSibling.style.display='block';}" /><span style="display:none;width:100%;height:100%">${tailFinSVG(safe)}</span>`;
  }

  function tailFinSVG(code) {
    const al = AIRLINES[code] || { color: "#1d4ed8", accent: "#93c5fd" };
    switch (code) {
      case "CI":
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 30,2 25,21" fill="#f7f9fc"/><circle cx="20" cy="10" r="4.5" fill="#e85c90"/><circle cx="22.5" cy="12" r="3.2" fill="#d83b78"/><path d="M8,21 L18,6 L22,21 Z" fill="#1b3668" opacity=".85"/></svg>`;
      case "BR":
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 30,2 25,21" fill="#00693e"/><path d="M10,21 Q18,10 28,7 L25,21 Z" fill="#2ea866"/><path d="M8,21 Q16,13 27,11 L26,14 Q16,16 10,21 Z" fill="#f37021"/></svg>`;
      case "B7":
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 30,2 25,21" fill="#007a33"/><path d="M9,21 Q18,9 28,8 L26,15 Q17,15 11,21 Z" fill="#f37021"/><circle cx="21" cy="7" r="1.8" fill="#ffffff"/></svg>`;
      case "AE":
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 30,2 25,21" fill="#004b8d"/><path d="M10,18 Q19,7 28,6 Q22,14 14,19 Z" fill="#f5c400"/><path d="M12,20 Q20,12 27,11 Q21,17 15,20 Z" fill="#ffffff"/></svg>`;
      case "DA":
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 30,2 25,21" fill="#f7f9fc"/><path d="M9,19 L21,5 L27,5 L14,19 Z" fill="#8c1d28"/><path d="M14,20 L24,8 L28,8 L18,20 Z" fill="#f5a800"/></svg>`;
      case "IT":
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 30,2 25,21" fill="#f5a800"/><path d="M12,15 L26,5 L27,8 L10,19 Z M15,20 L28,11 L27,15 L18,21 Z" fill="#181818"/></svg>`;
      case "JX":
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 30,2 25,21" fill="#22201e"/><polygon points="8,21 21,2 25,2 13,21" fill="#c69c6d"/><circle cx="23" cy="7" r="1.6" fill="#fff"/></svg>`;
      case "CX":
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 30,2 25,21" fill="#006564"/><path d="M11,16 Q20,10 27,5 Q21,13 15,18 Z" fill="#ffffff"/></svg>`;
      case "HB":
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 30,2 25,21" fill="#0054a6"/><path d="M9,21 Q18,8 29,5 L26,14 Q17,15 12,21 Z" fill="#0095d9"/><path d="M7,21 Q16,13 27,12 L25,21 Z" fill="#ffd200"/></svg>`;
      case "SL":
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 30,2 25,21" fill="#ffffff"/><path d="M12,21 L22,4 L25,4 L16,21 Z M16,21 L27,7 L28,11 L19,21 Z" fill="#d71920"/></svg>`;
      case "UO":
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 30,2 25,21" fill="#522398"/><polygon points="14,21 23,5 29,5 25,21" fill="#a370f7"/><path d="M11,18 L24,9 L23,13 L12,20 Z" fill="#ffffff"/></svg>`;
      case "HX":
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 30,2 25,21" fill="#d71920"/><path d="M10,21 Q19,9 28,8 L25,21 Z" fill="#662d91"/><circle cx="20" cy="11" r="3" fill="#ffd200"/></svg>`;
      case "TK":
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 30,2 25,21" fill="#c8102e"/><circle cx="20" cy="11.5" r="5" fill="none" stroke="#ffffff" stroke-width="1.6"/><path d="M17,12 L23,9 L21,14 Z" fill="#ffffff"/></svg>`;
      case "PR":
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 25,2 18,21" fill="#00205b"/><polygon points="15,21 25,2 30,2 25,21" fill="#ce1126"/><circle cx="19" cy="9" r="2.2" fill="#ffd200"/></svg>`;
      case "NX":
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 30,2 25,21" fill="#d71920"/><polygon points="6,21 15,8 22,21" fill="#002b7f"/><circle cx="21" cy="10" r="2.8" fill="#ffffff"/></svg>`;
      case "KL":
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 30,2 25,21" fill="#00a1de"/><polygon points="6,21 10,15 26,15 25,21" fill="#ffffff"/><circle cx="20" cy="10" r="2.2" fill="#ffffff"/></svg>`;
      default:
        return `<svg viewBox="0 0 36 22"><polygon points="6,21 19,2 30,2 25,21" fill="${al.color}"/><polygon points="12,21 23,4 29,4 25,21" fill="${al.accent || "#ffffff"}" opacity=".8"/></svg>`;
    }
  }

  /* ---------- 各機場專屬航空公司橫幅渲染 ---------- */
  function renderAirlineCell(code, style) {
    const al = AIRLINES[code] || { zh: code, shortZh: code, en: code, icao: code, color: "#1d4ed8", accent: "#93c5fd" };
    const zh = al.zh || code;
    const shortZh = al.shortZh || zh;
    const en = al.en || code;
    const icao = al.icao || code;

    if (style === "text-zh") {
      return `<span class="bi-al-text">${shortZh}</span>`;
    }
    if (style === "icon-zh") {
      return `<span class="bi-al-iconzh"><span class="bi-al-iconzh__name">${shortZh}</span><span class="bi-al-sq">${airlineBadgeHTML(code)}</span></span>`;
    }
    if (style === "icao") {
      return `<span class="bi-al-icao"><span class="bi-al-sq">${airlineBadgeHTML(code)}</span><span class="bi-al-icao__zh">${shortZh}</span><span class="bi-al-icao__code">${icao}</span></span>`;
    }
    if (style === "led-code") {
      const cls = code === "B7" ? "al-b7" : code === "AE" ? "al-ae" : code === "DA" ? "al-da" : "al-other";
      return `<span class="bi-al-led ${cls}">${shortZh}${code}</span>`;
    }
    if (style === "pill-full" || style === "pill-branded" || style === "banner" || style === "pill-wide") {
      const useBrandFill = (style === "pill-branded" || style === "banner") && al.pillBg;
      const bgStyle = useBrandFill ? `background:${al.pillBg};color:${al.pillText || "#fff"};` : `color:${al.color};`;
      const accentBar = style === "pill-wide" ? `<span class="bi-pill__bar" style="background:${al.color}"></span>` : "";
      const shapeCls = style === "banner" ? "bi-pill bi-pill--banner" : style === "pill-wide" ? "bi-pill bi-pill--wide" : "bi-pill";
      return `
        <div class="${shapeCls}" style="${bgStyle}">
          <span class="bi-pill__ico">${airlineBadgeHTML(code)}</span>
          <span class="bi-pill__names">
            <span class="bi-pill__zh">${zh}</span>
            <span class="bi-pill__en">${en}</span>
          </span>
          ${accentBar}
        </div>`;
    }
    return `<span class="bi-al-text">${zh}</span>`;
  }

  /* ---------- 班號／時間／地點格式化 ---------- */
  function formatFlightNo(no, fmt) {
    const code = airlineCodeOf(no);
    const num = airlineNumberOnly(no);
    if (fmt === "hyphen") return `${code}-${num}`;
    if (fmt === "space")  return `${code} ${num}`;
    if (fmt === "digits") return num || no;
    return no;
  }

  function formatTime(d, fmt) {
    if (!d) return "";
    return fmt === "compact" ? hhmmCompact(d) : hhmm(d);
  }

  function renderCityCell(cityCode, fmt) {
    const c = getShortCity(cityCode);
    if (fmt === "zh-en-stack") {
      return `<div class="bi-stack"><span class="bi-city-zh">${c.zh}</span><span class="bi-city-en">${c.en}</span></div>`;
    }
    if (fmt === "zh-iata") {
      return `<span class="bi-city-zh">${c.zh}</span><span class="bi-city-iata">${cityCode}</span>`;
    }
    if (fmt === "zh-space-iata") {
      return `<span class="bi-city-zh">${c.zh}</span><span class="bi-city-iata bi-city-iata--sp">${cityCode}</span>`;
    }
    if (fmt === "zh-en-serif") {
      return `<span class="bi-city-zh is-serif">${c.zh}</span><span class="bi-city-en is-serif">${c.en}</span>`;
    }
    return `<span class="bi-city-zh">${c.zh}</span><span class="bi-city-en">${c.en}</span>`;
  }

  /* ---------- 高雄機場報到島字母色塊 ---------- */
  function khhIslandBadge(counter) {
    const raw = String(counter || "").trim().toUpperCase();
    if (!raw) return "";
    const ch = raw[0];
    const map = { A: "a", B: "b", C: "c", D: "d", E: "b", F: "c" };
    const cls = map[ch] || "a";
    const range = /^[A-Z]$/.test(raw)
      ? ({ A: "01~06", B: "04~12", C: "05~08", D: "02~08", E: "14~19", F: "10~15" }[ch] || "01~06")
      : raw.slice(1);
    return `<span class="khh-island khh-island--${cls}">${ch}</span><span class="khh-range">${range}</span>`;
  }

  /* ---------- 各機場專屬狀態欄渲染 ---------- */
  function renderBiStatus(f, view, style, timeFmt) {
    const st = f.status;
    const estStr = formatTime(f.est, timeFmt);

    if (style === "tsa-pill") {
      if (st === "cancelled") return `<span class="st-pill st-pill--red">取消Cancelled</span>`;
      if (st === "delayed")   return `<span class="st-pill st-pill--vermilion">改時Time Change</span>`;
      if (st === "final")     return `<span class="st-pill st-pill--red">最後召集Final Call</span>`;
      if (st === "boarding")  return `<span class="st-pill st-pill--green">登機中Boarding</span>`;
      if (st === "closed")    return `<span class="st-pill st-pill--slate">登機結束Closed</span>`;
      if (st === "departed")  return `<span class="st-pill st-pill--slate">已起飛Departed</span>`;
      if (st === "arrived" || st === "landed") return `<span class="st-pill st-pill--teal">已抵達Arrived</span>`;
      if (st === "ci_open")   return `<span class="st-pill st-pill--blue">報到中Check In</span>`;
      if (st === "ci_closing")return `<span class="st-pill st-pill--amber">即將截止Closing</span>`;
      if (st === "ci_closed") return `<span class="st-pill st-pill--slate">櫃台關閉Closed</span>`;
      if (st === "bg_claim")  return `<span class="st-pill st-pill--green">行李提領Claim</span>`;
      if (st === "bg_unload") return `<span class="st-pill st-pill--blue">卸載中Unloading</span>`;
      return `<span class="st-plain">準時On Time</span>`;
    }

    if (style === "khh-text") {
      const island = (view === "dep" || view === "counter") && f.terminal !== "D" ? khhIslandBadge(f.counter) : "";
      if (st === "cancelled") return `<span class="khh-st khh-st--bad">取消Cancelled</span>`;
      if (st === "delayed")   return `<span class="khh-st khh-st--rose">延遲Delayed</span>`;
      if (st === "departed")  return `<span class="khh-st khh-st--mint">${estStr}已飛Departed</span>`;
      if (st === "closed")    return `<span class="khh-st khh-st--dim">登機結束Closed</span>`;
      if (st === "final")     return `<span class="khh-st khh-st--bad">最後登機Final Call</span>`;
      if (st === "boarding")  return `<span class="khh-st khh-st--lime">登機Boarding</span>${island}`;
      if (st === "ci_open")   return `<span class="khh-st khh-st--lime">報到CheckIn</span>${island}`;
      if (st === "ci_closing")return `<span class="khh-st khh-st--rose">即將截止Closing</span>${island}`;
      if (st === "ci_closed") return `<span class="khh-st khh-st--dim">櫃檯關閉Closed</span>`;
      if (st === "arrived" || st === "landed") return `<span class="khh-st khh-st--cyan">${estStr} 到站In Bay</span>`;
      if (st === "bg_claim")  return `<span class="khh-st khh-st--cyan">行李提領Baggage</span>`;
      if (st === "bg_unload") return `<span class="khh-st khh-st--lime">運送中Unloading</span>`;
      if (view === "arr" || view === "belt") return `<span class="khh-st khh-st--white">預定 ${estStr} 抵達</span>`;
      if (f.eff > 25 && f.eff <= 150 && island) return `<span class="khh-st khh-st--lime">報到CheckIn</span>${island}`;
      return `<span class="khh-st khh-st--white">準時On Time</span>${island}`;
    }

    if (style === "rmq-pill") {
      if (st === "cancelled") return `<span class="st-pill st-pill--rmq-red">取消Cancelled</span>`;
      if (st === "delayed")   return `<span class="st-pill st-pill--rmq-red">延誤Delayed</span>`;
      if (st === "final")     return `<span class="st-pill st-pill--rmq-red">最後召集Final Call</span>`;
      if (st === "departed")  return `<span class="st-pill st-pill--rmq-green">離站Departed</span>`;
      if (st === "arrived" || st === "landed") return `<span class="st-pill st-pill--rmq-green">抵達Arrived</span>`;
      if (st === "boarding" || st === "ci_open") return `<span class="st-pill st-pill--rmq-blue">${st === "boarding" ? "登機Boarding" : "報到Check In"}</span>`;
      if (st === "closed" || st === "ci_closed") return `<span class="st-pill st-pill--slate">結束Closed</span>`;
      if (st === "bg_claim")  return `<span class="st-pill st-pill--rmq-green">行李提領Claim</span>`;
      return `<span class="st-plain">準時On Time</span>`;
    }

    if (style === "tnn-pill") {
      if (st === "cancelled") return `<span class="st-pill st-pill--red">取消Cancelled</span>`;
      if (st === "delayed")   return `<span class="st-pill st-pill--red">延誤Delayed</span>`;
      if (st === "departed")  return `<span class="st-pill st-pill--tnn-green">離站Departed</span>`;
      if (st === "arrived" || st === "landed") return `<span class="st-pill st-pill--tnn-green">抵達Arrived</span>`;
      if (st === "boarding")  return `<span class="st-pill st-pill--tnn-green">登機Boarding</span>`;
      if (st === "final")     return `<span class="st-pill st-pill--red">最後登機Final</span>`;
      if (st === "closed")    return `<span class="st-pill st-pill--slate">結束Closed</span>`;
      return `<span class="st-plain">準時On Time</span>`;
    }

    if (style === "hun-stack") {
      const map = {
        cancelled: ["取消", "Cancelled", "bad"],
        delayed:   ["延誤", `Est. ${estStr}`, "warn"],
        final:     ["最後登機", "Final Call", "bad"],
        boarding:  ["登機中", "Boarding", "go"],
        closed:    ["登機結束", "Closed", "dim"],
        departed:  ["已離站", "Departed", "go"],
        arrived:   ["已抵達", "Arrived", "go"],
        landed:    ["已抵達", "Arrived", "go"],
        ci_open:   ["開放報到", "Check-In", "go"],
        ci_closing:["即將截止", "Closing", "warn"],
        ci_closed: ["櫃檯關閉", "Closed", "dim"],
        bg_claim:  ["行李提領", "Claim", "go"],
        bg_unload: ["運送中", "Unloading", "info"],
      };
      const [z, e, c] = map[st] || ["準時", "On Time", "white"];
      return `<div class="bi-stack st-${c}"><span>${z}</span><span class="bi-st-en">${e}</span></div>`;
    }

    if (style === "ttt-serif") {
      if (st === "cancelled") return `<span class="ttt-st ttt-st--bad">取消 <small>CANCELLED</small></span>`;
      if (st === "delayed")   return `<span class="ttt-st ttt-st--warn">延誤 <small>DELAYED</small></span>`;
      if (st === "boarding" || st === "final") return `<span class="ttt-st ttt-st--active">登機中 <small>BOARDING</small></span>`;
      if (st === "departed")  return `<span class="ttt-st ttt-st--active">飛行中 <small>EN ROUTE</small></span>`;
      if (st === "arrived" || st === "landed") return `<span class="ttt-st ttt-st--go">抵達 <small>ARRIVED</small></span>`;
      if (st === "closed")    return `<span class="ttt-st ttt-st--dim">登機結束 <small>CLOSED</small></span>`;
      return `<span class="ttt-st">準時 <small>ON TIME</small></span>`;
    }

    if (style === "mzg-led") {
      if (st === "cancelled") return `<span class="mzg-st mzg-st--bad">取消Cancelled</span>`;
      if (st === "delayed")   return `<span class="mzg-st mzg-st--warn">延誤Delayed 天氣影響</span>`;
      if (st === "final")     return `<span class="mzg-st mzg-st--bad">最後登機Final Call</span>`;
      if (st === "boarding")  return `<span class="mzg-st mzg-st--go">登機中Boarding</span>`;
      if (st === "departed")  return `<span class="mzg-st mzg-st--cyan">已飛Departed</span>`;
      if (st === "arrived" || st === "landed") return `<span class="mzg-st mzg-st--cyan">已到Arrived</span>`;
      if (st === "closed")    return `<span class="mzg-st mzg-st--warn">登機結束Closed</span>`;
      return `<span class="mzg-st mzg-st--go">準時On Time</span>`;
    }

    if (style === "knh-bold") {
      if (st === "cancelled") return `<div class="bi-stack knh-st--bad"><span>取消</span><span>CANCELLED</span></div>`;
      if (st === "delayed")   return `<span class="knh-st--warn">延遲DELAYED</span>`;
      if (st === "final")     return `<div class="bi-stack knh-st--bad"><span>最後登機</span><span>FINAL CALL</span></div>`;
      if (st === "boarding")  return `<span class="knh-st--go">登機BOARDING</span>`;
      if (st === "closed")    return `<span class="knh-st--dim">結束CLOSED</span>`;
      if (st === "departed")  return `<span class="knh-st--dim">已飛DEPARTED</span>`;
      if (st === "arrived" || st === "landed") return `<span class="knh-st--cyan">已到ARRIVED</span>`;
      return `<span class="knh-st--white">準時ON TIME</span>`;
    }

    if (style === "lzn-pill") {
      if (st === "cancelled") return `<span class="st-pill st-pill--red">取消 Cancelled</span>`;
      if (st === "delayed")   return `<span class="st-pill st-pill--amber">濃霧／延誤 Delayed</span>`;
      if (st === "boarding" || st === "final") return `<span class="st-pill st-pill--green">登機中 Boarding</span>`;
      if (st === "departed")  return `<span class="st-pill st-pill--blue">已離站 Departed</span>`;
      if (st === "arrived" || st === "landed") return `<span class="st-pill st-pill--teal">已抵達 Arrived</span>`;
      if (st === "closed")    return `<span class="st-pill st-pill--slate">結束 Closed</span>`;
      return `<span class="st-plain">準時 On Time</span>`;
    }

    if (style === "hcn-led") {
      if (st === "cancelled") return `<span class="hcn-st hcn-st--red">航班取消 CANCELLED</span>`;
      if (st === "delayed")   return `<span class="hcn-st hcn-st--amber">預計 ${estStr} DELAYED</span>`;
      if (st === "boarding")  return `<span class="hcn-st hcn-st--amber">正在登機 BOARDING</span>`;
      if (st === "departed")  return `<span class="hcn-st hcn-st--red">已起飛 DEPARTED</span>`;
      if (st === "arrived" || st === "landed") return `<span class="hcn-st hcn-st--amber">已抵達 ARRIVED</span>`;
      return `<span class="hcn-st hcn-st--amber">準時 ON TIME</span>`;
    }

    /* 預設民航局大寫英文格式 (caa-caps: CYI / MFK / CMJ / KYD / GNI / WOT) */
    if (st === "cancelled") return `<span class="caa-st caa-st--bad">取消 <small>CANCELLED</small></span>`;
    if (st === "delayed")   return `<span class="caa-st caa-st--warn">延誤 <small>DELAYED</small></span>`;
    if (st === "final")     return `<span class="caa-st caa-st--bad">最後登機 <small>FINAL CALL</small></span>`;
    if (st === "boarding")  return `<span class="caa-st caa-st--go">登機中 <small>BOARDING</small></span>`;
    if (st === "closed")    return `<span class="caa-st caa-st--dim">登機結束 <small>CLOSED</small></span>`;
    if (st === "departed")  return `<span class="caa-st caa-st--cyan">起飛 <small>DEPARTED</small></span>`;
    if (st === "arrived" || st === "landed") return `<span class="caa-st caa-st--cyan">抵達 <small>ARRIVED</small></span>`;
    return `<span class="caa-st">準時 <small>ON TIME</small></span>`;
  }

  /* ---------- 狀態計算 ---------- */
  function statusOf(view, f) {
    if (f.cancelled) return "cancelled";
    if (f.explicitStatus && (view === "dep" || view === "arr")) {
      return f.explicitStatus;
    }
    const e = f.eff;
    const ci = airport.counter || { openBeforeMin: 180, closeBeforeMin: 50, closingSoonMin: 15 };
    if (view === "counter") {
      if (e <= ci.closeBeforeMin) return "ci_closed";
      if (e <= ci.closeBeforeMin + ci.closingSoonMin) return "ci_closing";
      if (e <= ci.openBeforeMin) return "ci_open";
      return "ci_notyet";
    }
    if (view === "belt") {
      if (e > 0) return "bg_soon";
      return e > -10 ? "bg_unload" : "bg_claim";
    }
    if (f.dir === "D") {
      if (f.delayMin >= 10 && e > -15) return "delayed";
      if (e < -5) return "departed";
      if (e <= 0) return "closed";
      if (e <= 12) return "final";
      if (e <= 35) return "boarding";
      return "scheduled";
    }
    if (f.delayMin >= 10 && e > 0) return "delayed";
    if (e <= 0) return "arrived";
    return "expected";
  }

  function effectiveRowsPerPage() {
    if (state.layout === "bilingual" && THEME.rowsPerPage) {
      return THEME.rowsPerPage;
    }
    return airport?.rowsPerPage || 20;
  }

  function visibleFlights(view) {
    const now = Date.now();
    const v = VIEWS[view];
    const A = airport;
    const byTime = (a, b) => a.sched - b.sched || a.no.localeCompare(b.no);
    const dirFlights = flights
      .filter((f) => f.dir === v.dir && (!state.terminal || f.terminal === state.terminal))
      .map((f) => {
        const eff = (f.est - now) / 60000;
        const delayMin = Math.round((f.est - f.sched) / 60000);
        const r = { ...f, eff, delayMin };
        r.status = statusOf(view, r);
        return r;
      })
      .sort(byTime);

    const maxSinglePage = Math.max(8, (A.rowsPerPage || 20) - 4);

    const pickFallback = (pool) => {
      if (!pool.length) return [];
      const near = pool.filter((f) => f.eff > -A.pastWindowMin && f.eff < A.futureWindowMin);
      if (near.length) return near.slice(0, maxSinglePage);
      const upcoming = pool.filter((f) => f.eff >= 0);
      return upcoming.length ? upcoming.slice(0, maxSinglePage) : pool.slice(-maxSinglePage);
    };

    if (view === "belt") {
      const active = dirFlights.filter((f) => !f.cancelled && f.eff > -60 && f.eff < 45);
      if (active.length) return active;
      return pickFallback(dirFlights.filter((f) => !f.cancelled));
    }
    if (view === "counter") {
      const openBefore = A.counter?.openBeforeMin || 120;
      const active = dirFlights.filter((f) => !f.cancelled && f.eff > 20 && f.eff < openBefore + 90);
      if (active.length) return active;
      return pickFallback(dirFlights.filter((f) => !f.cancelled));
    }

    if (dirFlights.length > 0 && dirFlights.length <= maxSinglePage) {
      return dirFlights;
    }

    const windowed = dirFlights.filter((f) => f.eff > -A.pastWindowMin && f.eff < A.futureWindowMin);
    if (windowed.length === 0 && dirFlights.length > 0) {
      const upcoming = dirFlights.filter((f) => f.eff >= 0);
      return upcoming.length ? upcoming.slice(0, maxSinglePage) : dirFlights.slice(-maxSinglePage);
    }
    return windowed;
  }

  /* ---------- 分頁建置（桃機含整點藍光分隔列，其餘機場純列分頁） ---------- */
  function buildPages(flightList, slotsPerPage, withHourBars = true) {
    if (!flightList.length) return [[]];
    if (!withHourBars) {
      const pages = [];
      for (let i = 0; i < flightList.length; i += slotsPerPage) {
        pages.push(
          flightList.slice(i, i + slotsPerPage).map((f, idx) => ({
            type: "flight",
            flight: f,
            odd: idx % 2 === 0,
          }))
        );
      }
      return pages;
    }

    const pages = [];
    let current = [];
    let lastHour = null;
    let flightIdxOnPage = 0;

    for (const f of flightList) {
      const h = f.sched.getHours();
      const needHourBar = current.length > 0 && h !== lastHour;
      const neededSlots = needHourBar ? 2 : 1;

      if (current.length + neededSlots > slotsPerPage) {
        pages.push(current);
        current = [];
        flightIdxOnPage = 0;
        if (lastHour !== null && h !== lastHour) {
          current.push({ type: "hour", hourText: `${pad(h)}:00` });
        }
      } else if (needHourBar) {
        current.push({ type: "hour", hourText: `${pad(h)}:00` });
      }

      flightIdxOnPage += 1;
      current.push({ type: "flight", flight: f, odd: flightIdxOnPage % 2 === 1 });
      lastHour = h;
    }

    if (current.length) pages.push(current);
    return pages;
  }

  /* ==========================================================
   * 模式 A：桃園機場原版雙螢幕渲染（100% 保留原有細節）
   * ========================================================== */
  function renderHeaders(view) {
    const v = VIEWS[view];
    root.style.setProperty("--cols", "11.5% 24.5% 30.5% 7.5% 8.5% 17.5%");

    $("head-zh").innerHTML = [
      `<div class="th">時間</div>`,
      `<div class="th">${v.city.zh}</div>`,
      `<div class="th">班次資訊</div>`,
      `<div class="th center">航廈</div>`,
      `<div class="th is-gate">${v.gateCol.zh}</div>`,
      `<div class="th">現況</div>`,
    ].join("");

    $("head-en").innerHTML = [
      `<div class="th">Time</div>`,
      `<div class="th">${v.city.en}</div>`,
      `<div class="th">Flight info.</div>`,
      `<div class="th center">Term.</div>`,
      `<div class="th is-gate">${v.gateCol.en}</div>`,
      `<div class="th">Status</div>`,
    ].join("");
  }

  function statusHTML(f, lang) {
    if (f.status === "delayed") {
      const text = lang === "zh" ? `預計 ${hhmm(f.est)}` : `est. ${hhmm(f.est)}`;
      return `<div class="cell c-status st-warn">${text}</div>`;
    }
    const st = STATUS[f.status] || STATUS.scheduled;
    const text = lang === "zh" ? st.zh : st.en;
    if (!text) return `<div class="cell c-status"></div>`;
    return `<div class="cell c-status st-${st.cls}">${text}</div>`;
  }

  function renderSlotHTML(slot, lang, view) {
    if (slot.type === "hour") {
      return `
        <div class="row--hour" role="separator">
          <div class="hour-label">${slot.hourText}</div>
          <div class="hour-gate"></div>
          <div class="hour-tail"></div>
        </div>`;
    }

    const f = slot.flight;
    const v = VIEWS[view];
    const cityObj = CITIES[f.city] || { zh: f.city, en: f.city };
    const cityName = lang === "zh" ? cityObj.zh : cityObj.en;
    const code = airlineCodeOf(f.no);
    const csText = f.cs && f.cs.length ? f.cs[0] : "";
    const gateVal = f.status === "cancelled" ? "" : (f[v.gateCol.field] || "");

    return `
      <div class="row--flight ${slot.odd ? "row--odd" : "row--even"}" role="row">
        <div class="cell c-time">${hhmm(f.sched)}</div>
        <div class="cell c-dest"><span class="iata">${f.city}</span><span class="city-name">${cityName}</span></div>
        <div class="cell c-flight">
          <span class="tail-badge" aria-hidden="true">${airlineBadgeHTML(code)}</span>
          <span class="f-main">${f.no}</span>
          ${csText ? `<span class="f-cs">${csText}</span>` : ""}
        </div>
        <div class="cell c-term">${f.terminal || ""}</div>
        <div class="cell c-gate">${gateVal}</div>
        ${statusHTML(f, lang)}
      </div>`;
  }

  /* ==========================================================
   * 模式 B：全台其餘 16 座機場專屬實景原貌看板渲染
   * ========================================================== */
  function renderBiRow(f, odd, cols, view, formats) {
    const code = airlineCodeOf(f.no);
    const v = VIEWS[view];
    const al = AIRLINES[code] || { shortZh: code };
    const rowCls = odd ? "bi-row bi-row--odd" : "bi-row bi-row--even";
    const alRowCls = `bi-row--al-${code.toLowerCase()}`;

    const cells = cols.map((col) => {
      const alignCls = col.cls ? ` ${col.cls}` : "";
      switch (col.key) {
        case "airline":
          return `<div class="bi-cell bi-c-airline${alignCls}">${renderAirlineCell(code, formats.airline)}</div>`;
        case "flight":
          return `<div class="bi-cell bi-c-flight${alignCls}">${formatFlightNo(f.no, formats.flightNo)}</div>`;
        case "city":
          return `<div class="bi-cell bi-c-city${alignCls}">${renderCityCell(f.city, formats.city)}</div>`;
        case "sched":
          return `<div class="bi-cell bi-c-time${alignCls}">${formatTime(f.sched, formats.time)}</div>`;
        case "est": {
          const showEst = formats.estAlways || f.status === "delayed" || f.status === "arrived" || f.status === "departed";
          const val = f.status === "cancelled" ? "" : (showEst ? formatTime(f.est, formats.time) : "");
          const delayedCls = f.status === "delayed" ? " is-delayed" : "";
          return `<div class="bi-cell bi-c-est${alignCls}${delayedCls}">${val}</div>`;
        }
        case "counter": {
          let val = "";
          if (f.status !== "cancelled") {
            if (formats.counterAsAirline) {
              val = view === "arr" || view === "belt" ? (f.belt || "1") : al.shortZh;
            } else {
              const raw = f.counter || "";
              val = /^[0-9]+$/.test(raw) ? `${pad(raw)}~${pad(Number(raw) + 3)}` : raw;
            }
          }
          return `<div class="bi-cell bi-c-counter${alignCls}">${val}</div>`;
        }
        case "gate": {
          const field = view === "belt" ? "belt" : view === "counter" ? "counter" : (v.gateCol.field || "gate");
          const val = f.status === "cancelled" ? "" : (f[field] || "");
          if (formats.gateStyle === "khh-square") {
            return `<div class="bi-cell bi-c-gate${alignCls}">${val ? `<span class="khh-gate-sq">${val}</span>` : ""}</div>`;
          }
          if (formats.gateStyle === "knh-white-box") {
            return `<div class="bi-cell bi-c-gate${alignCls}"><span class="knh-gate-box">${val}</span></div>`;
          }
          return `<div class="bi-cell bi-c-gate${alignCls}">${val}</div>`;
        }
        case "status":
          return `<div class="bi-cell bi-c-status${alignCls}">${renderBiStatus(f, view, formats.status, formats.time)}</div>`;
        default:
          return `<div class="bi-cell${alignCls}"></div>`;
      }
    }).join("");

    return `<div class="${rowCls} ${alRowCls}" role="row">${cells}</div>`;
  }

  function renderBiTable(cols, slotList, view, rowsPerPage, formats, emptyOpts = {}) {
    const colTemplate = cols.map((c) => c.width).join(" ");
    const headHTML = cols.map((c) => {
      const iconHTML = c.icon ? `<span class="bi-th__ico" aria-hidden="true">${c.icon}</span>` : "";
      return `
        <div class="bi-th ${c.cls || ""}">
          ${iconHTML}
          <span class="bi-th__lbl">
            <span class="bi-th__zh">${c.zh}</span>
            ${c.en ? `<span class="bi-th__en">${c.en}</span>` : ""}
          </span>
        </div>`;
    }).join("");

    let bodyHTML = "";
    if (!slotList.length) {
      if (!hasLoadedOnce) {
        bodyHTML = `<div class="bi-empty">航班資料載入中… · Loading Flight Information…</div>`;
      } else if (emptyOpts.redLedEmpty) {
        bodyHTML = `
          <div class="bi-empty bi-empty--hcn">
            <div class="hcn-led-notice">目前無定期民航航班起降</div>
            <div class="hcn-led-sub">NO SCHEDULED COMMERCIAL FLIGHTS · CHARTER / LIVE TDX AUTO-READY</div>
          </div>`;
      } else {
        bodyHTML = `<div class="bi-empty">目前無航班資訊 · No Flight Information</div>`;
      }
    } else {
      bodyHTML = slotList.map((s) => renderBiRow(s.flight, s.odd, cols, view, formats)).join("");
    }

    return `
      <div class="bi-table" style="--bi-cols:${colTemplate};--bi-rows:${rowsPerPage}">
        <div class="bi-thead" role="row">${headHTML}</div>
        <div class="bi-tbody" role="rowgroup">${bodyHTML}</div>
      </div>`;
  }

  function renderHunWorldClocks(clocks) {
    return `
      <div class="hun-clocks" aria-label="世界時鐘 World Clocks">
        ${clocks.map((c, idx) => `
          <div class="hun-clock-item" data-tz="${c.tz}">
            <div class="hun-clock-label">${c.zh}<span>${c.en}</span></div>
            <svg viewBox="0 0 100 100" class="hun-analog" id="hun-clock-${idx}">
              <circle cx="50" cy="50" r="46" class="hun-analog__face"/>
              ${Array.from({ length: 12 }, (_, i) => {
                const a = (i * 30) * Math.PI / 180;
                const r1 = i % 3 === 0 ? 35 : 38;
                const x1 = 50 + r1 * Math.sin(a), y1 = 50 - r1 * Math.cos(a);
                const x2 = 50 + 42 * Math.sin(a), y2 = 50 - 42 * Math.cos(a);
                return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="hun-analog__tick ${i % 3 === 0 ? "is-major" : ""}"/>`;
              }).join("")}
              <line x1="50" y1="50" x2="50" y2="26" class="hun-analog__hand is-hour"/>
              <line x1="50" y1="50" x2="50" y2="17" class="hun-analog__hand is-min"/>
              <line x1="50" y1="54" x2="50" y2="15" class="hun-analog__hand is-sec"/>
              <circle cx="50" cy="50" r="3.2" class="hun-analog__pin"/>
            </svg>
          </div>`).join("")}
      </div>`;
  }

  function renderBiHeader(title, view, frac, meta) {
    const isArr = view === "arr" || view === "belt";
    const planeSVG = isArr ? PLANE_LANDING_SVG : PLANE_TAKEOFF_SVG;
    const sourceBadge = `<div class="source-pill bi-source-pill ${meta.isLive ? "is-live" : ""}" id="bi-source">${meta.zhText}</div>`;
    const pagePill = frac !== "1/1" ? `<span class="bi-page" id="bi-page">${frac}</span>` : `<span class="bi-page" id="bi-page"></span>`;
    const clockEl = `<span class="bi-clock" id="bi-clock" title="點擊 5 下開啟管理頁">--:--</span>`;

    if (THEME.headerMode === "khh-arch") {
      return `
        <header class="bi-header bi-header--khh">
          <div class="bi-header__left">
            ${clockEl}
            ${sourceBadge}
          </div>
          <div class="khh-arch">
            <h1 class="khh-arch__title">${title.zh} <span>${title.en}</span></h1>
            ${pagePill}
          </div>
          <div class="bi-header__right">
            ${KHH_LOGO_SVG}
          </div>
        </header>`;
    }

    if (THEME.headerMode === "hun-wall") {
      return `
        <header class="bi-header bi-header--hun">
          <div class="bi-header__title">
            <span class="bi-header__plane">${planeSVG}</span>
            <h1>${title.zh} <span>${title.en}</span></h1>
          </div>
          <div class="bi-header__right">
            ${sourceBadge}
            ${pagePill}
            ${clockEl}
          </div>
        </header>`;
    }

    if (THEME.headerMode === "mzg-led") {
      return `
        <header class="bi-header bi-header--mzg">
          <div class="bi-header__title">
            <span class="bi-header__plane">${planeSVG}</span>
            <h1>${title.zh} <span>${title.en}</span></h1>
          </div>
          <div class="bi-header__right">
            ${sourceBadge}
            ${pagePill}
            ${clockEl}
          </div>
        </header>`;
    }

    if (THEME.headerMode === "knh-frame") {
      return ""; // 金門看板的標題整合在左側《金門航空站》側欄與天藍頂部欄位列中
    }

    if (THEME.headerMode === "hcn-led") {
      return `
        <header class="bi-header bi-header--hcn">
          <div class="hcn-sign__corner hcn-sign__corner--l"></div>
          <div class="bi-header__title">
            <h1>${title.zh}</h1>
            <span class="hcn-sign__en">${title.en}</span>
          </div>
          <div class="bi-header__right">
            ${sourceBadge}
            ${clockEl}
          </div>
          <div class="hcn-sign__corner hcn-sign__corner--r"></div>
        </header>`;
    }

    if (THEME.headerMode === "caa-blue" || THEME.headerMode === "caa-daily" || THEME.headerMode === "ttt-led") {
      const dailyBand = THEME.extras?.dailyAirBand
        ? `<div class="daily-air-ribbon"><span class="daily-air-ribbon__left"><span class="daily-air-ribbon__mark">☀</span>DAILY AIR CORPORATION 德安航空</span><span class="daily-air-ribbon__right">綠島航空站</span></div>`
        : "";
      const tagHTML = THEME.stationTag ? `<span class="bi-station-tag">${THEME.stationTag}</span>` : "";
      const showTopClock = !THEME.extras?.extRedClock && !THEME.extras?.footerSecondsClock;
      return `
        ${dailyBand}
        <header class="bi-header bi-header--caa">
          <div class="bi-header__title">
            <span class="bi-plane-box">${planeSVG}</span>
            <h1>${title.zh} <span>${title.en}</span></h1>
          </div>
          <div class="bi-header__right">
            ${sourceBadge}
            ${pagePill}
            ${showTopClock ? clockEl : ""}
            ${tagHTML}
          </div>
        </header>`;
    }

    /* 預設 Cayin 風格（TSA / RMQ / TNN） */
    return `
      <header class="bi-header bi-header--cayin">
        <div class="bi-header__title">
          <span class="bi-header__plane">${planeSVG}</span>
          <h1>${title.zh} <span>${title.en}</span></h1>
        </div>
        <div class="bi-header__right">
          ${sourceBadge}
          ${pagePill}
          ${clockEl}
        </div>
      </header>`;
  }

  function renderBiFooter() {
    const parts = [];
    if (THEME.marquee) {
      const mCls = THEME.extras?.amberLedFooter
        ? "bi-marquee bi-marquee--amber-led"
        : THEME.theme === "cyi"
        ? "bi-marquee bi-marquee--caa-serif"
        : THEME.theme === "mzg"
        ? "bi-marquee bi-marquee--mzg-led"
        : THEME.theme === "hcn"
        ? "bi-marquee bi-marquee--hcn-led"
        : "bi-marquee";
      parts.push(`
        <footer class="${mCls}">
          <div class="bi-marquee__track"><span>${THEME.marquee}</span><span>${THEME.marquee}</span></div>
        </footer>`);
    }
    if (THEME.extras?.footerSecondsClock) {
      parts.push(`
        <footer class="bi-caa-foot">
          <span class="bi-caa-foot__note">馬祖北竿航空站 · Matsu Beigan Airport</span>
          <span class="bi-clock bi-clock--foot" id="bi-clock">--:--:--</span>
        </footer>`);
    }
    if (THEME.bezelBrand) {
      parts.push(`
        <div class="bi-bezel-bar">
          <span>${THEME.bezelBrand.left}</span>
          <span>${THEME.bezelBrand.right}</span>
        </div>`);
    }
    if (THEME.extras?.worldClocks) {
      parts.push(renderHunWorldClocks(THEME.extras.worldClocks));
    }
    if (THEME.extras?.extRedClock) {
      parts.push(`
        <div class="ext-led-clock-wrap">
          <div class="ext-led-clock" id="bi-clock" title="點擊 5 下開啟管理頁">--:--</div>
        </div>`);
    }
    return parts.join("");
  }

  function renderBilingualBoard() {
    const view = state.view;
    const per = effectiveRowsPerPage();
    const meta = typeof getFidsSourceMeta === "function"
      ? getFidsSourceMeta()
      : { isLive: false, zhText: "實景模擬資料" };

    /* 特殊 1：七美機場 CMJ 實拍「上下到離站合屏」(在 dep/arr 模式同步顯示到站與離站) */
    if (THEME.extras?.splitArrDep && (view === "dep" || view === "arr")) {
      const topView = view === "arr" ? "arr" : "dep";
      const botView = view === "arr" ? "dep" : "arr";
      const topTitle = THEME.titleOf(topView, state.terminal);
      const botTitle = THEME.titleOf(botView, state.terminal);
      const topCols = THEME.columns(topView, state.terminal);
      const botCols = THEME.columns(botView, state.terminal);
      const topList = visibleFlights(topView).slice(0, per).map((f, i) => ({ type: "flight", flight: f, odd: i % 2 === 0 }));
      const botList = visibleFlights(botView).slice(0, per).map((f, i) => ({ type: "flight", flight: f, odd: i % 2 === 0 }));

      biStageEl.innerHTML = `
        <section class="bi-screen bi-screen--split" aria-label="${airport.zh} 航班資訊看板">
          <div class="bi-split-half is-primary">
            <header class="bi-header bi-header--caa">
              <div class="bi-header__title">
                <span class="bi-plane-box">${topView === "arr" ? PLANE_LANDING_SVG : PLANE_TAKEOFF_SVG}</span>
                <h1>${topTitle.zh} <span>${topTitle.en}</span></h1>
              </div>
              <div class="bi-header__right">
                <div class="source-pill bi-source-pill ${meta.isLive ? "is-live" : ""}" id="bi-source">${meta.zhText}</div>
                <span class="bi-clock bi-clock--green" id="bi-clock">--:--:--</span>
              </div>
            </header>
            ${renderBiTable(topCols, topList, topView, per, THEME.formats)}
          </div>
          <div class="bi-split-half">
            <header class="bi-header bi-header--caa">
              <div class="bi-header__title">
                <span class="bi-plane-box">${botView === "arr" ? PLANE_LANDING_SVG : PLANE_TAKEOFF_SVG}</span>
                <h1>${botTitle.zh} <span>${botTitle.en}</span></h1>
              </div>
              <div class="bi-header__right">
                <span class="bi-station-tag">${THEME.stationTag || ""}</span>
              </div>
            </header>
            ${renderBiTable(botCols, botList, botView, per, THEME.formats)}
          </div>
        </section>`;
      wireBiClockAdmin();
      tickClock();
      return;
    }

    /* 一般單螢幕分頁 */
    const list = visibleFlights(view);
    const pages = buildPages(list, per, false);
    const totalPages = pages.length;
    if (state.page >= totalPages) state.page = 0;
    const slots = pages[state.page];
    const frac = `${state.page + 1}/${totalPages}`;
    const cols = THEME.columns(view, state.terminal);
    const title = THEME.titleOf ? THEME.titleOf(view, state.terminal) : VIEWS[view];

    /* 特殊 2：金門尚義機場 KNH 天藍外框＋左側風獅爺《金門航空站》側欄 */
    if (THEME.extras?.kinmenSidebar) {
      const viewTag = view === "arr" ? "到站 ARRIVALS" : view === "belt" ? "行李轉盤 BELT" : view === "counter" ? "報到 CHECK-IN" : "離站 DEPARTURES";
      biStageEl.innerHTML = `
        <section class="bi-screen bi-screen--knh" aria-label="${airport.zh} 航班資訊看板">
          <div class="knh-shell">
            <aside class="knh-sidebar">
              <div class="knh-sidebar__head">
                <div class="knh-sidebar__title">《金門航空站》</div>
                <div class="knh-sidebar__sub">KINMEN AIRPORT · ${viewTag}</div>
              </div>
              ${WIND_LION_SVG}
              <div class="knh-info-card">
                <div class="knh-info-card__clock" id="bi-clock" title="點擊 5 下開啟管理頁">--:--</div>
                <div class="knh-info-card__row"><span>航空站狀態</span><strong>正常起降 OPEN</strong></div>
                <div class="knh-info-card__row"><span>頁次 Page</span><strong>${frac}</strong></div>
                <div class="source-pill bi-source-pill ${meta.isLive ? "is-live" : ""}" id="bi-source">${meta.zhText}</div>
              </div>
              <div class="knh-sidebar__foot">
                <div class="knh-sidebar__tag">【金讀小學堂】</div>
                <div class="knh-sidebar__tip">霧季期間請留意能見度與聯合候補叫號公告，祝您旅途平安！</div>
              </div>
            </aside>
            <div class="knh-main">
              ${renderBiTable(cols, slots, view, per, THEME.formats)}
              <div class="knh-bottom-bar">
                <span>KINMEN SHANGYI AIRPORT · KNH</span>
                <span class="knh-bottom-bar__wm">金門航空站</span>
              </div>
            </div>
          </div>
        </section>`;
      wireBiClockAdmin();
      tickClock();
      return;
    }

    /* 標準全版專屬看板（TSA / KHH / RMQ / HUN / TTT / TNN / CYI / MZG / LZN / MFK / KYD / GNI / WOT / HCN） */
    biStageEl.innerHTML = `
      <section class="bi-screen" aria-label="${airport.zh} 航班資訊看板">
        ${renderBiHeader(title, view, frac, meta)}
        <div class="bi-body-wrap">
          ${renderBiTable(cols, slots, view, per, THEME.formats, THEME.extras || {})}
        </div>
        ${renderBiFooter()}
      </section>`;
    wireBiClockAdmin();
    tickClock();
  }

  /* ---------- 主渲染入口 ---------- */
  function renderPage() {
    if (state.layout === "bilingual" && HAS_CUSTOM_BOARD) {
      screensEl.hidden = true;
      biStageEl.hidden = false;
      renderBilingualBoard();
      return;
    }

    biStageEl.hidden = true;
    screensEl.hidden = false;

    const per = airport.rowsPerPage || 20;
    root.style.setProperty("--rows-per-page", per);

    const list = visibleFlights(state.view);
    const pages = buildPages(list, per, true);
    const totalPages = pages.length;
    if (state.page >= totalPages) state.page = 0;

    const slots = pages[state.page];
    const frac = `${state.page + 1}/${totalPages}`;
    $("page-zh").textContent = frac;
    $("page-en").textContent = frac;

    if (!slots.length) {
      if (!hasLoadedOnce) {
        $("body-zh").innerHTML = `<div class="empty">航班資料載入中…</div>`;
        $("body-en").innerHTML = `<div class="empty">Loading Flight Information…</div>`;
      } else {
        $("body-zh").innerHTML = `<div class="empty">目前無航班資訊</div>`;
        $("body-en").innerHTML = `<div class="empty">No Flight Information</div>`;
      }
      return;
    }

    $("body-zh").innerHTML = slots.map((s) => renderSlotHTML(s, "zh", state.view)).join("");
    $("body-en").innerHTML = slots.map((s) => renderSlotHTML(s, "en", state.view)).join("");
  }

  function setView(view) {
    state.view = view;
    state.page = 0;
    state.cyclesShown = 0;
    root.dataset.view = view;
    const termSuffix = state.terminal ? ` (${state.terminal})` : "";
    $("title-zh").textContent = `${VIEWS[view].zh}${termSuffix}`;
    $("title-en").textContent = `${VIEWS[view].en}${termSuffix}`;
    document.title = `${VIEWS[view].zh} ${VIEWS[view].en}｜${airport.zh}`;
    document.querySelectorAll(".controls [data-view]").forEach((b) =>
      b.classList.toggle("is-active", b.dataset.view === view)
    );
    renderHeaders(view);
    renderPage();
  }

  function setTerminal(t) {
    state.terminal = t;
    state.page = 0;
    root.dataset.terminal = t || "";
    const url = new URL(location.href);
    t ? url.searchParams.set("terminal", t) : url.searchParams.delete("terminal");
    history.replaceState(null, "", url);
    document.querySelectorAll("#terminal-btns button").forEach((b) =>
      b.classList.toggle("is-active", (b.dataset.t || null) === t)
    );
    setView(state.view);
  }

  function setLayout(layout) {
    state.layout = LAYOUTS.includes(layout) ? layout : LAYOUTS[0];
    root.dataset.layout = state.layout;
    $("btn-layout").textContent = LAYOUT_LABELS[state.layout] || state.layout;
    if (airport) renderPage();
  }

  function nextPage() {
    const per = effectiveRowsPerPage();
    const useHourBars = !(state.layout === "bilingual" && HAS_CUSTOM_BOARD);
    const pages = buildPages(visibleFlights(state.view), per, useHourBars);
    state.page += 1;
    if (state.page >= pages.length) {
      state.page = 0;
      state.cyclesShown += 1;
      if (state.auto && state.cyclesShown >= MODE_SWITCH_CYCLES) {
        return setView(state.view === "dep" ? "arr" : "dep");
      }
    }
    renderPage();
  }

  /* ---------- 時鐘更新（支援桃機翻頁鐘、秒數鐘、紅字鐘與花蓮 5 座世界指針鐘） ---------- */
  function updateAnalogClocks(now) {
    const items = document.querySelectorAll(".hun-clock-item");
    if (!items.length) return;
    items.forEach((item) => {
      const tz = item.dataset.tz || "Asia/Taipei";
      try {
        const parts = new Intl.DateTimeFormat("en-GB", {
          timeZone: tz,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }).formatToParts(now);
        const h = Number(parts.find((p) => p.type === "hour")?.value || 0) % 12;
        const m = Number(parts.find((p) => p.type === "minute")?.value || 0);
        const s = Number(parts.find((p) => p.type === "second")?.value || 0);
        const hDeg = h * 30 + m * 0.5;
        const mDeg = m * 6 + s * 0.1;
        const sDeg = s * 6;
        item.querySelector(".is-hour")?.setAttribute("transform", `rotate(${hDeg} 50 50)`);
        item.querySelector(".is-min")?.setAttribute("transform", `rotate(${mDeg} 50 50)`);
        item.querySelector(".is-sec")?.setAttribute("transform", `rotate(${sDeg} 50 50)`);
      } catch (_) {}
    });
  }

  function tickClock() {
    const d = new Date();
    const hh = pad(d.getHours());
    const mm = pad(d.getMinutes());
    const ss = pad(d.getSeconds());
    $("zh-hh").textContent = hh;
    $("zh-mm").textContent = mm;
    $("en-hh").textContent = hh;
    $("en-mm").textContent = mm;

    const biClock = $("bi-clock");
    if (biClock) {
      if (THEME.clockFormat === "hhmmss") {
        biClock.textContent = `${hh}:${mm}:${ss}`;
      } else if (THEME.clockFormat === "hhmm-space") {
        biClock.textContent = `${hh} ${mm}`;
      } else {
        biClock.textContent = `${hh}:${mm}`;
      }
    }
    updateAnalogClocks(d);
  }

  /* ---------- 資料來源標示 ---------- */
  function renderSourceBadge() {
    if (typeof getFidsSourceMeta !== "function") return;
    const meta = getFidsSourceMeta();
    const elZh = $("source-zh");
    const elEn = $("source-en");
    const elBi = $("bi-source");
    if (elZh) {
      elZh.textContent = meta.zhText;
      elZh.classList.toggle("is-live", Boolean(meta.isLive));
    }
    if (elEn) {
      elEn.textContent = meta.enText;
      elEn.classList.toggle("is-live", Boolean(meta.isLive));
    }
    if (elBi) {
      elBi.textContent = meta.zhText;
      elBi.classList.toggle("is-live", Boolean(meta.isLive));
    }
  }

  /* ---------- 資料同步與智慧動態排程 ---------- */
  async function refreshData(force = false) {
    if (!force && typeof document !== "undefined" && document.visibilityState === "hidden") {
      clearTimeout(refreshTimer);
      return;
    }
    if (!force && !document.fullscreenElement && (Date.now() - lastInteractionAt > IDLE_PAUSE_MS)) {
      clearTimeout(refreshTimer);
      return;
    }
    try {
      const nextFlights = await airport.provider.load(force);
      const isAllStaleDay = flights.length > 0 && flights.every((f) => f.sched && (Date.now() - f.sched.getTime()) > 12 * 3600000);
      if (Array.isArray(nextFlights) && (nextFlights.length > 0 || !hasLoadedOnce || flights.length === 0 || isAllStaleDay)) {
        flights = nextFlights;
      }
      hasLoadedOnce = true;
      renderSourceBadge();
      renderPage();
    } catch (err) {
      hasLoadedOnce = true;
      console.error("[FIDS] 資料更新失敗，沿用現有資料", err);
      renderPage();
    }
    scheduleNextRefresh();
  }

  function scheduleNextRefresh() {
    clearTimeout(refreshTimer);
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      return;
    }
    const sec = airport?.provider?.refreshSeconds || 900;
    refreshTimer = setTimeout(() => refreshData(false), sec * 1000);
  }

  function markUserActive() {
    const wasIdle = Date.now() - lastInteractionAt > IDLE_PAUSE_MS;
    lastInteractionAt = Date.now();
    if (wasIdle) {
      refreshData(false);
    }
  }

  /* ---------- 隱藏版管理員捷徑（連點時鐘 5 下 或 Alt+Shift+A 進入 admin.html） ---------- */
  let adminClickCount = 0;
  let adminClickTimer = null;
  function onClockClick() {
    adminClickCount += 1;
    clearTimeout(adminClickTimer);
    if (adminClickCount >= 5) {
      adminClickCount = 0;
      window.location.href = "admin.html";
      return;
    }
    adminClickTimer = setTimeout(() => { adminClickCount = 0; }, 2200);
  }

  function wireBiClockAdmin() {
    const el = $("bi-clock");
    if (el && !el.dataset.wired) {
      el.dataset.wired = "1";
      el.addEventListener("click", onClockClick);
    }
  }

  function initHiddenAdminTrigger() {
    $("clock-zh")?.addEventListener("click", onClockClick);
    $("clock-en")?.addEventListener("click", onClockClick);
    wireBiClockAdmin();
  }

  /* ---------- 啟動流程 ---------- */
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error(`無法載入 ${src}`));
      document.head.appendChild(s);
    });
  }

  async function boot() {
    root.dataset.theme = THEME.theme;
    root.dataset.airport = CODE;

    try {
      await loadScript(`airports/${CODE.toLowerCase()}.js?v=9`);
    } catch (_) {}
    airport = AIRPORTS[CODE];
    if (!airport || !airport.provider) {
      screensEl.hidden = false;
      biStageEl.hidden = true;
      $("body-zh").innerHTML = `<div class="empty">${CODE} 機場看板尚未製作</div>`;
      $("body-en").innerHTML = `<div class="empty">Board for ${CODE} is not available yet</div>`;
      return;
    }

    const tb = $("terminal-btns");
    const terms = Object.keys(airport.terminals || {});
    tb.innerHTML = [
      `<button data-t="">全部 All</button>`,
      ...terms.map((t) => `<button data-t="${t}">${t}</button>`),
    ].join("");
    tb.querySelectorAll("button").forEach((b) =>
      b.addEventListener("click", () => setTerminal(b.dataset.t || null))
    );

    const v = (params.get("view") || "dep").toLowerCase();
    state.auto = v === "auto";
    state.view = VIEWS[v] ? v : "dep";
    if (state.terminal && !(airport.terminals && airport.terminals[state.terminal])) {
      state.terminal = null;
    }
    root.dataset.view = state.view;
    root.dataset.terminal = state.terminal || "";
    $("btn-auto").classList.toggle("is-active", state.auto);
    setLayout(state.layout);

    await refreshData(false);
    setTerminal(state.terminal);

    tickClock();
    setInterval(tickClock, 1000);
    setInterval(nextPage, (airport.pageSeconds || 10) * 1000);

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        lastInteractionAt = Date.now();
        refreshData(false);
      } else {
        clearTimeout(refreshTimer);
      }
    });

    bindControls();
    initHiddenAdminTrigger();
  }

  function bindControls() {
    document.querySelectorAll(".controls [data-view]").forEach((b) =>
      b.addEventListener("click", () => {
        state.auto = false;
        $("btn-auto").classList.remove("is-active");
        setView(b.dataset.view);
      })
    );
    $("btn-auto").addEventListener("click", toggleAuto);
    $("btn-layout").addEventListener("click", () => {
      const idx = (LAYOUTS.indexOf(state.layout) + 1) % LAYOUTS.length;
      setLayout(LAYOUTS[idx]);
    });
    $("btn-fullscreen").addEventListener("click", toggleFullscreen);

    let hideTimer;
    window.addEventListener("mousemove", () => {
      markUserActive();
      root.classList.add("show-controls");
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => root.classList.remove("show-controls"), 2800);
    });

    const keyView = { d: "dep", a: "arr", b: "belt", c: "counter" };
    window.addEventListener("keydown", (e) => {
      markUserActive();
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === "a") {
        window.location.href = "admin.html";
        return;
      }
      if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
      const k = e.key.toLowerCase();
      if (keyView[k]) {
        state.auto = false;
        $("btn-auto").classList.remove("is-active");
        setView(keyView[k]);
      } else if (k === "f") toggleFullscreen();
      else if (k === "l") {
        const idx = (LAYOUTS.indexOf(state.layout) + 1) % LAYOUTS.length;
        setLayout(LAYOUTS[idx]);
      } else if (k === " ") {
        e.preventDefault();
        toggleAuto();
      } else if (k === "1" || k === "2") {
        const terms = Object.keys(airport.terminals || {});
        const target = terms[Number(k) - 1];
        if (target) setTerminal(target);
      } else if (k === "0") setTerminal(null);
      else if (e.key === "ArrowRight") nextPage();
    });
  }

  function toggleAuto() {
    if (!["dep", "arr"].includes(state.view)) return;
    state.auto = !state.auto;
    state.cyclesShown = 0;
    $("btn-auto").classList.toggle("is-active", state.auto);
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }

  boot();
})();
