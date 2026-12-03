/* ==========================================================
 * 台灣機場 FIDS 首頁核心：
 *   1. 依內政部國土測繪中心地形底圖 (js/taiwan-map.js) 與 17 座機場實際經緯度
 *      繪製雷達空域台灣地圖、零交叉拉出導引線與兩側機場選擇卡片。
 *   2. 支援滑鼠聯動高亮、座標即時讀數、分類篩選（全部／國際／本島／離島）、
 *      點擊開啟機場看板啟動面板（含航廈切換與出發／抵達／輪播／轉盤／櫃檯直達）。
 *   3. 同時保留「卡片列表」檢視與響應式行動版精準裁切地圖。
 * ========================================================== */
(() => {
  const MAP = window.TAIWAN_MAP;
  const $ = (id) => document.getElementById(id);

  const mapSvg = $("map-svg");
  const calloutsEl = $("map-callouts");
  const mobileListEl = $("mobile-list");
  const gridEl = $("airport-grid");
  const mapStageEl = $("map-stage");
  const gridStageEl = $("grid-stage");
  const readoutEl = $("map-readout");
  const launcherEl = $("launcher");
  const launcherBackdropEl = $("launcher-backdrop");
  const launcherBarEl = $("launcher-bar");
  const launcherBodyEl = $("launcher-body");
  const launcherCloseEl = $("launcher-close");

  const DEFAULT_TIP = "移至縣市區域、光點或卡片皆可選取，點擊開啟看板。";

  const airportMap = new Map(AIRPORT_LIST.map((a) => [a.code, a]));
  const state = {
    mode: new URLSearchParams(location.search).get("view") === "grid" ? "grid" : "map",
    filter: "all",
    hot: null,
    selected: null,
    launcherTerm: "",
  };

  /* 行動版地圖內小字標籤微調位移，避免相鄰機場重疊 */
  const MINI_LABEL_OFFSET = {
    MFK: [14, -6],
    LZN: [-46, 12],
    TPE: [-44, -6],
    TSA: [14, 4],
    KNH: [14, 4],
    RMQ: [-44, 4],
    HUN: [-44, 4],
    MZG: [-44, -6],
    CYI: [14, 4],
    WOT: [-44, 4],
    CMJ: [-44, 14],
    TNN: [-44, 4],
    TTT: [-44, 4],
    GNI: [14, 4],
    KHH: [-44, 12],
    HCN: [-44, 12],
    KYD: [14, 4],
  };

  function accentOf(a) {
    return a.accent || (["TPE", "TSA", "KHH", "RMQ"].includes(a.code) ? "#0055cc" : "#008891");
  }

  function groupOf(code) {
    return MAP?.airports?.[code]?.group || "domestic";
  }

  function matchesFilter(code) {
    if (state.filter === "all") return true;
    return groupOf(code) === state.filter;
  }

  /* ==================== 1. 繪製台灣地圖 SVG ==================== */
  function buildMapSVG() {
    if (!MAP || !mapSvg) return;

    const gratLines = [];
    for (const lon of MAP.graticule.lons) {
      gratLines.push(`<line class="map-grat-line" x1="${lon.x}" y1="22" x2="${lon.x}" y2="978"/>`);
      gratLines.push(`<text class="map-grat-label" x="${lon.x + 5}" y="34">${lon.deg}°E</text>`);
    }
    for (const lat of MAP.graticule.lats) {
      gratLines.push(`<line class="map-grat-line" x1="406" y1="${lat.y}" x2="1194" y2="${lat.y}"/>`);
      gratLines.push(`<text class="map-grat-label" x="414" y="${lat.y - 6}">${lat.deg}°N</text>`);
    }

    const zones = [];
    const leaders = [];
    const beacons = [];

    for (const a of AIRPORT_LIST) {
      const geo = MAP.airports[a.code];
      if (!geo) continue;
      const accent = accentOf(a);
      const isIntl = geo.group === "intl";
      const zonePath = MAP.zones && MAP.zones[a.code];
      if (zonePath) {
        zones.push(`
          <path class="map-zone ${isIntl ? "is-intl" : ""}"
            data-code="${a.code}"
            style="--accent:${accent}"
            d="${zonePath}"
            role="button"
            aria-label="${geo.region || a.city} · ${a.code} ${a.zh}"/>`);
      }

      const d = geo.line.map((pt, idx) => `${idx === 0 ? "M" : "L"}${pt[0]} ${pt[1]}`).join(" ");
      const endPt = geo.line[geo.line.length - 1];

      leaders.push(`
        <g class="leader-group ${isIntl ? "is-intl" : ""}" data-code="${a.code}" style="--accent:${accent}">
          <path class="leader-hit" d="${d}"/>
          <path class="leader-glow" d="${d}"/>
          <path class="leader-line" d="${d}"/>
          <circle class="leader-anchor" cx="${endPt[0]}" cy="${endPt[1]}" r="${isIntl ? 4.2 : 3.4}"/>
        </g>`);

      const [ox, oy] = MINI_LABEL_OFFSET[a.code] || [14, 4];
      const ringR = isIntl ? 9.4 : 6.8;
      const coreR = isIntl ? 4.0 : 3.0;
      const hitR = (a.code === "MFK" || a.code === "LZN") ? 13 : (a.code === "WOT" || a.code === "CMJ" ? 18 : 22);
      beacons.push(`
        <g class="map-beacon ${isIntl ? "is-intl" : ""}" data-code="${a.code}" style="--accent:${accent}" tabindex="0" role="button" aria-label="${a.code} ${a.zh}">
          ${isIntl ? `<circle class="beacon-pulse" cx="${geo.x}" cy="${geo.y}" r="${ringR + 1.5}"/>` : ""}
          <circle class="beacon-ring" cx="${geo.x}" cy="${geo.y}" r="${ringR}"/>
          <circle class="beacon-core" cx="${geo.x}" cy="${geo.y}" r="${coreR}"/>
          <text class="beacon-code-mini" x="${(geo.x + ox).toFixed(1)}" y="${(geo.y + oy).toFixed(1)}">${a.code}</text>
          <circle class="beacon-hit" cx="${geo.x}" cy="${geo.y}" r="${hitR}"/>
        </g>`);
    }

    mapSvg.innerHTML = `
      <defs>
        <linearGradient id="tw-land-grad" x1="0" y1="0" x2=".6" y2="1">
          <stop offset="0%" stop-color="#193b66"/>
          <stop offset="52%" stop-color="#11294a"/>
          <stop offset="100%" stop-color="#0b1d36"/>
        </linearGradient>
      </defs>

      <!-- 雷達距離同心圓與經緯格線 -->
      <g class="map-grid-layer" aria-hidden="true">
        <circle class="map-radar-ring" cx="900" cy="560" r="155"/>
        <circle class="map-radar-ring" cx="900" cy="560" r="300"/>
        <circle class="map-radar-ring" cx="900" cy="560" r="445"/>
        ${gratLines.join("")}
      </g>

      <!-- 海域與離島群標示 -->
      <g class="map-labels-layer" aria-hidden="true">
        <text class="map-water-label" x="632" y="340" text-anchor="middle">臺灣海峽</text>
        <text class="map-water-en" x="632" y="362" text-anchor="middle">TAIWAN STRAIT</text>
        <text class="map-water-label" x="1146" y="458" text-anchor="middle">太平洋</text>
        <text class="map-water-en" x="1146" y="480" text-anchor="middle">PACIFIC OCEAN</text>
        <text class="map-island-tag" x="778" y="58" text-anchor="middle">馬祖</text>
        <text class="map-island-tag" x="485" y="472" text-anchor="middle">金門</text>
        <text class="map-island-tag" x="658" y="592" text-anchor="middle">澎湖</text>
        <text class="map-island-tag" x="1047" y="814" text-anchor="middle">綠島</text>
        <text class="map-island-tag" x="1058" y="944" text-anchor="middle">蘭嶼</text>
      </g>

      <!-- 臺灣本島與離島地形底圖 -->
      <g class="map-land-layer">
        <path class="map-land-glow" d="${MAP.land}"/>
        <path class="map-land" d="${MAP.land}"/>
        <path class="map-borders" d="${MAP.borders}"/>
      </g>

      <!-- 17 座機場所在縣市／離島互動熱區（滑鼠移入整區即高亮並可點擊） -->
      <g class="map-zones-layer">${zones.join("")}</g>

      <!-- 17 條無交叉拉出導引線 -->
      <g class="map-leaders-layer">${leaders.join("")}</g>

      <!-- 17 座機場實際座標光點 -->
      <g class="map-beacons-layer">${beacons.join("")}</g>
    `;
  }

  /* ==================== 2. 兩側拉出機場卡片與行動清單 ==================== */
  function buildCallouts() {
    if (!MAP || !calloutsEl) return;

    const chips = [];
    for (const a of AIRPORT_LIST) {
      const geo = MAP.airports[a.code];
      if (!geo) continue;
      const accent = accentOf(a);
      const isIntl = geo.group === "intl";
      const topPct = ((geo.cy / MAP.height) * 100).toFixed(3);
      chips.push(`
        <button type="button"
          class="map-chip map-chip--${geo.side} ${isIntl ? "is-intl" : ""}"
          data-code="${a.code}"
          style="top:${topPct}%;--accent:${accent}"
          title="點擊選擇 ${a.zh} (${a.code}) 看板；雙擊直接進入">
          <span class="map-chip__main">
            <span class="map-chip__top">
              <span class="map-chip__code">${a.code}</span>
              <span class="map-chip__name">${geo.short || a.alias || a.zh}</span>
              ${isIntl ? `<span class="map-chip__intl">國際</span>` : ""}
            </span>
            <span class="map-chip__style">
              <span class="map-chip__dot"></span>
              <span>${a.styleLabel || a.city}</span>
            </span>
          </span>
          <span class="map-chip__go" aria-hidden="true">→</span>
        </button>`);
    }
    calloutsEl.innerHTML = chips.join("");
  }

  function buildMobileList() {
    if (!mobileListEl) return;
    mobileListEl.innerHTML = AIRPORT_LIST.filter((a) => matchesFilter(a.code)).map((a) => {
      const geo = MAP?.airports?.[a.code];
      const accent = accentOf(a);
      return `
        <button type="button" class="m-chip" data-code="${a.code}" style="--accent:${accent}">
          <div>
            <div class="m-chip__code">${a.code}</div>
            <div class="m-chip__name">${geo?.short || a.alias || a.zh}</div>
            <div class="m-chip__sub">${a.styleLabel || a.city}</div>
          </div>
        </button>`;
    }).join("");
  }

  /* ==================== 3. 完整卡片列表（模式 B） ==================== */
  function boardLinksHTML(a) {
    const def = AIRPORTS[a.code] || a;
    const terms = Object.entries(def.terminals || {});
    const q = (extra) => `board.html?airport=${a.code}${extra}`;
    const groups = [
      { label: terms.length ? "全部航廈 All" : "航班看板 Boards", term: "" },
      ...terms.map(([k, v]) => ({ label: `${v.zh} ${k}`, term: `&terminal=${k}` })),
    ];
    return `
      <div class="links">
        ${groups.map((g) => `
          <div class="links__row">
            <span class="links__label">${g.label}</span>
            <a href="${q(g.term + "&view=auto")}">出入境輪播</a>
            <a href="${q(g.term + "&view=dep")}">出發</a>
            <a href="${q(g.term + "&view=arr")}">抵達</a>
            <a href="${q(g.term + "&view=belt")}">行李轉盤</a>
            <a href="${q(g.term + "&view=counter")}">報到櫃檯</a>
          </div>`).join("")}
      </div>`;
  }

  function buildGridCards() {
    if (!gridEl) return;
    gridEl.innerHTML = AIRPORT_LIST.filter((a) => matchesFilter(a.code)).map((a) => {
      const ready = a.status === "ready";
      const accent = accentOf(a);
      const styleBadge = a.styleLabel
        ? `<span class="card__style" style="--style-dot:${accent}">${a.styleLabel}</span>`
        : "";
      return `
        <article class="card ${ready ? "is-ready" : "is-soon"}" style="--accent:${accent}" id="card-${a.code}">
          <div class="card__top">
            <span class="card__code">${a.code}</span>
            <span class="card__badge">${ready ? "已啟用" : "即將推出"}</span>
          </div>
          <h2 class="card__zh">${a.zh}</h2>
          <p class="card__en">${a.alias && a.alias !== a.zh ? `${a.alias} · ` : ""}${a.en}</p>
          ${styleBadge}
          ${ready ? boardLinksHTML(a) : `<p class="card__soon">此機場的看板尚未製作</p>`}
        </article>`;
    }).join("");
  }

  /* ==================== 4. 聯動高亮與狀態同步 ==================== */
  function syncMapHighlight() {
    const focus = state.hot || state.selected;

    document.querySelectorAll(".map-zone, .leader-group, .map-beacon, .map-chip").forEach((el) => {
      const c = el.dataset.code;
      const inFilter = matchesFilter(c);
      const isHot = c === state.hot;
      const isSel = c === state.selected;
      el.classList.toggle("is-hot", isHot);
      el.classList.toggle("is-selected", isSel);
      const dimmed = !inFilter || (focus && c !== focus && !isSel);
      el.classList.toggle("is-dimmed", Boolean(dimmed));
    });

    if (readoutEl) {
      if (focus && airportMap.has(focus)) {
        const a = airportMap.get(focus);
        const geo = MAP?.airports?.[focus];
        const coord = geo ? `${geo.lat.toFixed(2)}°N, ${geo.lon.toFixed(2)}°E` : "";
        const reg = geo?.region ? `${geo.region} · ` : "";
        readoutEl.innerHTML = `<strong>${a.code}</strong> ${a.zh}<br/>${reg}${coord}`;
      } else {
        readoutEl.textContent = DEFAULT_TIP;
      }
    }
  }

  /* ==================== 5. 機場看板啟動面板 (Dialog) ==================== */
  function renderLauncher(code) {
    const a = airportMap.get(code);
    if (!a) return;
    const def = AIRPORTS[code] || a;
    const geo = MAP?.airports?.[code];
    const accent = accentOf(a);
    const terms = Object.entries(def.terminals || {});
    if (state.launcherTerm && !def.terminals?.[state.launcherTerm]) {
      state.launcherTerm = "";
    }

    const termQ = state.launcherTerm ? `&terminal=${encodeURIComponent(state.launcherTerm)}` : "";
    const urlOf = (extra) => `board.html?airport=${code}${termQ}${extra}`;
    const coordStr = geo ? `${geo.lat.toFixed(4)}°N, ${geo.lon.toFixed(4)}°E` : "";

    launcherBarEl.style.setProperty("--accent", accent);
    launcherEl.style.setProperty("--accent", accent);

    const termSection = terms.length ? `
      <div class="launcher__sec">
        <div class="launcher__sec-title">選擇航廈 Terminal</div>
        <div class="launcher__terms">
          <button type="button" class="term-pill ${state.launcherTerm === "" ? "is-active" : ""}" data-term="">全部航廈 All</button>
          ${terms.map(([k, v]) => `
            <button type="button" class="term-pill ${state.launcherTerm === k ? "is-active" : ""}" data-term="${k}">${v.zh} (${k})</button>
          `).join("")}
        </div>
      </div>` : "";

    const primaryLabel = code === "TPE"
      ? "開啟桃園實景雙螢幕看板 →"
      : `開啟 ${geo?.short || a.alias || a.zh} 實景原貌看板 →`;

    launcherBodyEl.innerHTML = `
      <div class="launcher__eyebrow">
        <span class="launcher__code">${a.code}</span>
        ${coordStr ? `<span class="launcher__coord">${coordStr}</span>` : ""}
      </div>
      <h2 class="launcher__zh" id="launcher-title">${a.zh}</h2>
      <p class="launcher__en">${a.alias && a.alias !== a.zh ? `${a.alias} · ` : ""}${a.en}</p>
      ${a.styleLabel ? `<div class="launcher__style"><i></i>${a.styleLabel}</div>` : ""}

      <a class="launcher__cta" href="${urlOf("&view=dep")}">${primaryLabel}</a>

      ${termSection}

      <div class="launcher__sec">
        <div class="launcher__sec-title">指定看板模式 Display Mode</div>
        <div class="launcher__views">
          <a href="${urlOf("&view=dep")}">出發航班 <span>Departure</span></a>
          <a href="${urlOf("&view=arr")}">抵達航班 <span>Arrival</span></a>
          <a href="${urlOf("&view=auto")}">出入境輪播 <span>Auto Cycle</span></a>
          <a href="${urlOf("&view=belt")}">行李轉盤 <span>Baggage</span></a>
          <a href="${urlOf("&view=counter")}" class="${code === "TPE" ? "is-wide" : ""}">報到櫃檯 <span>Check-in</span></a>
          ${code !== "TPE" ? `<a href="${urlOf("&view=dep&layout=dual")}">桃機雙螢幕版 <span>Dual Screen</span></a>` : ""}
        </div>
      </div>
    `;

    launcherBodyEl.querySelectorAll(".term-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.launcherTerm = btn.dataset.term || "";
        renderLauncher(code);
      });
    });
  }

  function openLauncher(code) {
    state.selected = code;
    state.launcherTerm = "";
    renderLauncher(code);
    launcherBackdropEl.hidden = false;
    launcherEl.hidden = false;
    syncMapHighlight();
    launcherCloseEl?.focus();
  }

  function closeLauncher() {
    state.selected = null;
    launcherBackdropEl.hidden = true;
    launcherEl.hidden = true;
    syncMapHighlight();
  }

  /* ==================== 6. 模式、篩選與事件綁定 ==================== */
  function setMode(mode) {
    state.mode = mode === "grid" ? "grid" : "map";
    document.body.dataset.mode = state.mode;
    mapStageEl.hidden = state.mode !== "map";
    gridStageEl.hidden = state.mode !== "grid";
    document.querySelectorAll(".mode-btn").forEach((b) =>
      b.classList.toggle("is-active", b.dataset.mode === state.mode)
    );
  }

  function setFilter(filter) {
    state.filter = filter || "all";
    document.querySelectorAll("#filter-group .pill").forEach((b) =>
      b.classList.toggle("is-active", b.dataset.filter === state.filter)
    );
    syncMapHighlight();
    buildMobileList();
    buildGridCards();
  }

  function bindInteractiveCodes(container) {
    if (!container) return;
    container.addEventListener("mouseover", (e) => {
      const el = e.target.closest("[data-code]");
      const code = el?.dataset.code || null;
      if (code !== state.hot) {
        state.hot = code;
        syncMapHighlight();
      }
    });
    container.addEventListener("mouseout", (e) => {
      const related = e.relatedTarget?.closest?.("[data-code]");
      if (!related && state.hot !== null) {
        state.hot = null;
        syncMapHighlight();
      }
    });
    container.addEventListener("click", (e) => {
      const el = e.target.closest("[data-code]");
      if (!el) return;
      const code = el.dataset.code;
      if (e.ctrlKey || e.metaKey) {
        window.open(`board.html?airport=${code}&view=dep`, "_blank");
        return;
      }
      openLauncher(code);
    });
    container.addEventListener("dblclick", (e) => {
      const el = e.target.closest("[data-code]");
      if (!el) return;
      window.location.href = `board.html?airport=${el.dataset.code}&view=dep`;
    });
    container.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const el = e.target.closest("[data-code]");
      if (!el) return;
      e.preventDefault();
      openLauncher(el.dataset.code);
    });
  }

  /* 響應式裁切 SVG viewBox：桌機 1600×1000（含兩側拉出卡），行動版緊貼台灣與離島 */
  const mobileMq = window.matchMedia("(max-width: 1024px)");
  function syncViewBox() {
    if (!mapSvg) return;
    mapSvg.setAttribute("viewBox", mobileMq.matches ? "430 35 775 930" : "0 0 1600 1000");
  }
  mobileMq.addEventListener("change", syncViewBox);

  /* 即時台灣時鐘 + 連點 5 下進入 admin.html */
  function tickClock() {
    const el = $("hub-clock");
    if (!el) return;
    try {
      el.textContent = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Taipei",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(new Date()) + " TST";
    } catch (_) {
      const d = new Date();
      const p = (n) => String(n).padStart(2, "0");
      el.textContent = `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    }
  }

  let adminClicks = 0;
  let adminTimer = null;
  $("hub-clock")?.addEventListener("click", () => {
    adminClicks += 1;
    clearTimeout(adminTimer);
    if (adminClicks >= 5) {
      adminClicks = 0;
      window.location.href = "admin.html";
      return;
    }
    adminTimer = setTimeout(() => { adminClicks = 0; }, 2200);
  });

  /* 綁定控制列與對話框 */
  document.querySelectorAll("#filter-group .pill").forEach((b) =>
    b.addEventListener("click", () => setFilter(b.dataset.filter))
  );
  document.querySelectorAll(".mode-btn").forEach((b) =>
    b.addEventListener("click", () => setMode(b.dataset.mode))
  );
  launcherCloseEl?.addEventListener("click", closeLauncher);
  launcherBackdropEl?.addEventListener("click", closeLauncher);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !launcherEl.hidden) closeLauncher();
  });

  bindInteractiveCodes(mapSvg);
  bindInteractiveCodes(calloutsEl);
  bindInteractiveCodes(mobileListEl);

  /* 初始化（支援 ?airport=CODE 預先開啟啟動面板） */
  buildMapSVG();
  buildCallouts();
  buildMobileList();
  buildGridCards();
  syncViewBox();
  setMode(state.mode);
  syncMapHighlight();
  tickClock();
  setInterval(tickClock, 1000);
  const preSelect = (new URLSearchParams(location.search).get("select") || "").toUpperCase();
  if (preSelect && airportMap.has(preSelect)) {
    openLauncher(preSelect);
  }
})();
