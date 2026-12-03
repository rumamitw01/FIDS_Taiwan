<?php
/* ==========================================================
 * FIDS_Taiwan — Apache + PHP 零常駐後端快取核心 (api/common.php)
 *
 * 特色：
 *   1. 自動讀取根目錄 .env 的 TDX_CLIENT_ID / TDX_CLIENT_SECRET
 *   2. 永久保存配額帳本 (fids-quota.json) 與航班快取 (fids-cache.json) 分離儲存：
 *      優先寫入 api/data/ 或 .data/；若權限不足，優先使用 PHP session 永久目錄
 *      (/var/lib/php/sessions)，避開 Linux systemd PrivateTmp 重開機/重啟 Apache 被清空的問題！
 *   3. 預設啟用 eco 極省點排程（日間 30m / 離峰 45m / 深夜 180m，每日上限 40 次）
 * ========================================================== */

define('DEFAULT_TDX_CLIENT_ID', '');
define('DEFAULT_TDX_CLIENT_SECRET', '');
define('DEFAULT_TDX_STRATEGY', 'eco');      // 'eco' (日間 30m / 離峰 45m / 深夜 180m) | '24h' (12m/15m/45m)
define('DEFAULT_DAILY_LIMIT', 40);          // 每日硬上限 40 次（約 0.04 點/日）
define('DEFAULT_MONTHLY_LIMIT', 2800);      // 每月安全硬上限 2,800 次（免費額度 3 點 = 3,000 次）

// 依據昨日 TDX 後台實際帳單 (119+14+1=134 次, 9238+3213+114=12565 KB, 0.139+0.03+0.002=0.171 點) 作為初始基準
define('BASELINE_MONTH_KEY', '2026-10');
define('BASELINE_MONTH_CALLS', 134);
define('BASELINE_MONTH_KB', 12565);
define('BASELINE_MONTH_POINTS', 0.171);

define('ROOT_DIR', dirname(__DIR__));

/**
 * 自動選擇「跨重開機／跨 Apache 重啟」不會消失的可寫入目錄
 */
function fids_get_data_dir(): string {
    static $resolved = null;
    if ($resolved !== null) return $resolved;

    // 1. 優先使用專案內 api/data 或 .data（最永久、直觀）
    $candidates = [
        __DIR__ . '/data',
        ROOT_DIR . '/.data',
    ];
    foreach ($candidates as $dir) {
        if (!is_dir($dir)) {
            @mkdir($dir, 0777, true);
        }
        if (is_dir($dir) && is_writable($dir)) {
            $ht = $dir . '/.htaccess';
            if (!is_file($ht)) {
                @file_put_contents($ht, "Require all denied\nDeny from all\n");
            }
            $resolved = $dir;
            return $resolved;
        }
    }

    // 2. 次選：PHP session 儲存目錄（Ubuntu/Debian 為 /var/lib/php/sessions，位於永久磁碟且 www-data 可寫入，不受 systemd PrivateTmp 清空影響）
    $sessDir = session_save_path();
    if (strpos($sessDir, ';') !== false) {
        $parts = explode(';', $sessDir);
        $sessDir = end($parts);
    }
    if ($sessDir && is_dir($sessDir) && is_writable($sessDir)) {
        $resolved = rtrim($sessDir, '/\\');
        return $resolved;
    }

    // 3. 再次選：/var/tmp（FHS 標準規定重開機不清除）或系統預設 tmp
    $varTmp = '/var/tmp/fids_taiwan_' . substr(md5(ROOT_DIR), 0, 8);
    if (!is_dir($varTmp)) {
        @mkdir($varTmp, 0777, true);
    }
    if (is_dir($varTmp) && is_writable($varTmp)) {
        $resolved = $varTmp;
        return $resolved;
    }

    $tmpDir = rtrim(sys_get_temp_dir(), '/\\') . '/fids_taiwan_data_' . substr(md5(ROOT_DIR), 0, 8);
    if (!is_dir($tmpDir)) {
        @mkdir($tmpDir, 0777, true);
    }
    $resolved = $tmpDir;
    return $resolved;
}

function fids_is_persistent_dir(): bool {
    $d = fids_get_data_dir();
    return strpos($d, ROOT_DIR) === 0 || strpos($d, '/var/lib/') === 0;
}

function fids_quota_file(): string {
    $prefix = strpos(fids_get_data_dir(), '/var/lib/php') === 0 ? 'sess_fids_tw_' . substr(md5(ROOT_DIR), 0, 6) . '_' : '';
    return fids_get_data_dir() . '/' . $prefix . 'fids-quota.json';
}

function fids_cache_file(): string {
    $prefix = strpos(fids_get_data_dir(), '/var/lib/php') === 0 ? 'sess_fids_tw_' . substr(md5(ROOT_DIR), 0, 6) . '_' : '';
    return fids_get_data_dir() . '/' . $prefix . 'fids-cache.json';
}

function fids_lock_file(): string {
    $prefix = strpos(fids_get_data_dir(), '/var/lib/php') === 0 ? 'sess_fids_tw_' . substr(md5(ROOT_DIR), 0, 6) . '_' : '';
    return fids_get_data_dir() . '/' . $prefix . 'fids-state.lock';
}

function fids_load_env(): array {
    $env = [
        'TDX_CLIENT_ID'     => getenv('TDX_CLIENT_ID') ?: DEFAULT_TDX_CLIENT_ID,
        'TDX_CLIENT_SECRET' => getenv('TDX_CLIENT_SECRET') ?: DEFAULT_TDX_CLIENT_SECRET,
        'TDX_STRATEGY'      => getenv('TDX_STRATEGY') ?: DEFAULT_TDX_STRATEGY,
        'TDX_DAILY_LIMIT'   => (int)(getenv('TDX_DAILY_LIMIT') ?: DEFAULT_DAILY_LIMIT),
        'TDX_MONTHLY_LIMIT' => (int)(getenv('TDX_MONTHLY_LIMIT') ?: DEFAULT_MONTHLY_LIMIT),
    ];

    $envPath = ROOT_DIR . '/.env';
    if (is_file($envPath) && is_readable($envPath)) {
        $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        foreach ($lines as $line) {
            $line = preg_replace('/^\xEF\xBB\xBF/', '', $line);
            $s = trim($line);
            if ($s === '' || $s[0] === '#' || strpos($s, '=') === false) continue;
            [$k, $v] = explode('=', $s, 2);
            $k = trim($k);
            $v = trim(trim($v), "\"'");
            if ($k !== '' && $v !== '') {
                $env[$k] = in_array($k, ['TDX_MONTHLY_LIMIT', 'TDX_DAILY_LIMIT'], true) ? (int)$v : $v;
            }
        }
    }
    return $env;
}

function fids_tw_parts(): array {
    $tz = new DateTimeZone('Asia/Taipei');
    $now = new DateTimeImmutable('now', $tz);
    $hm = (int)$now->format('G') + ((int)$now->format('i') / 60.0);
    return [
        'monthKey'   => $now->format('Y-m'),
        'dayKey'     => $now->format('Y-m-d'),
        'hm'         => $hm,
        'dayOfMonth' => (int)$now->format('j'),
    ];
}

function fids_default_quota(): array {
    $tw = fids_tw_parts();
    $isBaselineMonth = ($tw['monthKey'] === BASELINE_MONTH_KEY);
    return [
        'monthKey'    => $tw['monthKey'],
        'dayKey'      => $tw['dayKey'],
        'monthCalls'  => $isBaselineMonth ? BASELINE_MONTH_CALLS : 0,
        'dayCalls'    => 0,
        'monthKB'     => $isBaselineMonth ? BASELINE_MONTH_KB : 0,
        'monthPoints' => $isBaselineMonth ? BASELINE_MONTH_POINTS : 0.0,
        'hits304'     => 0,
        'lastFetch'   => null,
        'lastStatus'  => '尚未呼叫',
        'lastSizeKB'  => 0,
    ];
}

function fids_read_state(): array {
    $quota = fids_default_quota();
    $qFile = fids_quota_file();
    if (is_file($qFile) && is_readable($qFile)) {
        $rawQ = @file_get_contents($qFile);
        $parsedQ = $rawQ ? json_decode($rawQ, true) : null;
        if (is_array($parsedQ) && isset($parsedQ['monthCalls'])) {
            $quota = array_merge($quota, $parsedQ);
            // 若舊檔因重開機曾歸零（小於昨日已發生的 134 次基準），自動補回昨日基準
            if (($quota['monthKey'] ?? '') === BASELINE_MONTH_KEY && $quota['monthCalls'] < BASELINE_MONTH_CALLS) {
                $quota['monthCalls']  += BASELINE_MONTH_CALLS;
                $quota['monthKB']     = max((int)($quota['monthKB'] ?? 0), BASELINE_MONTH_KB);
                $quota['monthPoints'] = round(max((float)($quota['monthPoints'] ?? 0), BASELINE_MONTH_POINTS), 4);
            }
        }
    }

    $cache = [
        'token'          => null,
        'tokenExpiresAt' => 0,
        'airports'       => [],
    ];
    $cFile = fids_cache_file();
    if (is_file($cFile) && is_readable($cFile)) {
        $rawC = @file_get_contents($cFile);
        $parsedC = $rawC ? json_decode($rawC, true) : null;
        if (is_array($parsedC)) {
            $cache = array_merge($cache, $parsedC);
        }
    }

    return [
        'token'          => $cache['token'],
        'tokenExpiresAt' => $cache['tokenExpiresAt'],
        'quota'          => $quota,
        'airports'       => $cache['airports'],
    ];
}

function fids_write_quota(array $quota): void {
    $qFile = fids_quota_file();
    $tmp = $qFile . '.tmp';
    @file_put_contents($tmp, json_encode($quota, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
    @rename($tmp, $qFile);
}

function fids_write_state(array $state): void {
    if (isset($state['quota']) && is_array($state['quota'])) {
        fids_write_quota($state['quota']);
    }
    $cFile = fids_cache_file();
    $tmp = $cFile . '.tmp';
    $cachePayload = [
        'token'          => $state['token'] ?? null,
        'tokenExpiresAt' => $state['tokenExpiresAt'] ?? 0,
        'airports'       => $state['airports'] ?? [],
    ];
    @file_put_contents($tmp, json_encode($cachePayload, JSON_UNESCAPED_UNICODE));
    @rename($tmp, $cFile);
}

function fids_sync_rollover(array &$state): bool {
    $tw = fids_tw_parts();
    $q = &$state['quota'];
    $changed = false;
    if (($q['monthKey'] ?? '') !== $tw['monthKey']) {
        $isBaseline = ($tw['monthKey'] === BASELINE_MONTH_KEY);
        $state['quota'] = [
            'monthKey'    => $tw['monthKey'],
            'dayKey'      => $tw['dayKey'],
            'monthCalls'  => $isBaseline ? BASELINE_MONTH_CALLS : 0,
            'dayCalls'    => 0,
            'monthKB'     => $isBaseline ? BASELINE_MONTH_KB : 0,
            'monthPoints' => $isBaseline ? BASELINE_MONTH_POINTS : 0.0,
            'hits304'     => 0,
            'lastFetch'   => $q['lastFetch'] ?? null,
            'lastStatus'  => $q['lastStatus'] ?? '尚未呼叫',
            'lastSizeKB'  => $q['lastSizeKB'] ?? 0,
        ];
        $changed = true;
    } elseif (($q['dayKey'] ?? '') !== $tw['dayKey']) {
        $q['dayKey'] = $tw['dayKey'];
        $q['dayCalls'] = 0;
        $changed = true;
    }
    return $changed;
}

function fids_compute_ttl(array &$state, array $env): int {
    fids_sync_rollover($state);
    $tw = fids_tw_parts();
    $q = $state['quota'];
    $limit = (int)$env['TDX_MONTHLY_LIMIT'];
    $dailyLimit = (int)($env['TDX_DAILY_LIMIT'] ?? DEFAULT_DAILY_LIMIT);
    $strategy = strtolower((string)$env['TDX_STRATEGY']);

    if ($q['monthCalls'] >= $limit || $q['dayCalls'] >= $dailyLimit) {
        return 3600;
    }

    $hm = $tw['hm'];

    if ($strategy === '24h') {
        if ($hm >= 1.0 && $hm < 5.5) return 45 * 60;
        if ($hm >= 6.5 && $hm < 22.5) return 12 * 60;
        return 15 * 60;
    }

    // 預設「eco 極省點模式」（日間 30 分鐘 / 離峰 45 分鐘 / 深夜休眠 180 分鐘）：
    if ($hm >= 0.5 && $hm < 5.5) return 180 * 60;
    if ($hm >= 7.0 && $hm < 22.0) return 30 * 60;
    return 45 * 60;
}

/**
 * 通用 HTTP 請求（優先使用 cURL 並回傳實際下載壓縮大小，供精準計算 TDX KB 與點數）
 */
function fids_http_request(string $url, string $method = 'GET', array $headers = [], ?string $postBody = null): array {
    $headers[] = 'Accept-Encoding: gzip';
    $headers[] = 'User-Agent: FIDS_Taiwan/1.0';

    if (function_exists('curl_init')) {
        $lastMod = null;
        $ch = curl_init($url);
        $opts = [
            CURLOPT_CUSTOMREQUEST  => $method,
            CURLOPT_HTTPHEADER     => $headers,
            CURLOPT_ENCODING       => 'gzip',
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => 25,
            CURLOPT_HEADERFUNCTION => function ($ch, $line) use (&$lastMod) {
                if (stripos($line, 'Last-Modified:') === 0) {
                    $lastMod = trim(substr($line, 14));
                }
                return strlen($line);
            },
        ];
        if ($postBody !== null) {
            $opts[CURLOPT_POSTFIELDS] = $postBody;
        }
        curl_setopt_array($ch, $opts);
        $body = curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $dlBytes = (int)curl_getinfo($ch, CURLINFO_SIZE_DOWNLOAD);
        $err  = curl_error($ch);
        curl_close($ch);
        if ($dlBytes <= 0 && is_string($body)) {
            $dlBytes = strlen(gzencode($body, 6));
        }
        return [
            'code'         => $code,
            'body'         => $body !== false ? $body : '',
            'lastModified' => $lastMod,
            'bytes'        => $dlBytes,
            'error'        => $err,
        ];
    }

    $ctxOpts = [
        'http' => [
            'method'        => $method,
            'header'        => implode("\r\n", $headers),
            'timeout'       => 25,
            'ignore_errors' => true,
        ],
    ];
    if ($postBody !== null) {
        $ctxOpts['http']['content'] = $postBody;
    }
    $ctx = stream_context_create($ctxOpts);
    $raw = @file_get_contents($url, false, $ctx);
    $dlBytes = is_string($raw) ? strlen($raw) : 0;
    $code = 0;
    $lastMod = null;
    $isGzip = false;

    if (isset($http_response_header) && is_array($http_response_header)) {
        foreach ($http_response_header as $h) {
            if (preg_match('#^HTTP/\S+\s+(\d{3})#i', $h, $m)) {
                $code = (int)$m[1];
            } elseif (stripos($h, 'Last-Modified:') === 0) {
                $lastMod = trim(substr($h, 14));
            } elseif (stripos($h, 'Content-Encoding:') === 0 && stripos($h, 'gzip') !== false) {
                $isGzip = true;
            }
        }
    }
    if ($raw !== false && $isGzip && function_exists('gzdecode')) {
        $decoded = @gzdecode($raw);
        if ($decoded !== false) $raw = $decoded;
    }
    return [
        'code'         => $code,
        'body'         => $raw !== false ? $raw : '',
        'lastModified' => $lastMod,
        'bytes'        => $dlBytes,
        'error'        => $raw === false ? 'stream failed' : '',
    ];
}

function fids_get_token(array &$state, array $env): string {
    $nowMs = (int)(microtime(true) * 1000);
    if (!empty($state['token']) && ($state['tokenExpiresAt'] ?? 0) > $nowMs) {
        return $state['token'];
    }

    $id = trim((string)$env['TDX_CLIENT_ID']);
    $secret = trim((string)$env['TDX_CLIENT_SECRET']);
    if ($id === '' || $secret === '') {
        throw new RuntimeException('尚未設定 TDX_CLIENT_ID / TDX_CLIENT_SECRET（請確認專案根目錄有上傳 .env 檔案）');
    }

    $res = fids_http_request(
        'https://tdx.transportdata.tw/auth/realms/TDXConnect/protocol/openid-connect/token',
        'POST',
        ['Content-Type: application/x-www-form-urlencoded'],
        http_build_query([
            'grant_type'    => 'client_credentials',
            'client_id'     => $id,
            'client_secret' => $secret,
        ])
    );

    if ($res['code'] !== 200) {
        throw new RuntimeException("TDX Token 取得失敗 (HTTP {$res['code']} {$res['error']})");
    }

    $data = json_decode($res['body'], true);
    if (empty($data['access_token'])) {
        throw new RuntimeException('TDX Token 回應格式異常');
    }

    $expiresIn = (int)($data['expires_in'] ?? 86400);
    $state['token'] = $data['access_token'];
    $state['tokenExpiresAt'] = $nowMs + ($expiresIn - 1800) * 1000;
    return $state['token'];
}

function fids_count_flights($data): int {
    if (!is_array($data)) return 0;
    if (isset($data['FIDSDeparture']) || isset($data['FIDSArrival'])) {
        $dep = is_array($data['FIDSDeparture'] ?? null) ? count($data['FIDSDeparture']) : 0;
        $arr = is_array($data['FIDSArrival'] ?? null) ? count($data['FIDSArrival']) : 0;
        return $dep + $arr;
    }
    $total = 0;
    $isAirportBlocks = false;
    foreach ($data as $item) {
        if (!is_array($item)) continue;
        if (isset($item['FIDSDeparture']) || isset($item['FIDSArrival'])) {
            $isAirportBlocks = true;
            $total += is_array($item['FIDSDeparture'] ?? null) ? count($item['FIDSDeparture']) : 0;
            $total += is_array($item['FIDSArrival'] ?? null) ? count($item['FIDSArrival']) : 0;
        }
    }
    return $isAirportBlocks ? $total : count($data);
}

function fids_send_json(int $status, $payload, array $headers = []): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    foreach ($headers as $k => $v) {
        header("{$k}: {$v}");
    }
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}
