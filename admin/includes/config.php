<?php
/**
 * WedaLink Admin Panel Configuration & FastAPI Client
 * Timezone: Asia/Colombo (SLST UTC +5:30)
 */
declare(strict_types=1);

$sessionDir = getenv('WEDALINK_SESSION_DIR') ?: sys_get_temp_dir() . '/wedalink-sessions';
if (!is_dir($sessionDir)) {
    @mkdir($sessionDir, 0700, true);
}
if (is_dir($sessionDir) && is_writable($sessionDir)) {
    @session_save_path($sessionDir);
}

if (session_status() === PHP_SESSION_NONE) {
    ini_set('session.use_strict_mode', '1');
    session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'secure' => getenv('SESSION_COOKIE_SECURE') === 'true']);
    session_start();
}

function csrfToken(): string
{
    if (empty($_SESSION['csrf_token'])) $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf_token'];
}

function requireCsrf(): void
{
    $token = (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? $_POST['csrf_token'] ?? '');
    if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !hash_equals(csrfToken(), $token)) {
        http_response_code(403);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'Invalid request token. Reload and try again.']);
        exit;
    }
}

date_default_timezone_set('Asia/Colombo');

define('APP_NAME', 'WadaLink');
define('APP_TAGLINE', 'CONTROL CENTER');
define('APP_TIMEZONE', 'SLST (UTC +5:30)');
define(
    'API_BASE_URL',
    rtrim(
        getenv('WEDALINK_API_URL') ?: (getenv('API_BASE_URL') ?: 'http://localhost:8000/api/v1'),
        '/'
    )
);

function getAdminUser(): array
{
    return is_array($_SESSION['admin_user'] ?? null) ? $_SESSION['admin_user'] : [];
}

function getCurrentAdminName(): string
{
    $user = getAdminUser();
    return (string)($user['full_name'] ?? 'System Admin');
}

function getCurrentAdminRole(): string
{
    $user = getAdminUser();
    return ucfirst((string)($user['role'] ?? 'Admin'));
}

function getCurrentAdminInitials(): string
{
    $name = trim(getCurrentAdminName());
    $parts = preg_split('/\s+/', $name) ?: [];
    if (count($parts) >= 2) {
        return strtoupper(substr($parts[0], 0, 1) . substr($parts[count($parts) - 1], 0, 1));
    }
    return strtoupper(substr($name ?: 'AA', 0, 2));
}

define('ADMIN_NAME', getCurrentAdminName());
define('ADMIN_ROLE', getCurrentAdminRole());
define('ADMIN_INITIALS', getCurrentAdminInitials());

/**
 * Resolve relative path to login.php depending on whether we are in /pages/ or root.
 */
function getLoginRedirectUrl(): string
{
    $script = $_SERVER['SCRIPT_NAME'] ?? '';
    return (str_contains($script, '/pages/') || str_contains($script, '/api/'))
        ? '../login.php'
        : 'login.php';
}

function resolveAdminMediaUrl(?string $url, string $fallback = ''): string
{
    $trimmed = trim((string)$url);
    if ($trimmed === '') {
        return $fallback;
    }
    if (preg_match('#^(?:https?://[^/]+)?(/api/v1(/media/[A-Za-z0-9/_-]+))$#', $trimmed, $matches)) {
        $prefix = str_contains($_SERVER['SCRIPT_NAME'] ?? '', '/pages/') ? '../api/media.php' : 'api/media.php';
        return $prefix . '?path=' . rawurlencode($matches[2]);
    }
    return $trimmed;
}

/**
 * Call the FastAPI backend via cURL with the admin JWT stored in $_SESSION.
 */
function wedalink_api(string $method, string $path, ?array $body = null, bool $rawResponse = false): array
{
    $url = API_BASE_URL . '/' . ltrim($path, '/');
    $ch = curl_init($url);
    $headers = [
        'Accept: ' . ($rawResponse ? '*/*' : 'application/json'),
        'Content-Type: application/json',
    ];
    if (!empty($_SESSION['admin_jwt'])) {
        $headers[] = 'Authorization: Bearer ' . $_SESSION['admin_jwt'];
    }

    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST => strtoupper($method),
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_TIMEOUT => 15,
    ]);

    if ($body !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
    }

    $raw = curl_exec($ch);
    $curlErr = curl_error($ch);
    $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($status === 401 || $status === 403) {
        unset($_SESSION['admin_jwt'], $_SESSION['admin_user']);
    }

    if ($raw === false) {
        return [
            'status' => 0,
            'data' => ['detail' => 'Backend connection failed: ' . $curlErr],
            'raw' => '',
        ];
    }

    if ($status === 401) {
        unset($_SESSION['admin_jwt'], $_SESSION['admin_user']);
    }

    $decoded = $rawResponse ? null : json_decode((string)$raw, true);
    return [
        'status' => $status,
        'data' => is_array($decoded) ? $decoded : [],
        'raw' => (string)$raw,
    ];
}

/**
 * Require a valid admin JWT session for pages and API actions.
 */
function requireAdminAuth(bool $isJson = false): void
{
    $role = (string)($_SESSION['admin_user']['role'] ?? '');
    if (!empty($_SESSION['admin_jwt']) && $role === 'admin') {
        return;
    }
    unset($_SESSION['admin_jwt'], $_SESSION['admin_user']);

    if ($isJson) {
        http_response_code(401);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode([
            'success' => false,
            'message' => 'Session expired or not authenticated. Please log in again.',
            'redirect' => getLoginRedirectUrl(),
        ]);
        exit;
    }

    header('Location: ' . getLoginRedirectUrl());
    exit;
}

/**
 * Fetch dashboard summary from FastAPI (cached per PHP request).
 */
function getDashboardStats(): array
{
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }
    $res = wedalink_api('GET', '/admin/dashboard');
    if ($res['status'] === 401) {
        requireAdminAuth(false);
    }
    $cached = ($res['status'] === 200 && is_array($res['data'])) ? $res['data'] : [];
    return $cached;
}

function getPendingProvidersCount(): int
{
    $stats = getDashboardStats();
    return (int)($stats['pendingApprovals'] ?? 0);
}

function getPendingListingsCount(): int
{
    $stats = getDashboardStats();
    return (int)($stats['pendingListings'] ?? 0);
}

function getProviderCategoryCounts(): array
{
    $res = wedalink_api('GET', '/admin/providers?status=pending');
    $providers = ($res['status'] === 200 && is_array($res['data'])) ? $res['data'] : [];
    $counts = [
        'all' => count($providers),
        'Electrician' => 0,
        'Plumber' => 0,
        'AC Tech' => 0,
    ];
    foreach ($providers as $p) {
        $trade = (string)($p['trade'] ?? '');
        if (isset($counts[$trade])) {
            $counts[$trade]++;
        }
    }
    return $counts;
}

function getCsrfToken(): string
{
    if (empty($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function verifyCsrfToken(?string $token): bool
{
    if (empty($_SESSION['csrf_token']) || !is_string($token) || $token === '') {
        return false;
    }
    return hash_equals($_SESSION['csrf_token'], $token);
}