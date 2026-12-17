<?php
/**
 * Proxy authenticated admin requests for uploaded backend media assets.
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/config.php';
requireAdminAuth();

$path = (string)($_GET['path'] ?? '');
if (!preg_match('#^/media/(?:public|private)/[A-Za-z0-9-]+$#', $path)) {
    http_response_code(400);
    exit('Invalid media path');
}

$url = API_BASE_URL . $path;
$ch = curl_init($url);
$headers = ['Accept: image/*'];
if (!empty($_SESSION['admin_jwt'])) {
    $headers[] = 'Authorization: Bearer ' . $_SESSION['admin_jwt'];
}
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => $headers,
    CURLOPT_TIMEOUT => 15,
]);

$raw = curl_exec($ch);
$status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
$contentType = (string)(curl_getinfo($ch, CURLINFO_CONTENT_TYPE) ?: 'application/octet-stream');
curl_close($ch);

if ($raw === false || $status !== 200) {
    http_response_code($status > 0 ? $status : 502);
    exit;
}

header('Content-Type: ' . $contentType);
header('Cache-Control: private, max-age=300');
echo $raw;
