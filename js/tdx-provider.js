/* ==========================================================
 * TDX 基礎會員（免費 0 元方案）極限即時化資料提供者
 *
 * 支援四種運作模式：
 *   1. "auto"   (預設自動偵測)：若部署於自己的 VPS (api/status.php) 且後端已設定金鑰，
 *               前端自動連同源 api/fids.php，完全免在瀏覽器輸入金鑰、17 機場共用 1 份點數！
 *   2. "vps"    ：強制走同源 VPS 後端 (api/fids.php)
 *   3. "sample" ：內建桃機實景模擬航班（離線 0 消耗）
 *   4. "direct" ：瀏覽器直連 TDX API（內建免費 3 點省點守門員）
 *   5. "proxy"  ：自訂 Cloudflare Worker 或靜態 JSON 網址
 * ========================================================== */

const TDX_CONFIG_KEY = "fids_tdx_config_v7";
const TDX_TOKEN_KEY  = "fids_tdx_token_v7";
const TDX_QUOTA_KEY  = "fids_tdx_quota_v7";
const TDX_CACHE_PRE  = "fids_tdx_cache_v8_";

function getTaipeiDateKey(date = new Date()) {
  const tw = new Date(date.getTime() + 8 * 3600000);
  const y = tw.getUTCFullYear();
  const m = String(tw.getUTCMonth() + 1).padStart(2, "0");
  const d = String(tw.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isSameTaipeiDay(tsMs) {
  if (!tsMs) return false;
  return getTaipeiDateKey(new Date(tsMs)) === getTaipeiDateKey(new Date());
}

let vpsProbeResult = null; // null = 未偵測, true = VPS 已設定金鑰, false = 無 VPS 後端
let lastVpsTtlSec = 1800;  // 由後端 X-FIDS-TTL 動態回報的剩餘快取秒數
let lastVpsCycleSec = 1800;// 由後端 X-FIDS-Cycle 回報的當前時段快取週期（例如 1800 = 30 分鐘）
let currentSourceState = {
  isLive: false,
  cycleMin: 1,
  zhText: "自動偵測中…",
  enText: "Detecting…",
};

function getFidsSourceMeta() {
  return currentSourceState;
}

function updateSourceMeta(isLive, cycleSec) {
  const min = Math.max(1, Math.round((cycleSec || (isLive ? 1800 : 60)) / 60));
  currentSourceState = {
    isLive,
    cycleMin: min,
    zhText: isLive ? `TDX 即時連線｜每 ${min} 分鐘快取` : `實景模擬資料｜每 1 分鐘更新`,
    enText: isLive ? `TDX Live · ${min}m Cache` : `Simulated · 1m Refresh`,
  };
}

async function probeVpsBackend() {
  if (typeof location === "undefined" || location.protocol === "file:") {
    vpsProbeResult = false;
    updateSourceMeta(false, 60);
    return false;
  }
  try {
    const res = await fetch("api/status.php", { cache: "no-store" });
    if (!res.ok) {
      vpsProbeResult = false;
      updateSourceMeta(false, 60);
      return false;
    }
    const info = await res.json();
    vpsProbeResult = Boolean(info && info.configured);
    if (info && info.ttlSeconds) {
      lastVpsCycleSec = Number(info.ttlSeconds) || 1800;
      lastVpsTtlSec = Number(info.remainSeconds) > 0 ? Math.max(60, Number(info.remainSeconds)) : lastVpsCycleSec;
    }
    updateSourceMeta(vpsProbeResult, lastVpsCycleSec);
    return vpsProbeResult;
  } catch (_) {
    vpsProbeResult = false;
    updateSourceMeta(false, 60);
    return false;
  }
}

function getTdxConfig() {
  try {
    const raw = localStorage.getItem(TDX_CONFIG_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      mode: parsed.mode || "auto",
      clientId: (parsed.clientId || "").trim(),
      clientSecret: (parsed.clientSecret || "").trim(),
      proxyUrl: (parsed.proxyUrl || "").trim(),
      strategy: parsed.strategy || "ondemand",
      dailyCap: Number(parsed.dailyCap) || 100,
    };
  } catch (_) {
    return { mode: "auto", clientId: "", clientSecret: "", proxyUrl: "", strategy: "ondemand", dailyCap: 100 };
  }
}

function saveTdxConfig(cfg) {
  localStorage.setItem(TDX_CONFIG_KEY, JSON.stringify(cfg));
}

function getTdxQuotaStats() {
  const now = new Date();
  const dayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  try {
    const q = JSON.parse(localStorage.getItem(TDX_QUOTA_KEY) || "{}");
    if (q.monthKey !== monthKey) {
      return { monthKey, dayKey, monthCalls: 0, dayCalls: 0, hits304: 0, lastFetch: null, lastStatus: "尚未呼叫" };
    }
    if (q.dayKey !== dayKey) {
      q.dayKey = dayKey;
      q.dayCalls = 0;
    }
    return q;
  } catch (_) {
    return { monthKey, dayKey, monthCalls: 0, dayCalls: 0, hits304: 0, lastFetch: null, lastStatus: "尚未呼叫" };
  }
}

function recordTdxCall(is304, statusText) {
  const q = getTdxQuotaStats();
  if (is304) {
    q.hits304 = (q.hits304 || 0) + 1;
  } else {
    q.dayCalls = (q.dayCalls || 0) + 1;
    q.monthCalls = (q.monthCalls || 0) + 1;
  }
  q.lastFetch = new Date().toISOString();
  q.lastStatus = statusText;
  localStorage.setItem(TDX_QUOTA_KEY, JSON.stringify(q));
  return q;
}

function getSmartRefreshSeconds(cfg = getTdxConfig()) {
  if (cfg.mode === "sample") return 60;
  if (cfg.mode === "vps" || (cfg.mode === "auto" && vpsProbeResult === true)) {
    return Math.min(1800, Math.max(60, lastVpsTtlSec || 900));
  }
  if (cfg.mode === "proxy") return 600;
  if (cfg.strategy === "ondemand") return 1800;

  const now = new Date();
  const hm = now.getHours() + now.getMinutes() / 60;
  if (hm >= 0.5 && hm < 5.5) return 180 * 60;
  if (hm >= 7.0 && hm < 22.0) return 30 * 60;
  return 45 * 60;
}

async function getTdxAccessToken(clientId, clientSecret) {
  try {
    const cached = JSON.parse(localStorage.getItem(TDX_TOKEN_KEY) || "null");
    if (cached && cached.clientId === clientId && cached.expiresAt > Date.now()) {
      return cached.token;
    }
  } catch (_) {}

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: clientId,
    client_secret: clientSecret,
  });

  const res = await fetch("https://tdx.transportdata.tw/auth/realms/TDXConnect/protocol/openid-connect/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!res.ok) {
    throw new Error(`TDX Token 驗證失敗 (HTTP ${res.status})`);
  }
  const data = await res.json();
  const expiresInMs = ((data.expires_in || 86400) - 1800) * 1000;
  localStorage.setItem(TDX_TOKEN_KEY, JSON.stringify({
    clientId,
    token: data.access_token,
    expiresAt: Date.now() + expiresInMs,
  }));
  return data.access_token;
}

function parseTdxRemark(remarkRaw, dir, cancelled, delayMin = 0) {
  if (cancelled) return "cancelled";
  const r = String(remarkRaw || "").trim();
  if (!r) return null;
  if (/取消|cancel/i.test(r)) return "cancelled";
  if (/最後登機|final\s*call/i.test(r)) return "final";
  if (/登機結束|結束登機|登機門關閉|^關閉$|gate\s*closed|closed/i.test(r)) return "closed";
  if (/正在登機|登機中|開始登機|^登機$|boarding/i.test(r)) return "boarding";
  if (/延誤|延遲|時間更改|schedule\s*change|delay/i.test(r)) return "delayed";
  if (/預計/.test(r)) {
    return delayMin >= 10 ? "delayed" : (dir === "A" ? "expected" : "scheduled");
  }
  if (/已飛|起飛|已出發|^出發$|departed|flew/i.test(r)) return "departed";
  if (/已到|到達|抵達|arrived|landed/i.test(r)) return "arrived";
  if (/準時|檢查|報到|提早|on\s*time|early/i.test(r)) return dir === "A" ? "expected" : "scheduled";
  return null;
}

/* 轉換 TDX 綜合端點 (/Air/FIDS/Airport 或 /Air/FIDS/Flight) JSON 為指定機場之標準 Flight[]，並自動合併共掛班號 */
function normalizeTdxAirportData(payload, airportCode = "TPE") {
  const code = String(airportCode || "TPE").toUpperCase();
  const list = Array.isArray(payload) ? payload : [payload];
  const rawFlights = [];

  const parseTime = (str, flightDate) => {
    if (!str) return null;
    const s = String(str).trim();
    const bareHm = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (bareHm) {
      const baseDate = flightDate || getTaipeiDateKey();
      const hh = bareHm[1].padStart(2, "0");
      const mm = bareHm[2];
      const ss = bareHm[3] || "00";
      const d = new Date(`${baseDate}T${hh}:${mm}:${ss}+08:00`);
      return isNaN(d.getTime()) ? null : d;
    }
    // TDX 常見格式 "2026-12-03T07:15" 無時區後綴，明確指定台灣 +08:00 避免非台灣時區裝置偏移
    const isoNoTz = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (isoNoTz) {
      const d = new Date(`${isoNoTz[1]}T${isoNoTz[2].padStart(2, "0")}:${isoNoTz[3]}:${isoNoTz[4] || "00"}+08:00`);
      return isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  };

  const adjustCrossMidnightEst = (est, sched, estRaw) => {
    if (!est || !sched) return est || sched;
    if (estRaw && /^\d{1,2}:\d{2}/.test(String(estRaw).trim())) {
      const diffHours = (est.getTime() - sched.getTime()) / 3600000;
      if (diffHours < -12) return new Date(est.getTime() + 86400000);
      if (diffHours > 12) return new Date(est.getTime() - 86400000);
    }
    return est;
  };

  const normTerminal = (t, isIntlRoute) => {
    const s = String(t || "").toUpperCase().trim();
    if (code === "KHH" || code === "RMQ") {
      if (s === "I" || s === "1" || s === "T1" || (s.includes("國") && s.includes("際"))) return "I";
      if (s === "D" || s === "2" || s === "T2" || s.includes("內")) return "D";
      return isIntlRoute ? "I" : "D";
    }
    if (code === "TPE" || code === "TSA") {
      if (s === "1" || s === "T1" || s === "I" || s.includes("一")) return "T1";
      if (s === "2" || s === "T2" || s === "D" || s.includes("二")) return "T2";
      if (code === "TSA") return isIntlRoute ? "T1" : "T2";
      return "T1";
    }
    return s || "D";
  };

  const TW_CODES = new Set(["TPE","TSA","KHH","RMQ","TTT","TNN","CYI","KYD","HUN","MZG","KNH","MFK","LZN","GNI","CMJ","WOT","HCN"]);

  const pushDep = (d) => {
    if (d.IsCargo) return;
    const sched = parseTime(d.ScheduleDepartureTime || d.EstimatedDepartureTime || d.ActualDepartureTime, d.FlightDate);
    if (!sched) return;
    const remark = d.DepartureRemark || d.Remark || "";
    const remarkTimeMatch = String(remark).match(/(\d{1,2}:\d{2})/);
    const estRaw = d.EstimatedDepartureTime || d.ActualDepartureTime || (remarkTimeMatch ? remarkTimeMatch[1] : null);
    const est = adjustCrossMidnightEst(parseTime(estRaw, d.FlightDate), sched, estRaw);
    const delayMin = Math.round((est - sched) / 60000);
    const airline = (d.AirlineID || "").trim();
    const fltNo = String(d.FlightNumber || "").trim();
    const no = fltNo.startsWith(airline) ? fltNo : `${airline}${fltNo}`;
    const cs = Array.isArray(d.CodeShare)
      ? d.CodeShare.map((c) => `${c.AirlineID || ""}${c.FlightNumber || ""}`.trim()).filter(Boolean)
      : [];
    const cancelled = /取消|cancel/i.test(remark);
    const explicitStatus = parseTdxRemark(remark, "D", cancelled, delayMin);
    const cityCode = (d.ArrivalAirportID || "---").toUpperCase();

    rawFlights.push({
      dir: "D",
      no,
      cs,
      city: cityCode,
      sched,
      est,
      terminal: normTerminal(d.DepartureTerminal || d.Terminal, !TW_CODES.has(cityCode)),
      gate: (d.DepartureGate || d.Gate || "").trim(),
      counter: (d.CheckCounter || d.CheckInCounter || d.Counter || "").trim(),
      cancelled,
      explicitStatus,
      hasAcType: Boolean(d.AcType),
      rawRemark: remark,
    });
  };

  const pushArr = (a) => {
    if (a.IsCargo) return;
    const sched = parseTime(a.ScheduleArrivalTime || a.EstimatedArrivalTime || a.ActualArrivalTime, a.FlightDate);
    if (!sched) return;
    const remark = a.ArrivalRemark || a.Remark || "";
    const remarkTimeMatch = String(remark).match(/(\d{1,2}:\d{2})/);
    const estRaw = a.EstimatedArrivalTime || a.ActualArrivalTime || (remarkTimeMatch ? remarkTimeMatch[1] : null);
    const est = adjustCrossMidnightEst(parseTime(estRaw, a.FlightDate), sched, estRaw);
    const delayMin = Math.round((est - sched) / 60000);
    const airline = (a.AirlineID || "").trim();
    const fltNo = String(a.FlightNumber || "").trim();
    const no = fltNo.startsWith(airline) ? fltNo : `${airline}${fltNo}`;
    const cs = Array.isArray(a.CodeShare)
      ? a.CodeShare.map((c) => `${c.AirlineID || ""}${c.FlightNumber || ""}`.trim()).filter(Boolean)
      : [];
    const cancelled = /取消|cancel/i.test(remark);
    const explicitStatus = parseTdxRemark(remark, "A", cancelled, delayMin);
    const cityCode = (a.DepartureAirportID || "---").toUpperCase();

    rawFlights.push({
      dir: "A",
      no,
      cs,
      city: cityCode,
      sched,
      est,
      terminal: normTerminal(a.ArrivalTerminal || a.Terminal, !TW_CODES.has(cityCode)),
      gate: (a.ArrivalGate || a.Gate || "").trim(),
      belt: (a.BaggageClaim || a.Belt || "").trim(),
      cancelled,
      explicitStatus,
      hasAcType: Boolean(a.AcType),
      rawRemark: remark,
    });
  };

  for (const block of list) {
    if (!block) continue;
    if (Array.isArray(block.FIDSDeparture) || Array.isArray(block.FIDSArrival)) {
      const blockAid = (block.AirportID || "").toUpperCase().trim();
      if (blockAid && blockAid !== code) continue;
      (block.FIDSDeparture || []).forEach(pushDep);
      (block.FIDSArrival || []).forEach(pushArr);
      continue;
    }
    const depAirport = (block.DepartureAirportID || "").toUpperCase();
    const arrAirport = (block.ArrivalAirportID || "").toUpperCase();
    if (depAirport === code) pushDep(block);
    if (arrAirport === code) pushArr(block);
  }

  // 自動合併 TDX 中同時間、同目的地、同登機門的共掛航班（主飛班機帶有 AcType，共掛班號無 AcType）
  const grouped = new Map();
  for (const f of rawFlights) {
    const key = `${f.dir}|${f.sched.getTime()}|${f.city}|${f.terminal}|${f.gate}`;
    if (!grouped.has(key)) {
      grouped.set(key, { ...f, cs: [...(f.cs || [])] });
    } else {
      const existing = grouped.get(key);
      // 若兩筆皆無登機門且皆帶有 AcType，代表是不同實體航班，不合併
      if (!f.gate && f.hasAcType && existing.hasAcType) {
        grouped.set(`${key}|${f.no}`, { ...f, cs: [...(f.cs || [])] });
        continue;
      }
      // 若新的一筆帶有 AcType 而舊的沒有，則新的一筆才是主飛航班
      if (f.hasAcType && !existing.hasAcType) {
        const mergedCs = [existing.no, ...(existing.cs || []), ...(f.cs || [])].filter((x) => x !== f.no);
        grouped.set(key, { ...f, cs: mergedCs });
      } else if (f.no !== existing.no && !existing.cs.includes(f.no)) {
        existing.cs.push(f.no);
      }
    }
  }

  return Array.from(grouped.values());
}

function makeTdxOrSampleProvider(airportCode, sampleTemplates) {
  const sampleProvider = makeSampleProvider(sampleTemplates);
  const cacheKey = `${TDX_CACHE_PRE}${airportCode}`;

  const hydrateCachedFlights = (items) =>
    items.map((f) => ({
      ...f,
      sched: new Date(f.sched),
      est: new Date(f.est),
    }));

  return {
    name: "tdx-smart",
    get refreshSeconds() {
      return getSmartRefreshSeconds();
    },
    async load(force = false) {
      // 固定採用自動偵測：部署於 VPS 且有金鑰即走 VPS 快取，否則使用內建實景模擬
      const hasVps = vpsProbeResult !== null ? vpsProbeResult : await probeVpsBackend();
      const effectiveMode = hasVps ? "vps" : "sample";

      if (effectiveMode === "sample") {
        updateSourceMeta(false, 60);
        return sampleProvider.load();
      }

      let cached = null;
      try {
        const cachedRaw = localStorage.getItem(cacheKey);
        cached = cachedRaw ? JSON.parse(cachedRaw) : null;
      } catch (_) {
        cached = null;
      }
      const hasCachedArray = Boolean(cached && Array.isArray(cached.flights));
      const hasNonEmptyCache = Boolean(hasCachedArray && cached.flights.length > 0);
      const cacheSameDay = Boolean(cached && cached.fetchedAt && isSameTaipeiDay(cached.fetchedAt));

      if (!force && typeof document !== "undefined" && document.visibilityState === "hidden" && hasNonEmptyCache) {
        return hydrateCachedFlights(cached.flights);
      }

      if (effectiveMode === "vps") {
        // 本地快取有效期限上限為 30 分鐘；若快取為空陣列則最多只保留 60 秒，避免瞬間異常被鎖死數小時
        const rawTtlSec = Number(cached && cached.ttlSec) || 600;
        const localTtlMs = (hasNonEmptyCache ? Math.min(rawTtlSec, 1800) : Math.min(rawTtlSec, 60)) * 1000;
        if (!force && hasCachedArray && cacheSameDay && (Date.now() - cached.fetchedAt < localTtlMs)) {
          if (cached.cycleSec) lastVpsCycleSec = cached.cycleSec;
          updateSourceMeta(true, lastVpsCycleSec);
          return hydrateCachedFlights(cached.flights);
        }

        try {
          const url = `api/fids.php?airport=${encodeURIComponent(airportCode)}${force ? "&force=1" : ""}`;
          const res = await fetch(url, { cache: "no-store" });
          if (!res.ok) throw new Error(`VPS API HTTP ${res.status}`);
          const ttlHeader = Number(res.headers.get("X-FIDS-TTL"));
          const cycleHeader = Number(res.headers.get("X-FIDS-Cycle"));
          if (cycleHeader > 0) {
            lastVpsCycleSec = cycleHeader;
          }
          if (ttlHeader > 0) {
            lastVpsTtlSec = Math.max(60, ttlHeader);
          }
          updateSourceMeta(true, lastVpsCycleSec);
          const data = await res.json();
          if (data && data.error) throw new Error(data.error);
          const flights = normalizeTdxAirportData(data, airportCode);

          // 同日內原本已有班次，若伺服器瞬間回傳空陣列則保留同日快取並縮短重試週期
          if (flights.length === 0 && hasNonEmptyCache && cacheSameDay) {
            console.warn(`[VPS 模式] ${airportCode} 暫時回傳 0 筆，沿用同日快取`);
            return hydrateCachedFlights(cached.flights);
          }

          try {
            localStorage.setItem(cacheKey, JSON.stringify({
              fetchedAt: Date.now(),
              ttlSec: flights.length > 0 ? Math.min(lastVpsTtlSec, 1800) : 60,
              cycleSec: lastVpsCycleSec,
              lastModified: new Date().toUTCString(),
              flights,
            }));
          } catch (_) {}
          return flights;
        } catch (err) {
          console.warn("[VPS 模式] 讀取失敗，退回快取或範例資料：", err.message);
          if (hasNonEmptyCache) {
            updateSourceMeta(true, lastVpsCycleSec);
            return hydrateCachedFlights(cached.flights);
          }
          updateSourceMeta(false, 60);
          return sampleProvider.load();
        }
      }

      const cfg = getTdxConfig();
      const minIntervalMs = (getSmartRefreshSeconds(cfg) - 5) * 1000;
      if (!force && cached?.fetchedAt && cacheSameDay && Date.now() - cached.fetchedAt < minIntervalMs && hasNonEmptyCache) {
        return hydrateCachedFlights(cached.flights);
      }

      const quota = getTdxQuotaStats();
      if (!force && effectiveMode === "direct" && quota.dayCalls >= cfg.dailyCap) {
        console.warn(`[TDX 免費安全閥] 今日已達 ${quota.dayCalls}/${cfg.dailyCap} 次上限，使用快取保護免費額度`);
        if (hasNonEmptyCache) return hydrateCachedFlights(cached.flights);
        return sampleProvider.load();
      }

      try {
        let url = "";
        const headers = { Accept: "application/json" };

        if (effectiveMode === "proxy") {
          if (!cfg.proxyUrl) throw new Error("尚未設定 Proxy / JSON 網址");
          const sep = cfg.proxyUrl.includes("?") ? "&" : "?";
          url = `${cfg.proxyUrl}${sep}airport=${encodeURIComponent(airportCode)}`;
        } else {
          if (!cfg.clientId || !cfg.clientSecret) {
            throw new Error("尚未填寫 TDX Client ID / Secret");
          }
          const token = await getTdxAccessToken(cfg.clientId, cfg.clientSecret);
          headers.Authorization = `Bearer ${token}`;
          url = `https://tdx.transportdata.tw/api/basic/v2/Air/FIDS/Airport/${encodeURIComponent(airportCode)}?$format=JSON`;
        }

        if (cached?.lastModified && hasNonEmptyCache && cacheSameDay) {
          headers["If-Modified-Since"] = cached.lastModified;
        }

        const res = await fetch(url, { headers });

        if (res.status === 304 && hasNonEmptyCache) {
          recordTdxCall(true, "304 Not Modified (0 流量)");
          cached.fetchedAt = Date.now();
          try { localStorage.setItem(cacheKey, JSON.stringify(cached)); } catch (_) {}
          return hydrateCachedFlights(cached.flights);
        }

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const data = await res.json();
        const flights = normalizeTdxAirportData(data, airportCode);

        const lastMod = res.headers.get("Last-Modified") || new Date().toUTCString();
        try {
          localStorage.setItem(cacheKey, JSON.stringify({
            fetchedAt: Date.now(),
            lastModified: lastMod,
            flights,
          }));
        } catch (_) {}
        recordTdxCall(false, `200 OK (${flights.length} 筆航班)`);
        return flights;
      } catch (err) {
        console.warn("[TDX] 讀取失敗，退回快取或範例資料：", err.message);
        recordTdxCall(true, `錯誤降級: ${err.message}`);
        if (hasNonEmptyCache) return hydrateCachedFlights(cached.flights);
        return sampleProvider.load();
      }
    },
  };
}
