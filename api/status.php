<?php
/* ==========================================================
 * GET / POST api/status.php — 回報與校準 VPS 後端之 TDX 配額與快取狀態
 * ========================================================== */
require_once __DIR__ . '/common.php';

$env = fids_load_env();
$state = fids_read_state();
if (fids_sync_rollover($state)) {
    fids_write_quota($state['quota']);
}

// 支援管理員從隱藏後台 (admin.html) 手動校準本月實際已用次數／KB／點數
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $raw = file_get_contents('php://input');
    $body = $raw ? json_decode($raw, true) : $_POST;
    if (is_array($body) && ($body['action'] ?? '') === 'calibrate') {
        if (isset($body['monthCalls'])) {
            $state['quota']['monthCalls'] = max(0, (int)$body['monthCalls']);
        }
        if (isset($body['dayCalls'])) {
            $state['quota']['dayCalls'] = max(0, (int)$body['dayCalls']);
        }
        if (isset($body['monthKB'])) {
            $state['quota']['monthKB'] = max(0, (int)$body['monthKB']);
        }
        if (isset($body['monthPoints'])) {
            $state['quota']['monthPoints'] = round(max(0.0, (float)$body['monthPoints']), 4);
        }
        $state['quota']['lastStatus'] = '已由管理員手動對齊 TDX 官方帳單數據';
        fids_write_quota($state['quota']);
    }
}

$ttlSeconds = fids_compute_ttl($state, $env);
$configured = ($env['TDX_CLIENT_ID'] !== '' && $env['TDX_CLIENT_SECRET'] !== '');

if (!$configured && $state['quota']['lastStatus'] === '尚未呼叫') {
    $state['quota']['lastStatus'] = 'VPS 上未偵測到 .env 金鑰（請確認隱藏檔 .env 有上傳至根目錄）';
}

$cachedAll = $state['airports']['ALL'] ?? null;
$nowMs = (int)(microtime(true) * 1000);
$cacheAgeSec = (is_array($cachedAll) && !empty($cachedAll['fetchedAt']))
    ? max(0, (int)round(($nowMs - $cachedAll['fetchedAt']) / 1000))
    : null;
$remainSec = ($cacheAgeSec !== null)
    ? max(0, $ttlSeconds - $cacheAgeSec)
    : 0;

fids_send_json(200, [
    'configured'   => $configured,
    'strategy'     => $env['TDX_STRATEGY'],
    'ttlSeconds'   => $ttlSeconds,
    'remainSeconds'=> $remainSec,
    'cacheAgeSec'  => $cacheAgeSec,
    'cachedCount'  => (is_array($cachedAll) && isset($cachedAll['data']) && is_array($cachedAll['data'])) ? fids_count_flights($cachedAll['data']) : 0,
    'dailyLimit'   => (int)($env['TDX_DAILY_LIMIT'] ?? DEFAULT_DAILY_LIMIT),
    'monthlyLimit' => (int)$env['TDX_MONTHLY_LIMIT'],
    'dataDir'      => fids_get_data_dir(),
    'isPersistent' => fids_is_persistent_dir(),
    'quota'        => $state['quota'],
], ['Cache-Control' => 'no-store']);
