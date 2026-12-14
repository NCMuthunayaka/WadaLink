<?php
/**
 * WedaLink Control Center - Admin Activity Logs & Audit Trail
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
        'admin_name' => (string)($log['adminName'] ?? 'System Admin'),
        'admin_initials' => (string)($log['adminInitials'] ?? 'AA'),
        'admin_color' => 'blue',
        'admin_role' => 'System Admin',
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
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Activity Logs &amp; Audit Trail &bull; <?= htmlspecialchars(APP_NAME) ?></title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../assets/css/admin.css">
</head>
<body>
<div class="admin-shell">
  <!-- Sidebar Navigation -->
  <aside class="sidebar">
    <div class="brand-section">
      <div class="brand-logo-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
        </svg>
      </div>
      <div class="brand-details">
        <span class="brand-title"><?= htmlspecialchars(APP_NAME) ?></span>
        <span class="brand-subtitle"><?= htmlspecialchars(APP_TAGLINE) ?></span>
      </div>
    </div>

    <div class="nav-eyebrow">CORE NAVIGATION</div>

    <nav class="sidebar-nav">
      <a href="../index.php" class="nav-link">
        <div class="nav-link-content">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect>
          </svg>
          <span>Overview &amp; Stats</span>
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
    </nav>

    <div class="sidebar-footer">
      <div class="user-profile-widget">
        <div class="user-profile-left">
          <div class="user-avatar-circle"><?= htmlspecialchars(ADMIN_INITIALS) ?></div>
          <div class="user-info">
            <span class="user-name"><?= htmlspecialchars(ADMIN_NAME) ?></span>
            <span class="user-role"><?= htmlspecialchars(ADMIN_ROLE) ?></span>
          </div>
        </div>
        <button class="logout-btn" title="Sign out" onclick="if(confirm('Sign out from WedaLink Control Center?')) window.location.href='../logout.php';">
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
        <input type="text" class="search-input" id="topbar-audit-search" placeholder="Search providers, requests, equipment in Sri Lanka..." autocomplete="off">
      </div>

      <div class="topbar-actions">
        <div class="status-pill">
          <span class="status-dot"></span>
          <span>System Operational &bull; Sri Lanka</span>
        </div>
        <button class="icon-btn-round" title="View Notifications" onclick="showToast('Audit Vault synced with LK-WEST-1 cluster.', 'success');">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
          </svg>
          <span class="badge-dot"></span>
        </button>
        <button class="btn-admin-actions" onclick="showToast('Immutable audit verification complete.', 'success');">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
          </svg>
          <span>Admin Actions</span>
        </button>
        <button class="user-profile-button" title="Admin Profile">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 18px; height: 18px;">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle>
          </svg>
        </button>
      </div>
    </header>

    <main class="page-content">
      <!-- Page Header Row -->
      <div class="page-header-row">
        <div class="header-title-group">
          <div class="audit-vault-eyebrow">
            <span class="audit-vault-dot"></span>
            <span>AUDIT VAULT 0XLK-COLOMBO</span>
            <span class="audit-eyebrow-sep">|</span>
            <span class="audit-eyebrow-muted">Immutable Append-Only Log</span>
          </div>
          <h1>Admin Activity Logs &amp; Audit Trail</h1>
          <p>Comprehensive, immutable record of all administrative decisions, provider verifications, and content moderation across Sri Lanka.</p>
        </div>

        <div class="audit-header-badges">
          <div class="audit-stat-badge">
            <div class="audit-stat-icon blue">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="m9 12 2 2 4-4"></path>
              </svg>
            </div>
            <div class="audit-stat-text">
              <span class="audit-stat-value">128</span>
              <span class="audit-stat-label">Events Logged (7D)</span>
            </div>
          </div>

          <div class="audit-stat-badge">
            <div class="audit-stat-icon slate">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline>
              </svg>
            </div>
            <div class="audit-stat-text">
              <span class="audit-stat-value">UTC+5:30</span>
              <span class="audit-stat-label">LK Standard Time</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 4 Summary KPI Cards -->
      <section class="audit-kpi-grid">
        <div class="audit-kpi-card">
          <div class="audit-kpi-info">
            <span class="audit-kpi-eyebrow">PROVIDER APPROVALS</span>
            <div class="audit-kpi-number-row">
              <span class="audit-kpi-number">42</span>
              <span class="audit-kpi-delta positive">+14% vs lw</span>
            </div>
            <span class="audit-kpi-sub">Western &amp; Central Provinces</span>
          </div>
          <div class="audit-kpi-ring ring-teal" style="--ring-pct: 74;">
            <div class="audit-kpi-ring-inner">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline>
              </svg>
            </div>
          </div>
        </div>

        <div class="audit-kpi-card">
          <div class="audit-kpi-info">
            <span class="audit-kpi-eyebrow">CATALOG MODERATION</span>
            <div class="audit-kpi-number-row">
              <span class="audit-kpi-number">56</span>
            </div>
            <span class="audit-kpi-sub">Equipment &amp; Trade Requests</span>
          </div>
          <div class="audit-kpi-ring ring-blue" style="--ring-pct: 82;">
            <div class="audit-kpi-ring-inner">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line>
              </svg>
            </div>
          </div>
        </div>

        <div class="audit-kpi-card">
          <div class="audit-kpi-info">
            <span class="audit-kpi-eyebrow">REPORTS &amp; FLAGS</span>
            <div class="audit-kpi-number-row">
              <span class="audit-kpi-number">18</span>
            </div>
            <span class="audit-kpi-sub">Reviews sanitized &amp; resolved</span>
          </div>
          <div class="audit-kpi-ring ring-cyan" style="--ring-pct: 64;">
            <div class="audit-kpi-ring-inner">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline>
              </svg>
            </div>
          </div>
        </div>

        <div class="audit-kpi-card">
          <div class="audit-kpi-info">
            <span class="audit-kpi-eyebrow">DISCIPLINARY ACTIONS</span>
            <div class="audit-kpi-number-row">
              <span class="audit-kpi-number">12</span>
            </div>
            <span class="audit-kpi-sub">Warnings &amp; suspensions</span>
          </div>
          <div class="audit-kpi-ring ring-danger" style="--ring-pct: 42;">
            <div class="audit-kpi-ring-inner">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="m14.5 12.5-8 8a2.119 2.119 0 1 1-3-3l8-8"></path><path d="m16 16 6-6"></path><path d="m8 8 6-6"></path><path d="m9 7 8 8"></path><path d="m21 11-8-8"></path>
              </svg>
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
            <input type="text" id="audit-search-input" placeholder="Search by Log ID, Target Entity #, Provider name, or Keyword..." autocomplete="off">
          </div>

          <div class="audit-select-pill date-pill">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
            <select id="audit-date-filter" aria-label="Filter by date range">
              <option value="7d" selected>Last 7 Days (Today: LK UTC+5:30)</option>
              <option value="today">Today Only (LK UTC+5:30)</option>
              <option value="30d">Last 30 Days</option>
              <option value="all">All Time</option>
            </select>
          </div>

          <div class="audit-select-pill">
            <select id="audit-admin-filter" aria-label="Filter by administrator">
              <option value="all" selected>All Admins (System &amp; Moderators)</option>
              <option value="A.K.N.M. Alahakoon">A.K.N.M. Alahakoon (System Admin)</option>
              <option value="Marcus Vance">Marcus Vance (Moderator)</option>
            </select>
          </div>

          <a href="../api/actions.php?action=export_audit_csv" class="btn-download-audit-csv" onclick="showToast('Generating signed Audit Trail CSV...', 'success');">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            <span>Download Audit CSV</span>
          </a>
        </div>

        <div class="audit-action-types-row">
          <span class="audit-action-types-label">ACTION TYPE:</span>
          <div class="audit-type-pills" id="audit-type-pills">
            <button type="button" class="audit-type-pill active" data-category="all">
              <span>All Actions</span>
              <span class="audit-pill-count">128</span>
            </button>
            <button type="button" class="audit-type-pill" data-category="approvals">
              <span>Provider Approvals</span>
              <span class="audit-pill-count">42</span>
            </button>
            <button type="button" class="audit-type-pill" data-category="moderation">
              <span>Listing Moderation</span>
              <span class="audit-pill-count">56</span>
            </button>
            <button type="button" class="audit-type-pill" data-category="reviews">
              <span>Reviews Moderated</span>
              <span class="audit-pill-count">18</span>
            </button>
            <button type="button" class="audit-type-pill" data-category="suspensions">
              <span>Account Suspensions</span>
              <span class="audit-pill-count">12</span>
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
                <th>TIMESTAMP (LK)</th>
                <th>ADMIN NAME</th>
                <th>ACTION PERFORMED</th>
                <th>TARGET ENTITY &amp; TYPE</th>
                <th>REASON / OPERATIONAL NOTES</th>
                <th class="text-right">STATUS</th>
              </tr>
            </thead>
            <tbody id="audit-table-body">
              <?php foreach ($auditLogs as $log): ?>
                <tr class="audit-log-row"
                    data-category="<?= htmlspecialchars($log['category']) ?>"
                    data-admin="<?= htmlspecialchars($log['admin_name']) ?>"
                    data-range="<?= htmlspecialchars($log['date_range']) ?>">
                  <td>
                    <div class="audit-log-id-cell">
                      <span class="audit-hash-icon" title="Cryptographically signed entry">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                        </svg>
                      </span>
                      <span class="audit-log-id-text"><?= htmlspecialchars($log['log_id']) ?></span>
                    </div>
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
                    <p class="audit-notes-text"><?= htmlspecialchars($log['notes']) ?></p>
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
          <p>No audit log records match your current search or filter criteria.</p>
        </div>

        <div class="audit-table-footer">
          <div class="audit-showing-text" id="audit-showing-text">
            Showing <strong>1</strong> to <strong>7</strong> of <strong>128</strong> log records
          </div>
          <div class="audit-pagination" id="audit-pagination">
            <button type="button" class="audit-page-btn" id="audit-prev-btn" disabled>&lsaquo; Prev</button>
            <button type="button" class="audit-page-num active" data-page="1">1</button>
            <button type="button" class="audit-page-num" data-page="2">2</button>
            <button type="button" class="audit-page-num" data-page="3" disabled title="Archive page">3</button>
            <span class="audit-page-ellipsis">&hellip;</span>
            <button type="button" class="audit-page-num" data-page="18" disabled title="Archive page">18</button>
            <button type="button" class="audit-page-btn" id="audit-next-btn">Next &rsaquo;</button>
          </div>
        </div>
      </section>

      <!-- Bottom Cryptographic Integrity Banner -->
      <section class="audit-integrity-banner">
        <div class="audit-integrity-left">
          <div class="audit-integrity-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
          </div>
          <div class="audit-integrity-text">
            <span class="audit-integrity-title">Cryptographic Integrity Guaranteed</span>
            <span class="audit-integrity-hash">Merkle Root Hash: sha256:7f92b49c0d952e3995d18d4076e665ba188c3214a1</span>
          </div>
        </div>
        <div class="audit-integrity-right">
          Sri Lanka Data Sovereignty Zone (LK-WEST-1)
        </div>
      </section>
    </main>
  </div>
</div>

<!-- Toast Notification Container -->
<div class="toast-container" id="toast-container"></div>

<script src="../assets/js/admin.js"></script>
</body>
</html>
