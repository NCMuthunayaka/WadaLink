<?php
/**
 * WedaLink Control Center - Admin Activity Logs
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/config.php';
requireAdminAuth();

$currentPage = 'logs';
$pendingCount = getPendingProvidersCount();
$apiRes = wedalink_api('GET', '/admin/logs');
$rawLogs = ($apiRes['status'] === 200 && is_array($apiRes['data'])) ? $apiRes['data'] : [];

$auditLogs = array_map(static function (array $log): array {
    $createdAt = !empty($log['createdAt']) ? strtotime((string)$log['createdAt']) : false;
    $cat = (string)($log['category'] ?? 'moderation');
    $variant = match ($cat) {
        'approvals' => 'success',
        'suspensions' => 'danger',
        'reviews' => 'warning',
        default => 'info',
    };
    $icon = match ($cat) {
        'approvals' => 'shield-check',
        'suspensions' => 'alert',
        'reviews' => 'eye-off',
        default => 'check-circle',
    };
    return [
        'log_id' => (string)($log['code'] ?? ('#LOG-' . ($log['logId'] ?? '0'))),
        'timestamp_main' => $createdAt ? date('d M Y, h:i A', $createdAt) : 'Just now',
        'timestamp_sub' => 'UTC+5:30 Colombo',
        'date_range' => 'today',
        'admin_name' => (string)($log['adminName'] ?? ADMIN_NAME),
        'admin_initials' => (string)($log['adminInitials'] ?? ADMIN_INITIALS),
        'admin_color' => 'blue',
        'action_label' => (string)($log['actionLabel'] ?? 'Action'),
        'action_variant' => $variant,
        'action_icon' => $icon,
        'category' => $cat,
        'target_title' => (string)($log['targetTitle'] ?? ''),
        'target_sub' => (string)($log['targetSub'] ?? ''),
        'notes' => (string)($log['notes'] ?? ''),
        'status' => ucfirst((string)($log['status'] ?? 'completed')),
        'status_variant' => $variant,
    ];
}, $rawLogs);

// Real database counts
$totalLogs = count($auditLogs);
$approvalsLogs = 0;
$moderationLogs = 0;
$reviewsLogs = 0;
$suspensionsLogs = 0;

foreach ($auditLogs as $item) {
    match ($item['category']) {
        'approvals' => $approvalsLogs++,
        'reviews' => $reviewsLogs++,
        'suspensions' => $suspensionsLogs++,
        default => $moderationLogs++,
    };
}

$adminDisplayName = htmlspecialchars(ADMIN_NAME, ENT_QUOTES, 'UTF-8');

function renderAuditActionIcon(string $icon): string {
    switch ($icon) {
        case 'shield-check':
            return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>';
        case 'trash':
            return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>';
        case 'swap':
            return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/></svg>';
        case 'alert':
            return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
        case 'eye-off':
            return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';
        case 'check-circle':
        default:
            return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>';
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta name="csrf-token" content="<?= htmlspecialchars(csrfToken(), ENT_QUOTES) ?>">
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Activity Logs &bull; <?= htmlspecialchars(APP_NAME) ?></title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="icon" type="image/png" href="../assets/img/favicon.png">
  <link rel="stylesheet" href="../assets/css/admin.css">
</head>
<body>
<div class="admin-shell">
  <!-- Sidebar Navigation -->
  <aside class="sidebar">
    <div class="brand-section">
      <a href="../index.php" style="display: flex; align-items: center; text-decoration: none;">
        <img src="../assets/images/WadaLink_Logo.png" alt="WadaLink Logo" style="height: 36px; width: auto; display: block;">
      </a>
    </div>

    <div class="nav-eyebrow">NAVIGATION</div>

    <nav class="sidebar-nav">
      <a href="../index.php" class="nav-link">
        <div class="nav-link-content">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect>
          </svg>
          <span>Overview &amp; Stats</span>
        </div>
      </a>
      <a href="../ai.php" class="nav-link">
        <div class="nav-link-content">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="3"></circle><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4"></path>
          </svg>
          <span>AI Management</span>
        </div>
      </a>
      <a href="provider-approvals.php" class="nav-link">
        <div class="nav-link-content">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="m9 12 2 2 4-4"></path>
          </svg>
          <span>Provider Approvals</span>
        </div>
        <span class="nav-badge danger" id="nav-pending-badge"><?= $pendingCount ?></span>
      </a>
      <a href="service-listings.php" class="nav-link">
        <div class="nav-link-content">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
          </svg>
          <span>Service Listings</span>
        </div>
      </a>
      <a href="equipment-rentals.php" class="nav-link">
        <div class="nav-link-content">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
          </svg>
          <span>Equipment Rentals</span>
        </div>
      </a>
      <a href="reviews-reports.php" class="nav-link">
        <div class="nav-link-content">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
          <span>Reviews &amp; Reports</span>
        </div>
      </a>
      <a href="activity-logs.php" class="nav-link active">
        <div class="nav-link-content">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline>
          </svg>
          <span>Activity Logs</span>
        </div>
      </a>
      <a href="manage-admins.php" class="nav-link">
        <div class="nav-link-content">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
            <circle cx="8.5" cy="7" r="4"></circle>
            <line x1="20" y1="8" x2="20" y2="14"></line>
            <line x1="23" y1="11" x2="17" y2="11"></line>
          </svg>
          <span>Manage Admins</span>
        </div>
      </a>
    </nav>

    <div class="sidebar-footer">
      <div class="user-profile-widget">
        <div class="user-profile-left">
          <div class="user-avatar-circle"><?= htmlspecialchars(ADMIN_INITIALS) ?></div>
          <div class="user-info">
            <span class="user-name"><?= $adminDisplayName ?></span>
            <span class="user-role"><?= htmlspecialchars(ADMIN_ROLE) ?></span>
          </div>
        </div>
        <button class="logout-btn" title="Sign out" onclick="signOutAdmin()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line>
          </svg>
        </button>
      </div>
    </div>
  </aside>

  <!-- Main Content Area -->
  <div class="main-wrapper">
    <header class="topbar">
      <div class="search-container">
        <div class="search-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
        </div>
        <input type="text" class="search-input" id="topbar-audit-search" placeholder="Search providers, jobs, equipment..." autocomplete="off">
      </div>

      <div class="topbar-actions">
        <div class="status-pill">
          <span class="status-dot"></span>
          <span><?= $adminDisplayName ?></span>
        </div>
      </div>
    </header>

    <main class="page-content">
      <!-- Clean Page Header Row -->
      <div class="page-header-row">
        <div class="header-title-group">
          <h1>Activity Logs</h1>
          <p>History of admin approvals, moderation actions, and updates.</p>
        </div>

        <div class="audit-header-badges">
          <div class="audit-stat-badge">
            <div class="audit-stat-icon blue">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="m9 12 2 2 4-4"></path>
              </svg>
            </div>
            <div class="audit-stat-text">
              <span class="audit-stat-value"><?= $totalLogs ?></span>
              <span class="audit-stat-label">Total Events</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 4 Summary KPI Cards (Real Database Counts) -->
      <section class="audit-kpi-grid">
        <div class="audit-kpi-card">
          <div class="audit-kpi-info">
            <span class="audit-kpi-eyebrow">PROVIDER APPROVALS</span>
            <div class="audit-kpi-number-row">
              <span class="audit-kpi-number"><?= $approvalsLogs ?></span>
            </div>
          </div>
        </div>

        <div class="audit-kpi-card">
          <div class="audit-kpi-info">
            <span class="audit-kpi-eyebrow">LISTING MODERATION</span>
            <div class="audit-kpi-number-row">
              <span class="audit-kpi-number"><?= $moderationLogs ?></span>
            </div>
          </div>
        </div>

        <div class="audit-kpi-card">
          <div class="audit-kpi-info">
            <span class="audit-kpi-eyebrow">REVIEWS MODERATED</span>
            <div class="audit-kpi-number-row">
              <span class="audit-kpi-number"><?= $reviewsLogs ?></span>
            </div>
          </div>
        </div>

        <div class="audit-kpi-card">
          <div class="audit-kpi-info">
            <span class="audit-kpi-eyebrow">SUSPENSIONS</span>
            <div class="audit-kpi-number-row">
              <span class="audit-kpi-number"><?= $suspensionsLogs ?></span>
            </div>
          </div>
        </div>
      </section>

      <!-- Filter & Controls Card -->
      <section class="audit-filter-card">
        <div class="audit-controls-top">
          <div class="audit-search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input type="text" id="audit-search-input" placeholder="Search by Log ID, name, or keyword..." autocomplete="off">
          </div>

          <a href="../api/actions.php?action=export_audit_csv" class="btn-download-audit-csv" onclick="showToast('Downloading Audit CSV...', 'success');">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            <span>Export CSV</span>
          </a>
        </div>

        <div class="audit-action-types-row">
          <span class="audit-action-types-label">FILTER:</span>
          <div class="audit-type-pills" id="audit-type-pills">
            <button type="button" class="audit-type-pill active" data-category="all">
              <span>All</span>
              <span class="audit-pill-count"><?= $totalLogs ?></span>
            </button>
            <button type="button" class="audit-type-pill" data-category="approvals">
              <span>Approvals</span>
              <span class="audit-pill-count"><?= $approvalsLogs ?></span>
            </button>
            <button type="button" class="audit-type-pill" data-category="moderation">
              <span>Moderation</span>
              <span class="audit-pill-count"><?= $moderationLogs ?></span>
            </button>
            <button type="button" class="audit-type-pill" data-category="reviews">
              <span>Reviews</span>
              <span class="audit-pill-count"><?= $reviewsLogs ?></span>
            </button>
            <button type="button" class="audit-type-pill" data-category="suspensions">
              <span>Suspensions</span>
              <span class="audit-pill-count"><?= $suspensionsLogs ?></span>
            </button>
          </div>
        </div>
      </section>

      <!-- Audit Trail Data Table Card -->
      <section class="audit-table-card">
        <div class="audit-table-responsive">
          <table class="audit-table" id="audit-trail-table">
            <thead>
              <tr>
                <th>LOG ID</th>
                <th>DATE &amp; TIME</th>
                <th>ADMIN</th>
                <th>ACTION</th>
                <th>TARGET</th>
                <th>NOTES</th>
                <th class="text-right">STATUS</th>
              </tr>
            </thead>
            <tbody id="audit-table-body">
              <?php if (empty($auditLogs)): ?>
                <tr>
                  <td colspan="7" style="text-align:center; padding:24px; color:var(--secondary-text);">No activity logs recorded yet.</td>
                </tr>
              <?php endif; ?>
              <?php foreach ($auditLogs as $log): ?>
                <tr class="audit-log-row"
                    data-category="<?= htmlspecialchars($log['category']) ?>"
                    data-admin="<?= htmlspecialchars($log['admin_name']) ?>"
                    data-range="<?= htmlspecialchars($log['date_range']) ?>">
                  <td>
                    <span class="audit-log-id-text"><?= htmlspecialchars($log['log_id']) ?></span>
                  </td>
                  <td>
                    <div class="audit-cell-stack">
                      <span class="audit-cell-primary"><?= htmlspecialchars($log['timestamp_main']) ?></span>
                      <span class="audit-cell-secondary"><?= htmlspecialchars($log['timestamp_sub']) ?></span>
                    </div>
                  </td>
                  <td>
                    <div class="audit-admin-cell">
                      <span class="audit-admin-avatar <?= htmlspecialchars($log['admin_color']) ?>"><?= htmlspecialchars($log['admin_initials']) ?></span>
                      <span class="audit-admin-name"><?= htmlspecialchars($log['admin_name']) ?></span>
                    </div>
                  </td>
                  <td>
                    <span class="audit-action-badge <?= htmlspecialchars($log['action_variant']) ?>">
                      <?= renderAuditActionIcon($log['action_icon']) ?>
                      <span><?= htmlspecialchars($log['action_label']) ?></span>
                    </span>
                  </td>
                  <td>
                    <div class="audit-cell-stack">
                      <span class="audit-cell-primary"><?= htmlspecialchars($log['target_title']) ?></span>
                      <span class="audit-cell-secondary"><?= htmlspecialchars($log['target_sub']) ?></span>
                    </div>
                  </td>
                  <td>
                    <p class="audit-notes-text"><?= htmlspecialchars($log['notes'] ?: '—') ?></p>
                  </td>
                  <td class="text-right">
                    <span class="audit-status-pill <?= htmlspecialchars($log['status_variant']) ?>">
                      <?= htmlspecialchars($log['status']) ?>
                    </span>
                  </td>
                </tr>
              <?php endforeach; ?>
            </tbody>
          </table>
        </div>

        <div class="audit-empty-state" id="audit-empty-state" style="display: none;">
          <p>No log records match your filter.</p>
        </div>

        <div class="audit-table-footer">
          <div class="audit-showing-text" id="audit-showing-text">
            Showing <strong><?= $totalLogs ?></strong> log records
          </div>
        </div>
      </section>
    </main>
  </div>
</div>

<div class="toast-container" id="toast-container"></div>
<script src="../assets/js/admin.js"></script>
</body>
</html>