<?php
/* ==========================================================
 * GET api/fids.php?airport=TPE — 全臺 17 機場共用單一快取（1 次呼叫更新全臺！）
 *
 * 採用 TDX /v2/Air/FIDS/Airport 端點取代 /v2/Air/FIDS/Flight：
 *   - /Air/FIDS/Flight 會漏掉松山國內出發 (TSA T2) 的表定時間與臺中國際出發 (RMQ I)，
 *     導致明明有飛機的機場出現「目前無航班資訊」。
 *   - /Air/FIDS/Airport 1 次呼叫即可取得全臺 17 機場完整 FIDSDeparture / FIDSArrival
 *     （含桃園跨昨日/今日/明日航班），並於後端濾除貨機與精簡欄位、同日防呆合併，
 *     避免 TDX/民航局瞬間同步異常時把有效快取蓋成空陣列。
 * ========================================================== */
require_once __DIR__ . '/common.php';

define('FIDS_CACHE_SCHEMA', 'fids-airport-v2');

$airport = strtoupper(trim((string)($_GET['airport'] ?? 'TPE')));
if (!preg_match('/^[A-Z0-9]{3,4}$/', $airport)) {
    $airport = 'TPE';
}
$force = isset($_GET['force']) && $_GET['force'] === '1';

function fids_compact_flight_rows(array $rows): array {
    static $keepKeys = [
        'FlightDate'             => true,
        'FlightNumber'           => true,
        'AirlineID'              => true,
        'DepartureAirportID'     => true,
        'ArrivalAirportID'       => true,
        'ScheduleDepartureTime'  => true,
        'EstimatedDepartureTime' => true,
        'ActualDepartureTime'    => true,
        'ScheduleArrivalTime'    => true,
        'EstimatedArrivalTime'   => true,
        'ActualArrivalTime'      => true,
        'DepartureRemark'        => true,
        'ArrivalRemark'          => true,
        'Remark'                 => true,
        'Terminal'               => true,
        'DepartureTerminal'      => true,
        'ArrivalTerminal'        => true,
        'Gate'                   => true,
        'DepartureGate'          => true,
        'ArrivalGate'            => true,
        'CheckCounter'           => true,
        'BaggageClaim'           => true,
        'AcType'                 => true,
        'CodeShare'              => true,
    ];
    $out = [];
    foreach ($rows as $row) {
        if (!is_array($row)) continue;
        if (!empty($row['IsCargo'])) continue;
        $slim = [];
        foreach ($row as $k => $v) {
            if (!isset($keepKeys[$k])) continue;
            if ($v === '' || $v === null) continue;
            $slim[$k] = $v;
        }
        if (!empty($slim)) {
            $out[] = $slim;
        }
    }
    return $out;
}

function fids_compact_airport_blocks(array $raw): array {
    // 單一機場物件包裝成陣列處理
    if (isset($raw['FIDSDeparture']) || isset($raw['FIDSArrival'])) {
        $raw = [$raw];
    }
    $byAirport = [];
    foreach ($raw as $block) {
        if (!is_array($block)) continue;
        if (!isset($block['FIDSDeparture']) && !isset($block['FIDSArrival'])) continue;
        $aid = strtoupper(trim((string)($block['AirportID'] ?? '')));
        if ($aid === '') continue;
        $deps = is_array($block['FIDSDeparture'] ?? null) ? fids_compact_flight_rows($block['FIDSDeparture']) : [];
        $arrs = is_array($block['FIDSArrival'] ?? null) ? fids_compact_flight_rows($block['FIDSArrival']) : [];
        $byAirport[$aid] = [
            'AirportID'     => $aid,
            'FIDSDeparture' => $deps,
            'FIDSArrival'   => $arrs,
        ];
    }
    return array_values($byAirport);
}

/**
 * 同日防呆合併：若 TDX / 民航局在當天某次同步瞬間漏掉某機場（或某方向突然歸零），
 * 保留同一台灣日期 6 小時內的既有有效航班，避免明明有飛機的機場突然顯示空看板。
 */
function fids_merge_same_day_blocks(array $freshBlocks, ?array $prevCache, string $twDate, int $nowMs): array {
    if (!is_array($prevCache)
        || ($prevCache['schema'] ?? '') !== FIDS_CACHE_SCHEMA
        || ($prevCache['twDate'] ?? '') !== $twDate
        || empty($prevCache['data'])
        || !is_array($prevCache['data'])
        || ($nowMs - (int)($prevCache['fetchedAt'] ?? 0)) > 6 * 3600 * 1000
    ) {
        return $freshBlocks;
    }

    $merged = [];
    foreach ($freshBlocks as $b) {
        if (!is_array($b) || empty($b['AirportID'])) continue;
        $merged[strtoupper((string)$b['AirportID'])] = $b;
    }

    foreach ($prevCache['data'] as $old) {
        if (!is_array($old) || empty($old['AirportID'])) continue;
        $aid = strtoupper((string)$old['AirportID']);
        $oldDep = is_array($old['FIDSDeparture'] ?? null) ? $old['FIDSDeparture'] : [];
        $oldArr = is_array($old['FIDSArrival'] ?? null) ? $old['FIDSArrival'] : [];
        if (empty($oldDep) && empty($oldArr)) continue;

        if (!isset($merged[$aid])) {
            $merged[$aid] = $old;
            continue;
        }
        if (empty($merged[$aid]['FIDSDeparture']) && !empty($oldDep)) {
            $merged[$aid]['FIDSDeparture'] = $oldDep;
        }
        if (empty($merged[$aid]['FIDSArrival']) && !empty($oldArr)) {
            $merged[$aid]['FIDSArrival'] = $oldArr;
        }
    }

    return array_values($merged);
}

function fids_filter_for_airport(array $allFlights, string $code): array {
    if (isset($allFlights['FIDSDeparture']) || isset($allFlights['FIDSArrival'])) {
        $aid = strtoupper(trim((string)($allFlights['AirportID'] ?? '')));
        return ($aid === '' || $aid === $code) ? [$allFlights] : [];
    }
    $out = [];
    foreach ($allFlights as $item) {
        if (!is_array($item)) continue;
        if (isset($item['FIDSDeparture']) || isset($item['FIDSArrival'])) {
            $aid = strtoupper(trim((string)($item['AirportID'] ?? '')));
            if ($aid === '' || $aid === $code) {
                $out[] = $item;
            }
            continue;
        }
        $dep = strtoupper(trim((string)($item['DepartureAirportID'] ?? '')));
        $arr = strtoupper(trim((string)($item['ArrivalAirportID'] ?? '')));
        if ($dep === $code || $arr === $code) {
            $out[] = $item;
        }
    }
    return $out;
}

$lockFp = @fopen(fids_lock_file(), 'c+');
if ($lockFp) {
    @flock($lockFp, LOCK_EX);
}

try {
    $env = fids_load_env();
    $state = fids_read_state();
    fids_sync_rollover($state);

    $tw = fids_tw_parts();
    $ttlSec = fids_compute_ttl($state, $env);
    $nowMs = (int)(microtime(true) * 1000);
    $cachedAll = $state['airports']['ALL'] ?? null;

    // 強制重新整理 (force=1) 時，若新架構快取未滿 5 分鐘仍直接回傳快取，防止重新整理或多人點擊洗爆額度
    $minForceGapMs = 300 * 1000;
    $cacheAgeMs = is_array($cachedAll) ? ($nowMs - ($cachedAll['fetchedAt'] ?? 0)) : PHP_INT_MAX;
    $hasValidSchemaCache = is_array($cachedAll)
        && ($cachedAll['schema'] ?? '') === FIDS_CACHE_SCHEMA
        && isset($cachedAll['data'])
        && is_array($cachedAll['data'])
        && fids_count_flights($cachedAll['data']) > 0;

    // 跨台灣午夜 00:15 後強制換日刷新，避免沿用前一日深夜 180 分鐘長快取
    $crossedDayNeedsRefresh = $hasValidSchemaCache
        && (($cachedAll['twDate'] ?? '') !== $tw['dayKey'])
        && ($tw['hm'] >= 0.25);

    if ($hasValidSchemaCache && !$crossedDayNeedsRefresh) {
        if ((!$force && $cacheAgeMs < $ttlSec * 1000) || ($force && $cacheAgeMs < $minForceGapMs)) {
            $remainSec = max(60, (int)ceil(($ttlSec * 1000 - $cacheAgeMs) / 1000));
            $filtered = fids_filter_for_airport($cachedAll['data'], $airport);
            fids_send_json(200, $filtered, [
                'Cache-Control' => 'no-cache',
                'X-FIDS-Source' => 'cache-all-17',
                'X-FIDS-TTL'    => (string)$remainSec,
                'X-FIDS-Cycle'  => (string)$ttlSec,
            ]);
        }
    }

    $limit = (int)$env['TDX_MONTHLY_LIMIT'];
    $dailyLimit = (int)($env['TDX_DAILY_LIMIT'] ?? DEFAULT_DAILY_LIMIT);
    if ($state['quota']['monthCalls'] >= $limit || (!$force && $state['quota']['dayCalls'] >= $dailyLimit)) {
        if (is_array($cachedAll) && !empty($cachedAll['data'])) {
            $filtered = fids_filter_for_airport($cachedAll['data'], $airport);
            fids_send_json(200, $filtered, [
                'Cache-Control' => 'no-cache',
                'X-FIDS-Source' => 'quota-protected-cache',
                'X-FIDS-TTL'    => (string)$ttlSec,
                'X-FIDS-Cycle'  => (string)$ttlSec,
            ]);
        }
        throw new RuntimeException("已達免費額度保護上限 (今日 {$state['quota']['dayCalls']}/{$dailyLimit} 次，本月 {$state['quota']['monthCalls']}/{$limit} 次)");
    }

    $token = fids_get_token($state, $env);
    // 1 次呼叫拿齊全臺 17 座機場完整出發/抵達航班（修正 /Air/FIDS/Flight 漏失松山國內與臺中國際出發問題）
    $url = 'https://tdx.transportdata.tw/api/basic/v2/Air/FIDS/Airport?$format=JSON';

    $reqHeaders = [
        'Authorization: Bearer ' . $token,
        'Accept: application/json',
    ];
    if ($hasValidSchemaCache && !empty($cachedAll['lastModified']) && !$crossedDayNeedsRefresh) {
        $reqHeaders[] = 'If-Modified-Since: ' . $cachedAll['lastModified'];
    }

    $res = fids_http_request($url, 'GET', $reqHeaders);
    $httpCode = $res['code'];
    $lastModifiedHeader = $res['lastModified'] ?: (gmdate('D, d M Y H:i:s') . ' GMT');

    if ($httpCode === 304 && $hasValidSchemaCache) {
        $state['quota']['hits304'] = (int)($state['quota']['hits304'] ?? 0) + 1;
        $state['quota']['lastFetch'] = gmdate('c');
        $state['quota']['lastStatus'] = '304 Not Modified (全臺 17 機場 0 流量)';
        $state['airports']['ALL']['fetchedAt'] = $nowMs;
        fids_write_state($state);

        $filtered = fids_filter_for_airport($cachedAll['data'], $airport);
        fids_send_json(200, $filtered, [
            'Cache-Control' => 'no-cache',
            'X-FIDS-Source' => '304-not-modified',
            'X-FIDS-TTL'    => (string)$ttlSec,
            'X-FIDS-Cycle'  => (string)$ttlSec,
        ]);
    }

    if ($httpCode !== 200) {
        throw new RuntimeException("TDX API HTTP {$httpCode} {$res['error']}");
    }

    $data = json_decode($res['body'], true);
    if (!is_array($data)) {
        throw new RuntimeException('TDX JSON 解析失敗');
    }

    $compacted = fids_compact_airport_blocks($data);
    $freshCount = fids_count_flights($compacted);

    $sizeKB = max(1, (int)round(($res['bytes'] ?? strlen($res['body'])) / 1024));
    // TDX 計費：單次壓縮傳輸 <= 80KB 計 0.001 點，超過則依級距遞增
    $callPoints = $sizeKB <= 80 ? 0.001 : round(ceil($sizeKB / 80) * 0.001, 4);

    $state['quota']['dayCalls'] += 1;
    $state['quota']['monthCalls'] += 1;
    $state['quota']['lastSizeKB'] = $sizeKB;
    $state['quota']['monthKB'] = (int)($state['quota']['monthKB'] ?? 0) + $sizeKB;
    $state['quota']['monthPoints'] = round((float)($state['quota']['monthPoints'] ?? 0) + $callPoints, 4);
    $state['quota']['lastFetch'] = gmdate('c');

    // 若上游瞬間回傳 0 筆（例如午夜換日或民航局資料同步空窗），切勿把有效快取蓋成空陣列
    if ($freshCount === 0 && is_array($cachedAll) && fids_count_flights($cachedAll['data'] ?? []) > 0) {
        $state['quota']['lastStatus'] = "上游暫時回傳 0 筆，沿用先前快取 ({$sizeKB} KB)";
        fids_write_state($state);
        $filtered = fids_filter_for_airport($cachedAll['data'], $airport);
        fids_send_json(200, $filtered, [
            'Cache-Control' => 'no-cache',
            'X-FIDS-Source' => 'empty-upstream-fallback',
            'X-FIDS-TTL'    => '180',
            'X-FIDS-Cycle'  => (string)$ttlSec,
        ]);
    }

    $mergedData = fids_merge_same_day_blocks($compacted, $cachedAll, $tw['dayKey'], $nowMs);
    $mergedCount = fids_count_flights($mergedData);

    $state['quota']['lastStatus'] = "200 OK 全臺同步 ({$mergedCount} 筆客運 / {$sizeKB} KB, 今日 {$state['quota']['dayCalls']}/{$dailyLimit} 次)";
    $state['airports']['ALL'] = [
        'schema'       => FIDS_CACHE_SCHEMA,
        'twDate'       => $tw['dayKey'],
        'fetchedAt'    => $nowMs,
        'lastModified' => $lastModifiedHeader,
        'data'         => $mergedData,
    ];
    fids_write_state($state);

    $filtered = fids_filter_for_airport($mergedData, $airport);
    fids_send_json(200, $filtered, [
        'Cache-Control' => 'no-cache',
        'X-FIDS-Source' => 'tdx-live-all-17',
        'X-FIDS-TTL'    => (string)$ttlSec,
        'X-FIDS-Cycle'  => (string)$ttlSec,
    ]);
} catch (Throwable $e) {
    if (isset($state) && is_array($state)) {
        $state['quota']['lastStatus'] = '錯誤: ' . $e->getMessage();
        fids_write_state($state);
        if (!empty($state['airports']['ALL']['data'])) {
            $filtered = fids_filter_for_airport($state['airports']['ALL']['data'], $airport);
            fids_send_json(200, $filtered, [
                'Cache-Control' => 'no-cache',
                'X-FIDS-Source' => 'stale-cache-fallback',
                'X-FIDS-TTL'    => '180',
            ]);
        }
    }
    fids_send_json(503, ['error' => $e->getMessage()]);
} finally {
    if ($lockFp) {
        @flock($lockFp, LOCK_UN);
        @fclose($lockFp);
    }
}
