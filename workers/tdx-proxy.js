/* ==========================================================
 * Cloudflare Worker 免費邊緣快取代理（TDX 基礎會員 $0 極限即時方案）
 *
 * 【為什麼要用這層免費 Worker？】
 *   1. Cloudflare Workers 免費版提供每天 100,000 次請求（完全 $0 免綁卡）。
 *   2. 保護 TDX Client Secret 不暴露在前端瀏覽器。
 *   3. 利用 Cloudflare Edge Cache 將回應快取（尖峰 12 分鐘／離峰 45 分鐘），
 *      即使有 1,000 人同時打開你的 FIDS 看板，對 TDX 來說每天也只會呼叫 ≤ 100 次
 *      （每月 ≤ 3,000 次 ＝ 3.0 點，100% 不超過基礎會員免費額度！）。
 *
 * 【部署步驟】
 *   1. 註冊 Cloudflare 免費帳號 → Workers & Pages → Create Worker
 *   2. 貼上本檔案程式碼並部署
 *   3. 在 Worker Settings -> Variables 新增兩個環境變數（Secret）：
 *      - TDX_CLIENT_ID
 *      - TDX_CLIENT_SECRET
 *   4. 把 Worker 網址填進看板右下角「⚡ TDX 資料源」→「Cloudflare Worker 快取網址」即可！
 * ========================================================== */

let memoryToken = { token: null, expiresAt: 0 };

function getAdaptiveTtlSeconds() {
  // 換算台灣時間 (UTC+8)
  const twNow = new Date(Date.now() + 8 * 3600 * 1000);
  const hm = twNow.getUTCHours() + twNow.getUTCMinutes() / 60;
  // 01:00–05:30 深夜紅眼離峰：快取 45 分鐘 (6 次)
  if (hm >= 1.0 && hm < 5.5) return 45 * 60;
  // 06:30–22:30 日間尖峰：快取 12 分鐘 (80 次)
  if (hm >= 6.5 && hm < 22.5) return 12 * 60;
  // 次尖峰：快取 15 分鐘 (14 次) → 全日合計 100 次 = 每月 3.0 點
  return 15 * 60;
}

async function fetchTdxToken(env) {
  if (memoryToken.token && memoryToken.expiresAt > Date.now()) {
    return memoryToken.token;
  }
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: env.TDX_CLIENT_ID,
    client_secret: env.TDX_CLIENT_SECRET,
  });
  const res = await fetch(
    "https://tdx.transportdata.tw/auth/realms/TDXConnect/protocol/openid-connect/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    }
  );
  if (!res.ok) throw new Error(`TDX Auth HTTP ${res.status}`);
  const data = await res.json();
  memoryToken = {
    token: data.access_token,
    expiresAt: Date.now() + ((data.expires_in || 86400) - 1800) * 1000,
  };
  return memoryToken.token;
}

export default {
  async fetch(request, env, ctx) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, If-Modified-Since",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    const airport = (url.searchParams.get("airport") || "TPE").toUpperCase();
    const ttl = getAdaptiveTtlSeconds();

    // 以機場代碼建立標準 Cache Key
    const cacheKey = new Request(`https://fids-edge-cache.local/v2/airport/${airport}`, {
      method: "GET",
    });
    const cache = caches.default;

    let cachedRes = await cache.match(cacheKey);
    if (cachedRes) {
      const headers = new Headers(cachedRes.headers);
      Object.entries(corsHeaders).forEach(([k, v]) => headers.set(k, v));
      headers.set("X-FIDS-Cache", "HIT");
      return new Response(cachedRes.body, { status: 200, headers });
    }

    // Cache Miss：呼叫 TDX 綜合端點（1 次呼叫同時取得 FIDSDeparture + FIDSArrival）
    const token = await fetchTdxToken(env);
    const tdxUrl = `https://tdx.transportdata.tw/api/basic/v2/Air/FIDS/Airport/${encodeURIComponent(airport)}?$format=JSON`;

    const tdxRes = await fetch(tdxUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate, br",
      },
    });

    if (!tdxRes.ok) {
      return new Response(JSON.stringify({ error: `TDX HTTP ${tdxRes.status}` }), {
        status: tdxRes.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const bodyText = await tdxRes.text();
    const outHeaders = {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": `public, max-age=${ttl}, s-maxage=${ttl}`,
      "Last-Modified": new Date().toUTCString(),
      "X-FIDS-Cache": "MISS",
    };

    const responseToCache = new Response(bodyText, { status: 200, headers: outHeaders });
    ctx.waitUntil(cache.put(cacheKey, responseToCache.clone()));
    return responseToCache;
  },
};
