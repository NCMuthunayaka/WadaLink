<?php
/**
 * WedaLink Admin Actions Proxy Endpoint (FastAPI-backed)
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/config.php';
requireAdminAuth(true);

$param = static fn (string $key, mixed $default = null): mixed => $_POST[$key] ?? $_GET[$key] ?? $default;
$action = (string)$param('action', '');
$id = (string)$param('id', '');

if (!in_array($action, ['export_csv', 'export_audit_csv', 'review_chat', 'get_stats'], true)) {
    requireCsrf();
}

if ($action === 'export_csv') {
    $res = wedalink_api('GET', '/admin/providers/export', null, true);
    if ($res['status'] === 401) {
        requireAdminAuth(true);
    }
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename=wedalink_provider_directory_' . date('Ymd_His') . '.csv');
    echo $res['raw'];
    exit;
}

if ($action === 'export_audit_csv') {
    $query = http_build_query(array_filter([
        'category' => $_GET['category'] ?? null,
        'date_range' => $_GET['date_range'] ?? null,
    ]));
    $path = '/admin/logs/export' . ($query !== '' ? '?' . $query : '');
    $res = wedalink_api('GET', $path, null, true);
    if ($res['status'] === 401) {
        requireAdminAuth(true);
    }
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename=wedalink_audit_trail_' . date('Ymd_His') . '.csv');
    echo $res['raw'];
    exit;
}

header('Content-Type: application/json; charset=utf-8');
$response = ['success' => false, 'message' => 'Invalid action'];

if ($action === 'approve_provider' && $id !== '') {
    $providerId = (int)$id;
    $res = wedalink_api('POST', "/admin/providers/{$providerId}/approve");
    $ok = $res['status'] === 200;
    $response = [
        'success' => $ok,
        'message' => $ok ? "Provider #{$providerId} approved." : ($res['data']['detail'] ?? 'Failed to approve provider.'),
    ];
} elseif ($action === 'reject_provider' && $id !== '') {
    $providerId = (int)$id;
    $reason = (string)$param('reason', 'Incomplete documentation');
    $res = wedalink_api('POST', "/admin/providers/{$providerId}/reject", ['reason' => $reason]);
    $ok = $res['status'] === 200;
    $response = [
        'success' => $ok,
        'message' => $ok ? "Provider #{$providerId} rejected." : ($res['data']['detail'] ?? 'Failed to reject provider.'),
    ];
} elseif ($action === 'suspend_provider' && $id !== '') {
    $providerId = (int)$id;
    $reason = (string)$param('reason', 'Compliance audit suspension');
    $res = wedalink_api('POST', "/admin/providers/{$providerId}/suspend", ['reason' => $reason]);
    $ok = $res['status'] === 200;
    $response = [
        'success' => $ok,
        'message' => $ok ? "Provider #{$providerId} suspended." : ($res['data']['detail'] ?? 'Failed to suspend provider.'),
    ];
} elseif (($action === 'approve_listing' || $action === 'remove_listing') && $id !== '') {
    $decision = $action === 'approve_listing' ? 'approve' : 'remove';
    $numericId = (int)preg_replace('/\D+/', '', $id);
    $isEquipment = str_starts_with(strtoupper($id), 'EQ-');
    $path = $isEquipment
        ? "/admin/equipment/{$numericId}/{$decision}"
        : "/admin/service-requests/{$numericId}/{$decision}";
    $res = wedalink_api('POST', $path);
    $ok = $res['status'] === 200;
    $response = [
        'success' => $ok,
        'message' => $ok ? "Listing #{$id} updated." : ($res['data']['detail'] ?? 'Failed to update listing.'),
    ];
} elseif ($action === 'reassign_category' && $id !== '') {
    $requestId = (int)preg_replace('/\D+/', '', $id);
    $categoryId = (int)$param('category_id', 0);
    $res = wedalink_api('PATCH', "/admin/service-requests/{$requestId}/category", ['category_id' => $categoryId]);
    $ok = $res['status'] === 200;
    $response = [
        'success' => $ok,
        'message' => $ok ? 'Category updated.' : ($res['data']['detail'] ?? 'Failed to update category.'),
        'data' => $res['data'],
    ];
} elseif ($action === 'flag_request' && $id !== '') {
    $requestId = (int)preg_replace('/\D+/', '', $id);
    $reason = (string)$param('reason', 'Flagged by admin');
    $res = wedalink_api('POST', "/admin/service-requests/{$requestId}/flag", ['reason' => $reason]);
    $ok = $res['status'] === 200;
    $response = [
        'success' => $ok,
        'message' => $ok ? 'Service request flagged.' : ($res['data']['detail'] ?? 'Failed to flag request.'),
    ];
} elseif ($action === 'equipment_action' && $id !== '') {
    $equipmentId = (int)preg_replace('/\D+/', '', $id);
    $subAction = (string)$param('sub_action', 'approve');
    $reason = trim((string)$param('reason', ''));
    $body = $reason !== '' ? ['reason' => $reason] : null;
    $res = wedalink_api('POST', "/admin/equipment/{$equipmentId}/{$subAction}", $body);
    $ok = $res['status'] === 200;
    $response = [
        'success' => $ok,
        'message' => $ok ? 'Equipment updated.' : ($res['data']['detail'] ?? 'Failed to update equipment.'),
    ];
} elseif ($action === 'review_action' && $id !== '') {
    $reviewId = (int)preg_replace('/\D+/', '', $id);
    $subAction = (string)$param('sub_action', 'keep');
    $reason = $param('reason');
    $body = $reason !== null ? ['reason' => (string)$reason] : null;
    $res = wedalink_api('POST', "/admin/reviews/{$reviewId}/{$subAction}", $body);
    $ok = $res['status'] === 200;
    $response = [
        'success' => $ok,
        'message' => $ok ? 'Review moderation updated.' : ($res['data']['detail'] ?? 'Failed to moderate review.'),
    ];
} elseif ($action === 'complaint_action' && $id !== '') {
    $complaintId = (int)preg_replace('/\D+/', '', $id);
    $status = (string)$param('status', 'reviewing');
    $note = trim((string)$param('note', ''));
    $res = wedalink_api('PATCH', "/complaints/admin/{$complaintId}", ['status' => $status, 'note' => $note ?: null]);
    $ok = $res['status'] === 200;
    $response = ['success' => $ok, 'message' => $ok ? 'Complaint status updated.' : ($res['data']['detail'] ?? 'Could not update complaint.')];
} elseif ($action === 'review_chat' && $id !== '') {
    $reviewId = (int)preg_replace('/\D+/', '', $id);
    $res = wedalink_api('GET', "/admin/reviews/{$reviewId}/chat");
    $ok = $res['status'] === 200;
    $response = [
        'success' => $ok,
        'data' => $res['data'],
    ];
} elseif ($action === 'get_stats') {
    $stats = getDashboardStats();
    $response = [
        'success' => !empty($stats),
        'stats' => $stats,
        'pending_providers_count' => (int)($stats['pendingApprovals'] ?? 0),
        'pending_listings_count' => (int)($stats['pendingListings'] ?? 0),
    ];
}

if (($res['status'] ?? 200) === 401) {
    requireAdminAuth(true);
}

echo json_encode($response);
