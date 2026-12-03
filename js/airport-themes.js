/* ==========================================================
 * 台灣 17 座機場真實 FIDS 看板樣式設定表
 * 依據各航空站實景照片還原配色、版型、欄位順序、字體、時鐘與跑馬燈
 * ========================================================== */
(() => {
  /* 共用小圖示（花蓮機場圓框欄位圖示等） */
  const HUN_ICONS = {
    airline: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><path d="M7 14l10-5-2 7-3-2-3 2 1-3z" fill="currentColor" stroke="none"/></svg>`,
    flight:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="17" rx="2.5"/><path d="M8 2v4M16 2v4M3 9h18"/><path d="M8 15l8-3-1.5 4.5-2.5-1.2-2 1.2z" fill="currentColor" stroke="none"/></svg>`,
    dest:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h10M7 14h6"/></svg>`,
    counter: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="7" r="3"/><path d="M5 19v-3a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v3M3 19h18"/></svg>`,
    std:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 9h18M7 13h3M14 13h3M7 17h3M14 17h3"/></svg>`,
    est:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3.5 2.2"/></svg>`,
    gate:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 12h6M13 9l3 3-3 3"/></svg>`,
    status:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8 10l2 2 5-5M8 15h8"/></svg>`,
  };

  /* 通用民航局小型場站欄位（CYI / MFK / CMJ / KYD / GNI / WOT） */
  function caaSimpleCols(view, opts = {}) {
    const withDot = opts.dot ? "." : "";
    const includeGate = opts.gate !== false;
    const isDep = view === "dep" || view === "counter";
    const cityLabel = isDep ? { zh: "目的地", en: "Destination" } : { zh: "起飛地", en: "Origin" };
    const schedLabel = isDep
      ? { zh: "表定離站", en: `STD${withDot}` }
      : { zh: "表定到站", en: `STA${withDot}` };
    const estLabel = isDep
      ? { zh: "預計/實際", en: `ETD/ATD${withDot}` }
      : { zh: "預計/實際", en: `ETA/ATA${withDot}` };
    const gateLabel = view === "belt"
      ? { zh: "轉盤", en: "Belt" }
      : view === "counter"
      ? { zh: "櫃檯", en: "Counter" }
      : { zh: "登機門", en: "Gate" };

    if (!includeGate) {
      return [
        { key: "airline", zh: "航空公司", en: "Airline",     width: "21%" },
        { key: "flight",  zh: "班次",     en: "Flight",      width: "12%", cls: "center" },
        { key: "city",    zh: cityLabel.zh, en: cityLabel.en, width: "22%" },
        { key: "sched",   zh: schedLabel.zh, en: schedLabel.en, width: "13%", cls: "center" },
        { key: "est",     zh: estLabel.zh, en: estLabel.en,  width: "14%", cls: "center" },
        { key: "status",  zh: "狀態",     en: "Status",      width: "18%" },
      ];
    }
    return [
      { key: "airline", zh: "航空公司", en: "Airline",     width: "20%" },
      { key: "flight",  zh: "班次",     en: "Flight",      width: "11%", cls: "center" },
      { key: "city",    zh: cityLabel.zh, en: cityLabel.en, width: "21%" },
      { key: "sched",   zh: schedLabel.zh, en: schedLabel.en, width: "12%", cls: "center" },
      { key: "est",     zh: estLabel.zh, en: estLabel.en,  width: "12%", cls: "center" },
      { key: "gate",    zh: gateLabel.zh, en: gateLabel.en, width: "8%",  cls: "center" },
      { key: "status",  zh: "狀態",     en: "Status",      width: "16%" },
    ];
  }

  /* 各機場真實 FIDS 主題定義 */
  const AIRPORT_THEMES = {
    /* 1. 桃園國際機場 TPE — 保持 100% 原版雙螢幕深藍貫穿登機門＋整點藍光條 */
    TPE: {
      theme: "tpe",
      defaultLayout: "dual",
      rowsPerPage: 20,
      hourDividers: true,
      headerMode: "tpe",
    },

    /* 2. 臺北松山國際機場 TSA — 鎧應 Cayin 單螢幕雙語（出發暖橘 #DE8A2A / 抵達青綠 #228884） */
    TSA: {
      theme: "tsa",
      defaultLayout: "bilingual",
      rowsPerPage: 8,
      hourDividers: false,
      headerMode: "cayin",
      clockFormat: "hhmm",
      titleOf(view, terminal) {
        const prefixZh = terminal === "T1" ? "國際線" : terminal === "T2" ? "國內線" : "松山機場";
        const prefixEn = terminal === "T1" ? "International " : terminal === "T2" ? "Domestic " : "Songshan ";
        if (view === "dep")     return { zh: terminal === "T1" ? "國際線出境" : terminal === "T2" ? "國內線離站" : "出境／離站航班", en: `${prefixEn}Departures` };
        if (view === "arr")     return { zh: terminal === "T1" ? "國際線入境" : terminal === "T2" ? "國內線到站" : "入境／到站航班", en: `${prefixEn}Arrivals` };
        if (view === "belt")    return { zh: `${prefixZh}行李轉盤`, en: `${prefixEn}Baggage Claim` };
        return { zh: `${prefixZh}報到櫃台`, en: `${prefixEn}Check-In` };
      },
      columns(view) {
        if (view === "arr") {
          return [
            { key: "airline", zh: "航空公司", en: "Airlines", width: "22%" },
            { key: "flight",  zh: "班次",     en: "Flight",   width: "13%", cls: "center" },
            { key: "city",    zh: "起飛地",   en: "From",     width: "23%" },
            { key: "sched",   zh: "表定時間", en: "STA",      width: "12%", cls: "center" },
            { key: "est",     zh: "改時",     en: "EST",      width: "12%", cls: "center" },
            { key: "status",  zh: "狀態",     en: "Status",   width: "18%", cls: "center" },
          ];
        }
        const midCol = view === "belt"
          ? { key: "gate", zh: "行李轉盤", en: "Belt", width: "10%", cls: "center" }
          : view === "counter"
          ? { key: "gate", zh: "報到櫃台", en: "Check In", width: "10%", cls: "center" }
          : { key: "gate", zh: "登機門", en: "Gate", width: "10%", cls: "center" };
        const isDep = view === "dep" || view === "counter";
        return [
          { key: "airline", zh: "航空公司", en: "Airlines", width: "20%" },
          { key: "flight",  zh: "班次",     en: "Flight",   width: "13%", cls: "center" },
          { key: "city",    zh: isDep ? "目的地" : "起飛地", en: isDep ? "To" : "From", width: "21%" },
          { key: "sched",   zh: "表定時間", en: isDep ? "STD" : "STA", width: "10%", cls: "center" },
          midCol,
          { key: "est",     zh: "改時",     en: "EST",      width: "10%", cls: "center" },
          { key: "status",  zh: "狀態",     en: "Status",   width: "16%", cls: "center" },
        ];
      },
      formats: {
        airline: "pill-full",
        flightNo: "hyphen",
        city: "zh-en",
        time: "colon",
        estAlways: true,
        status: "tsa-pill",
      },
      marquee: "臺北松山機場提醒您：禁止攜帶電子煙或加熱菸入境，行動電源與鋰電池請隨身攜帶勿託運。｜Taipei Songshan Airport wishes you a pleasant journey.",
      bezelBrand: { left: "鎧應 數位看板解決方案", right: "TSA FIDS" },
    },

    /* 3. 高雄國際機場（小港機場）KHH — 經典綠／藍圓拱頂條＋KHH翼徽＋4碼無冒號時間＋中文IATA＋綠/藍登機門方塊 */
    KHH: {
      theme: "khh",
      defaultLayout: "bilingual",
      rowsPerPage: 10,
      hourDividers: false,
      headerMode: "khh-arch",
      clockFormat: "hhmm",
      titleOf(view, terminal) {
        const intl = terminal === "I" ? "國際線" : terminal === "D" ? "國內線" : "";
        if (view === "dep")     return { zh: `${intl || "國際線"}出境`, en: "DEPARTURES" };
        if (view === "arr")     return { zh: `${intl}入境`, en: "ARRIVALS" };
        if (view === "belt")    return { zh: `${intl}行李轉盤`, en: "BAGGAGE CLAIM" };
        return { zh: `${intl}報到櫃檯`, en: "CHECK-IN" };
      },
      columns(view) {
        const isDep = view === "dep" || view === "counter";
        const gateCol = view === "belt"
          ? { key: "gate", zh: "轉盤", en: "BELT", width: "9%", cls: "center" }
          : view === "counter"
          ? { key: "gate", zh: "櫃檯", en: "CNTR", width: "9%", cls: "center" }
          : { key: "gate", zh: "機門", en: "GATE", width: "9%", cls: "center" };
        return [
          { key: "airline", zh: "航空公司", en: "Airlines", width: "19%" },
          { key: "flight",  zh: "航機班次", en: isDep ? "Flt No." : "Flight No.", width: "13%" },
          { key: "city",    zh: isDep ? "目的地點" : "來自地點", en: isDep ? "Dest" : "From", width: "19%" },
          { key: "sched",   zh: "表定",     en: isDep ? "STD" : "STA", width: "10%", cls: "center" },
          gateCol,
          { key: "status",  zh: "航班狀態", en: "Flt Status", width: "30%" },
        ];
      },
      formats: {
        airline: "banner",
        flightNo: "hyphen",
        city: "zh-iata",
        time: "compact",
        gateStyle: "khh-square",
        status: "khh-text",
      },
    },

    /* 4. 臺中國際機場（清泉崗機場）RMQ — 航廈分色：國際線電光紫 #9B35FE / 國內線金絲雀黃 #F8EC00 */
    RMQ: {
      theme: "rmq",
      defaultLayout: "bilingual",
      rowsPerPage: 7,
      hourDividers: false,
      headerMode: "cayin",
      clockFormat: "hhmm",
      titleOf(view, terminal) {
        const isDom = terminal === "D";
        if (view === "dep")     return { zh: isDom ? "國內線離站" : "國際線出境", en: isDom ? "Domestic Departures" : "International Departures" };
        if (view === "arr")     return { zh: isDom ? "國內線到站" : "國際線入境", en: isDom ? "Domestic Arrivals" : "International Arrivals" };
        if (view === "belt")    return { zh: isDom ? "國內線行李轉盤" : "國際線行李轉盤", en: isDom ? "Domestic Baggage" : "International Baggage" };
        return { zh: isDom ? "國內線報到" : "國際線報到櫃台", en: isDom ? "Domestic Check-In" : "International Check-In" };
      },
      columns(view, terminal) {
        const isDep = view === "dep" || view === "counter";
        const isDom = terminal === "D";
        if (isDom && view !== "belt" && view !== "counter") {
          return [
            { key: "airline", zh: "航空公司", en: "Airlines",    width: "21%" },
            { key: "flight",  zh: "班次",     en: "Flight",      width: "14%", cls: "center" },
            { key: "city",    zh: isDep ? "目的地" : "起飛地", en: isDep ? "Destination" : "Origin", width: "23%" },
            { key: "sched",   zh: "表定時間", en: isDep ? "STD" : "STA", width: "12%", cls: "center" },
            { key: "est",     zh: "預計時間", en: isDep ? "ETD" : "ETA", width: "12%", cls: "center" },
            { key: "status",  zh: "狀態",     en: "Status",      width: "18%", cls: "center" },
          ];
        }
        const midCol = view === "belt"
          ? { key: "gate", zh: "轉盤", en: "Belt", width: "10%", cls: "center" }
          : view === "arr"
          ? { key: "gate", zh: "登機門", en: "Gate", width: "10%", cls: "center" }
          : { key: "counter", zh: "報到櫃台", en: "CheckIn", width: "11%", cls: "center" };
        return [
          { key: "airline", zh: "航空公司", en: "Airlines",    width: "19%" },
          { key: "flight",  zh: "班次",     en: "Flight",      width: "12%", cls: "center" },
          { key: "city",    zh: isDep ? "目的地" : "起飛地", en: isDep ? "Destination" : "Origin", width: "21%" },
          { key: "sched",   zh: "表定時間", en: isDep ? "STD" : "STA", width: "10%", cls: "center" },
          midCol,
          { key: "est",     zh: "預計時間", en: isDep ? "ETD" : "ETA", width: "10%", cls: "center" },
          { key: "status",  zh: "狀態",     en: "Status",      width: "17%", cls: "center" },
        ];
      },
      formats: {
        airline: "pill-branded",
        flightNo: "hyphen",
        city: "zh-en",
        time: "colon",
        estAlways: true,
        status: "rmq-pill",
      },
      marquee: "臺中國際機場，祝您旅途愉快。｜Taichung International Airport wishes you a pleasant journey.",
    },

    /* 5. 花蓮機場 HUN — 原民磚紅圖示表頭 8 拼牆＋底部 5 座世界實體指針鐘 */
    HUN: {
      theme: "hun",
      defaultLayout: "bilingual",
      rowsPerPage: 6,
      hourDividers: false,
      headerMode: "hun-wall",
      clockFormat: "hhmm",
      titleOf(view) {
        if (view === "arr")     return { zh: "花蓮航空站 到站班表", en: "Hualien Arrivals" };
        if (view === "belt")    return { zh: "花蓮航空站 行李轉盤", en: "Baggage Claim" };
        if (view === "counter") return { zh: "花蓮航空站 報到櫃檯", en: "Check-In" };
        return { zh: "花蓮航空站 離站班表", en: "Hualien Departures" };
      },
      columns(view) {
        const isDep = view === "dep" || view === "counter";
        return [
          { key: "airline", zh: "航空公司", en: "AIRLINES", width: "13%", icon: HUN_ICONS.airline, cls: "center" },
          { key: "flight",  zh: "班次",     en: "FLIGHT",   width: "13%", icon: HUN_ICONS.flight,  cls: "center" },
          { key: "city",    zh: isDep ? "飛往" : "來自", en: isDep ? "TO" : "FROM", width: "16%", icon: HUN_ICONS.dest, cls: "center" },
          { key: "counter", zh: isDep ? "報到櫃檯" : "轉盤", en: isDep ? "C/I NO." : "BELT", width: "13%", icon: HUN_ICONS.counter, cls: "center" },
          { key: "sched",   zh: "表定",     en: isDep ? "STD" : "STA", width: "11%", icon: HUN_ICONS.std, cls: "center" },
          { key: "est",     zh: "預計",     en: "EST",      width: "11%", icon: HUN_ICONS.est, cls: "center" },
          { key: "gate",    zh: "登機門",   en: "GATE",     width: "9%",  icon: HUN_ICONS.gate, cls: "center" },
          { key: "status",  zh: "備註",     en: "REMARKS",  width: "14%", icon: HUN_ICONS.status, cls: "center" },
        ];
      },
      formats: {
        airline: "text-zh",
        flightNo: "hyphen",
        city: "zh-en-stack",
        time: "colon",
        estAlways: true,
        counterAsAirline: true,
        status: "hun-stack",
      },
      extras: {
        worldClocks: [
          { zh: "巴黎", en: "PARIS",    tz: "Europe/Paris" },
          { zh: "倫敦", en: "LONDON",   tz: "Europe/London" },
          { zh: "紐約", en: "NEW YORK", tz: "America/New_York" },
          { zh: "東京", en: "TOKYO",    tz: "Asia/Tokyo" },
          { zh: "台北", en: "TAIPEI",   tz: "Asia/Taipei" },
        ],
      },
    },

    /* 6. 臺東豐年機場 TTT — 2026 新款細間距霧黑 LED＋深藍頂條＋經典明體字型 */
    TTT: {
      theme: "ttt",
      defaultLayout: "bilingual",
      rowsPerPage: 8,
      hourDividers: false,
      headerMode: "ttt-led",
      clockFormat: "hhmm-space",
      titleOf(view) {
        if (view === "arr")     return { zh: "台東到站", en: "All Arrivals" };
        if (view === "belt")    return { zh: "台東行李", en: "Baggage Claim" };
        if (view === "counter") return { zh: "台東報到", en: "Check-In" };
        return { zh: "台東離站", en: "All Departures" };
      },
      columns(view) {
        const isDep = view === "dep" || view === "counter";
        return [
          { key: "flight",  zh: "航空公司", en: "Airline", width: "17%" },
          { key: "city",    zh: isDep ? "飛往" : "起飛地", en: isDep ? "To" : "Origin", width: "22%" },
          { key: "sched",   zh: isDep ? "表定離站" : "表定到站", en: isDep ? "STD" : "STA", width: "15%", cls: "center" },
          { key: "est",     zh: "預計/實際", en: isDep ? "ETD/ATD" : "ETA/ATA", width: "15%", cls: "center" },
          { key: "gate",    zh: view === "belt" ? "轉盤" : "登機門", en: view === "belt" ? "Belt" : "Gate", width: "9%", cls: "center" },
          { key: "status",  zh: "狀態", en: "Status", width: "22%" },
        ];
      },
      formats: {
        airline: "none",
        flightNo: "space",
        city: "zh-en-serif",
        time: "colon",
        estAlways: false,
        status: "ttt-serif",
      },
      marquee: "臺東航空站歡迎您｜前往綠島、蘭嶼旅客請提前 30 分鐘至德安航空櫃檯完成報到作業。",
    },

    /* 7. 臺南機場 TNN — 電光紫頂條 #7B22E8＋冷灰藍欄位列＋「立榮 [圖示]」＋翡翠綠離站膠囊 */
    TNN: {
      theme: "tnn",
      defaultLayout: "bilingual",
      rowsPerPage: 7,
      hourDividers: false,
      headerMode: "cayin",
      clockFormat: "hhmm",
      titleOf(view) {
        if (view === "arr")     return { zh: "到站班表", en: "Arrivals" };
        if (view === "belt")    return { zh: "行李轉盤", en: "Baggage Claim" };
        if (view === "counter") return { zh: "報到櫃檯", en: "Check-In" };
        return { zh: "離站班表", en: "Departures" };
      },
      columns(view) {
        const isDep = view === "dep" || view === "counter";
        return [
          { key: "airline", zh: "航空公司", en: "Airlines",    width: "16%" },
          { key: "flight",  zh: "班次",     en: "Flight",      width: "14%", cls: "center" },
          { key: "city",    zh: isDep ? "目的地" : "起飛地", en: isDep ? "Destination" : "Origin", width: "22%" },
          { key: "sched",   zh: "表定時間", en: isDep ? "STD" : "STA", width: "11%", cls: "center" },
          { key: "gate",    zh: view === "belt" ? "轉盤" : "登機門", en: view === "belt" ? "Belt" : "Gate", width: "8%", cls: "center" },
          { key: "est",     zh: "預計時間", en: isDep ? "ETD" : "ETA", width: "11%", cls: "center" },
          { key: "status",  zh: "狀態",     en: "Status",      width: "18%", cls: "center" },
        ];
      },
      formats: {
        airline: "icon-zh",
        flightNo: "hyphen",
        city: "zh-en",
        time: "colon",
        estAlways: true,
        status: "tnn-pill",
      },
      marquee: "臺南航空站提醒您：行動電源須以絕緣方式保護並以手提方式攜帶，不可於飛行途中充電。｜Tainan Airport wishes you a pleasant flight.",
    },

    /* 8. 嘉義水上機場 CYI — 民航局深藍漸層頂/底條＋「嘉義」右標＋無登機門欄＋明體藍光跑馬燈＋外掛紅字 7 段 LED 鐘 */
    CYI: {
      theme: "cyi",
      defaultLayout: "bilingual",
      rowsPerPage: 6,
      hourDividers: false,
      headerMode: "caa-blue",
      clockFormat: "hhmm",
      stationTag: "嘉義",
      titleOf(view) {
        if (view === "arr")     return { zh: "國內線到站", en: "Domestic Arrivals" };
        if (view === "belt")    return { zh: "行李提領",   en: "Baggage Claim" };
        if (view === "counter") return { zh: "報到櫃檯",   en: "Check-In" };
        return { zh: "國內線離站", en: "Domestic Departures" };
      },
      columns(view) {
        return caaSimpleCols(view, { dot: true, gate: false });
      },
      formats: {
        airline: "pill-wide",
        flightNo: "digits",
        city: "zh-en",
        time: "colon",
        estAlways: false,
        status: "caa-caps",
      },
      marquee: "嘉義航空站提醒您：請於班機起飛前 30 分鐘完成報到手續，禁止攜帶危險物品上機。",
      extras: { extRedClock: true },
    },

    /* 9. 澎湖機場（馬公機場）MZG — 12 拼電光藍／純黑高對比 LED 牆＋分航司螢光配色＋4碼無冒號時間 */
    MZG: {
      theme: "mzg",
      defaultLayout: "bilingual",
      rowsPerPage: 8,
      hourDividers: false,
      headerMode: "mzg-led",
      clockFormat: "hhmm",
      titleOf(view) {
        if (view === "arr")     return { zh: "澎湖航空站 到站班表", en: "PENGHU ARRIVALS" };
        if (view === "belt")    return { zh: "澎湖航空站 行李轉盤", en: "BAGGAGE CLAIM" };
        if (view === "counter") return { zh: "澎湖航空站 報到櫃檯", en: "CHECK-IN" };
        return { zh: "澎湖航空站 離站班表", en: "PENGHU DEPARTURES" };
      },
      columns(view) {
        const isDep = view === "dep" || view === "counter";
        return [
          { key: "airline", zh: "航空公司", en: "AIRLINES",   width: "15%" },
          { key: "flight",  zh: "班次",     en: "FLIGHT NO.", width: "11%", cls: "center" },
          { key: "city",    zh: isDep ? "飛往" : "來自", en: isDep ? "TO" : "FROM", width: "18%" },
          { key: "sched",   zh: isDep ? "班表起飛" : "班表到達", en: "SCH.TIME", width: "13%", cls: "center" },
          { key: "est",     zh: isDep ? "預計起飛" : "實際到達", en: isDep ? "EST.TIME" : "ARR.TIME", width: "13%", cls: "center" },
          { key: "status",  zh: "備註",     en: "REMARK",     width: "30%" },
        ];
      },
      formats: {
        airline: "led-code",
        flightNo: "digits",
        city: "zh-iata",
        time: "compact",
        estAlways: true,
        status: "mzg-led",
      },
      marquee: "澎湖航空站提醒旅客：請留意登機時間並依現場廣播辦理報到及登機作業，航廈前紅線禁止臨時停車。",
    },

    /* 10. 金門尚義機場 KNH — 天藍外框＋左側風獅爺《金門航空站》側欄＋ICAO 3碼＋白底登機門方塊＋外掛紅字鐘 */
    KNH: {
      theme: "knh",
      defaultLayout: "bilingual",
      rowsPerPage: 9,
      hourDividers: false,
      headerMode: "knh-frame",
      clockFormat: "hhmm",
      titleOf(view) {
        if (view === "arr")     return { zh: "金門航空站 到站班表", en: "ARRIVALS" };
        if (view === "belt")    return { zh: "金門航空站 行李轉盤", en: "BAGGAGE" };
        if (view === "counter") return { zh: "金門航空站 報到櫃檯", en: "CHECK-IN" };
        return { zh: "金門航空站 離站班表", en: "DEPARTURES" };
      },
      columns(view) {
        const isDep = view === "dep" || view === "counter";
        return [
          { key: "airline", zh: "航空公司", en: "", width: "21%" },
          { key: "flight",  zh: "班次",     en: "", width: "11%", cls: "center" },
          { key: "city",    zh: isDep ? "飛往地點" : "來自地點", en: "", width: "19%" },
          { key: "sched",   zh: "表定",     en: "", width: "11%", cls: "center" },
          { key: "est",     zh: "預定",     en: "", width: "11%", cls: "center" },
          { key: "gate",    zh: view === "belt" ? "轉盤" : "登機門", en: "", width: "9%", cls: "center" },
          { key: "status",  zh: "狀態",     en: "", width: "18%", cls: "center" },
        ];
      },
      formats: {
        airline: "icao",
        flightNo: "digits",
        city: "zh-space-iata",
        time: "colon",
        estAlways: true,
        gateStyle: "knh-white-box",
        status: "knh-bold",
      },
      extras: { kinmenSidebar: true },
    },

    /* 11. 馬祖南竿機場 LZN — 新裝修木紋外框＋深靛藍看板＋橘黃補位色帶 */
    LZN: {
      theme: "lzn",
      defaultLayout: "bilingual",
      rowsPerPage: 7,
      hourDividers: false,
      headerMode: "caa-blue",
      clockFormat: "hhmmss",
      stationTag: "南竿",
      titleOf(view) {
        if (view === "arr")     return { zh: "國內線到站", en: "Domestic Arrivals" };
        if (view === "belt")    return { zh: "行李提領",   en: "Baggage Claim" };
        if (view === "counter") return { zh: "報到／聯合補位", en: "Check-In & Standby" };
        return { zh: "國內線離站", en: "Domestic Departures" };
      },
      columns(view) {
        return caaSimpleCols(view, { dot: false, gate: true });
      },
      formats: {
        airline: "pill-full",
        flightNo: "hyphen",
        city: "zh-en",
        time: "colon",
        estAlways: true,
        status: "lzn-pill",
      },
      marquee: "馬祖南竿機場歡迎您｜霧季期間航班易受能見度影響，請密切留意機場聯合候補顯示板及航空站廣播。",
    },

    /* 12. 馬祖北竿機場 MFK — 民航局深寶藍頂條「北竿」＋底部深藍秒鐘列 (11:39:20) */
    MFK: {
      theme: "mfk",
      defaultLayout: "bilingual",
      rowsPerPage: 6,
      hourDividers: false,
      headerMode: "caa-blue",
      clockFormat: "hhmmss",
      stationTag: "北竿",
      titleOf(view) {
        if (view === "arr")     return { zh: "國內線到站", en: "Domestic Arrivals" };
        if (view === "belt")    return { zh: "行李提領",   en: "Baggage Claim" };
        if (view === "counter") return { zh: "報到櫃檯",   en: "Check-In" };
        return { zh: "國內線離站", en: "Domestic Departures" };
      },
      columns(view) {
        return caaSimpleCols(view, { dot: false, gate: true });
      },
      formats: {
        airline: "pill-wide",
        flightNo: "digits",
        city: "zh-en",
        time: "colon",
        estAlways: false,
        status: "caa-caps",
      },
      extras: { footerSecondsClock: true },
    },

    /* 13. 七美機場 CMJ — 實拍還原上下到離站合屏 LCD＋電光藍漸層頂條＋亮綠秒數鐘 (12:30:03) */
    CMJ: {
      theme: "cmj",
      defaultLayout: "bilingual",
      rowsPerPage: 4,
      hourDividers: false,
      headerMode: "caa-split",
      clockFormat: "hhmmss",
      stationTag: "七美",
      titleOf(view) {
        if (view === "arr")     return { zh: "國內線到站", en: "Domestic Arrivals" };
        if (view === "belt")    return { zh: "行李提領",   en: "Baggage Claim" };
        if (view === "counter") return { zh: "德安報到櫃檯", en: "Daily Air Check-In" };
        return { zh: "國內線離站", en: "Domestic Departures" };
      },
      columns(view) {
        return caaSimpleCols(view, { dot: false, gate: false });
      },
      formats: {
        airline: "pill-wide",
        flightNo: "digits",
        city: "zh-en",
        time: "colon",
        estAlways: false,
        status: "caa-caps",
      },
      extras: { splitArrDep: true, greenClock: true },
    },

    /* 14. 蘭嶼機場 KYD — 德安離島深海藍看板＋達悟紅黑幾何邊飾＋登機門琥珀 LED 跑馬燈 */
    KYD: {
      theme: "kyd",
      defaultLayout: "bilingual",
      rowsPerPage: 6,
      hourDividers: false,
      headerMode: "caa-daily",
      clockFormat: "hhmmss",
      stationTag: "蘭嶼",
      titleOf(view) {
        if (view === "arr")     return { zh: "國內線到站", en: "Domestic Arrivals" };
        if (view === "belt")    return { zh: "行李提領",   en: "Baggage Claim" };
        if (view === "counter") return { zh: "德安航空報到", en: "Daily Air Check-In" };
        return { zh: "國內線離站", en: "Domestic Departures" };
      },
      columns(view) {
        return caaSimpleCols(view, { dot: false, gate: false });
      },
      formats: {
        airline: "pill-wide",
        flightNo: "digits",
        city: "zh-en",
        time: "colon",
        estAlways: false,
        status: "caa-caps",
      },
      marquee: "蘭嶼航空站提醒您：離島航班易受側風及雲幕影響，請旅客配合德安航空櫃檯現場作業與候補叫號。",
      extras: { greenClock: true, amberLedFooter: true },
    },

    /* 15. 綠島機場 GNI — 德安酒紅頂飾＋民航局深藍看板＋登機門琥珀 LED 跑馬燈 */
    GNI: {
      theme: "gni",
      defaultLayout: "bilingual",
      rowsPerPage: 6,
      hourDividers: false,
      headerMode: "caa-daily",
      clockFormat: "hhmmss",
      stationTag: "綠島",
      titleOf(view) {
        if (view === "arr")     return { zh: "國內線到站", en: "Domestic Arrivals" };
        if (view === "belt")    return { zh: "行李提領",   en: "Baggage Claim" };
        if (view === "counter") return { zh: "德安航空報到", en: "Daily Air Check-In" };
        return { zh: "國內線離站", en: "Domestic Departures" };
      },
      columns(view) {
        return caaSimpleCols(view, { dot: false, gate: false });
      },
      formats: {
        airline: "pill-wide",
        flightNo: "digits",
        city: "zh-en",
        time: "colon",
        estAlways: false,
        status: "caa-caps",
      },
      marquee: "綠島航空站歡迎您｜搭乘德安航空往返臺東旅客請於起飛前 30 分鐘完成報到，並留意登機門 LED 廣播。",
      extras: { greenClock: true, amberLedFooter: true, dailyAirBand: true },
    },

    /* 16. 望安機場 WOT — 澎湖望安精簡民航局藍條離島 LCD＋綠字秒鐘 */
    WOT: {
      theme: "wot",
      defaultLayout: "bilingual",
      rowsPerPage: 5,
      hourDividers: false,
      headerMode: "caa-blue",
      clockFormat: "hhmmss",
      stationTag: "望安",
      titleOf(view) {
        if (view === "arr")     return { zh: "國內線到站", en: "Domestic Arrivals" };
        if (view === "belt")    return { zh: "行李提領",   en: "Baggage Claim" };
        if (view === "counter") return { zh: "德安航空報到", en: "Daily Air Check-In" };
        return { zh: "國內線離站", en: "Domestic Departures" };
      },
      columns(view) {
        return caaSimpleCols(view, { dot: false, gate: false });
      },
      formats: {
        airline: "pill-wide",
        flightNo: "digits",
        city: "zh-en",
        time: "colon",
        estAlways: false,
        status: "caa-caps",
      },
      marquee: "望安航空站歡迎您｜高雄－望安航線由德安航空飛航，請提前 30 分鐘至櫃檯辦理報到。",
      extras: { greenClock: true },
    },

    /* 17. 恆春機場（五里亭機場）HCN — 實拍還原深藍金屬板「恆春機場資訊顯示看板」＋經典紅／琥珀 LED 點陣螢幕 */
    HCN: {
      theme: "hcn",
      defaultLayout: "bilingual",
      rowsPerPage: 5,
      hourDividers: false,
      headerMode: "hcn-led",
      clockFormat: "hhmmss",
      stationTag: "恆春",
      titleOf(view) {
        if (view === "arr")     return { zh: "恆春機場資訊顯示看板 · 到站", en: "HENGCHUN AIRPORT ARRIVALS" };
        if (view === "belt")    return { zh: "恆春機場資訊顯示看板 · 行李", en: "HENGCHUN BAGGAGE CLAIM" };
        if (view === "counter") return { zh: "恆春機場資訊顯示看板 · 報到", en: "HENGCHUN CHECK-IN" };
        return { zh: "恆春機場資訊顯示看板", en: "HENGCHUN AIRPORT FLIGHT INFORMATION" };
      },
      columns(view) {
        const isDep = view === "dep" || view === "counter";
        return [
          { key: "airline", zh: "航空公司", en: "Airlines",   width: "20%" },
          { key: "flight",  zh: "班次",     en: "Flight No.", width: "16%", cls: "center" },
          { key: "city",    zh: isDep ? "目的地" : "來自", en: isDep ? "To" : "From", width: "22%" },
          { key: "sched",   zh: "時刻",     en: "Time",       width: "16%", cls: "center" },
          { key: "status",  zh: "備註",     en: "Status",     width: "26%" },
        ];
      },
      formats: {
        airline: "text-zh",
        flightNo: "hyphen",
        city: "zh-en",
        time: "colon",
        status: "hcn-led",
      },
      marquee: "恆春航空站（五里亭機場）公告：目前無定期民航航班起降；如有專案包機或臨時飛航動態將即時顯示於本看板。",
      extras: { redLedEmpty: true },
    },
  };

  window.AIRPORT_THEMES = AIRPORT_THEMES;
})();
