<?php
/**
 * WedaLink Control Center - Provider Approvals Management
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/config.php';
requireAdminAuth();

$currentPage = 'approvals';
$apiRes = wedalink_api('GET', '/admin/providers');
$rawProviders = ($apiRes['status'] === 200 && is_array($apiRes['data'])) ? $apiRes['data'] : [];

$providers = array_map(static function (array $p): array {
    $createdAt = !empty($p['createdAt']) ? strtotime((string)$p['createdAt']) : false;
    return [
        'id' => (int)($p['providerId'] ?? 0),
        'initials' => (string)($p['initials'] ?? 'WL'),
        'initials_color' => 'blue',
        'name' => (string)($p['name'] ?? 'Provider'),
        'nic' => (string)($p['nic'] ?? '—'),
        'trade' => (string)($p['trade'] ?? 'General'),
        'specialization' => (string)($p['specialization'] ?? ''),
        'location' => (string)($p['location'] ?? ($p['city'] ?? 'Sri Lanka')),
        'city' => (string)($p['city'] ?? ''),
        'province' => (string)($p['province'] ?? 'Western Province'),
        'phone' => (string)($p['phone'] ?? '—'),
        'experience' => ((int)($p['experienceYears'] ?? 0)) . ' Years',
        'registered_day' => $createdAt ? date('d M Y', $createdAt) : 'Recently',
        'registered_time' => $createdAt ? date('h:i A', $createdAt) : '—',
        'nic_status' => (string)($p['nicStatus'] ?? 'Pending Check'),
        'nic_verified' => !empty($p['nicVerified']),
        'police_clearance' => (string)($p['policeClearance'] ?? 'Pending'),
        'status' => (string)($p['status'] ?? 'pending'),
    ];
}, $rawProviders);

// Real database counts
$pendingCount = 0;
$approvedCount = 0;
$suspendedCount = 0;
foreach ($providers as $prov) {
    if ($prov['status'] === 'pending') {
        $pendingCount++;
    } elseif ($prov['status'] === 'approved') {
        $approvedCount++;
    } else {
        $suspendedCount++;
    }
}
$totalProviders = count($providers);

$adminUser = $_SESSION['admin_user'] ?? [];
$adminDisplayName = htmlspecialchars((string)($adminUser['name'] ?? ADMIN_NAME), ENT_QUOTES, 'UTF-8');
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta name="csrf-token" content="<?= htmlspecialchars(csrfToken(), ENT_QUOTES) ?>">
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Provider Approvals &bull; <?= htmlspecialchars(APP_NAME) ?></title>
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
      <a href="provider-approvals.php" class="nav-link active">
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
      <a href="activity-logs.php" class="nav-link">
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
        <input type="text" class="search-input" placeholder="Search providers, jobs, equipment...">
      </div>

      <div class="topbar-actions">
        <div class="status-pill">
          <span class="status-dot"></span>
          <span><?= $adminDisplayName ?></span>
        </div>
      </div>
    </header>

    <main class="page-content">
      <!-- Clean Header Row -->
      <div class="page-header-row">
        <div class="header-title-group">
          <h1>Provider Approvals</h1>
          <p>Review and verify service provider applications.</p>
        </div>

        <div class="header-right-actions">
          <a href="../api/actions.php?action=export_csv" class="btn-primary-action" style="text-decoration:none;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            <span>Export CSV</span>
          </a>
        </div>
      </div>

      <!-- Top 4 Status Metric Cards (Real Database Counts) -->
      <section class="metric-cards-grid">
        <div class="metric-card-split">
          <div class="metric-card-split-header">
            <span class="metric-eyebrow">PENDING</span>
            <div class="metric-split-icon red">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M5 22h14"></path><path d="M5 2h14"></path>
                <path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"></path>
                <path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"></path>
              </svg>
            </div>
          </div>
          <div class="metric-split-body">
            <div class="metric-split-value" id="stat-pending-approvals"><?= $pendingCount ?></div>
          </div>
        </div>

        <div class="metric-card-split">
          <div class="metric-card-split-header">
            <span class="metric-eyebrow">APPROVED</span>
            <div class="metric-split-icon teal">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                <path d="m9 12 2 2 4-4"></path>
              </svg>
            </div>
          </div>
          <div class="metric-split-body">
            <div class="metric-split-value"><?= $approvedCount ?></div>
          </div>
        </div>

        <div class="metric-card-split">
          <div class="metric-card-split-header">
            <span class="metric-eyebrow">SUSPENDED / REJECTED</span>
            <div class="metric-split-icon orange">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line>
              </svg>
            </div>
          </div>
          <div class="metric-split-body">
            <div class="metric-split-value"><?= $suspendedCount ?></div>
          </div>
        </div>

        <div class="metric-card-split">
          <div class="metric-card-split-header">
            <span class="metric-eyebrow">TOTAL PROVIDERS</span>
            <div class="metric-split-icon blue">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
              </svg>
            </div>
          </div>
          <div class="metric-split-body">
            <div class="metric-split-value"><?= $totalProviders ?></div>
          </div>
        </div>
      </section>

      <!-- Main White Card Container: Table & Filters -->
      <section class="table-card-container">
        <div class="table-toolbar-row">
          <div class="table-tabs-group">
            <button class="table-tab-btn active" data-tab="pending">
              <span>Pending</span>
              <span class="table-tab-badge" id="box-pending-badge"><?= $pendingCount ?></span>
            </button>
            <button class="table-tab-btn" data-tab="approved">
              <span>Approved (<?= $approvedCount ?>)</span>
            </button>
          </div>

          <div class="table-controls-right">
            <div class="table-search-box">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <input 
                type="text" 
                id="table-search-input" 
                placeholder="Search name, phone, NIC, or city..."
              >
            </div>

            <select class="table-select" id="category-filter-select">
              <option value="all">All Categories</option>
              <option value="Electrician">Electrician</option>
              <option value="Plumber">Plumber</option>
              <option value="AC Technician">AC Technician</option>
              <option value="Carpenter & Woodworker">Carpenter &amp; Woodworker</option>
            </select>

            <select class="table-select" id="city-filter-select">
              <option value="all">All Cities</option>
              <option value="Colombo">Colombo</option>
              <option value="Kandy">Kandy</option>
              <option value="Kurunegala">Kurunegala</option>
              <option value="Gampaha">Gampaha</option>
              <option value="Negombo">Negombo</option>
              <option value="Moratuwa">Moratuwa</option>
            </select>

            <button class="btn-filter-icon" title="Reset Filters" onclick="document.getElementById('table-search-input').value=''; document.getElementById('category-filter-select').value='all'; document.getElementById('city-filter-select').value='all'; setupApprovalsTableFilters();">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
              </svg>
            </button>
          </div>
        </div>

        <!-- Data Table -->
        <div class="table-responsive">
          <table class="approvals-data-table">
            <thead>
              <tr>
                <th>PROVIDER</th>
                <th>TRADE</th>
                <th>PHONE</th>
                <th>LOCATION</th>
                <th>EXPERIENCE</th>
                <th>APPLIED</th>
                <th>STATUS</th>
                <th style="text-align: right;">ACTIONS</th>
              </tr>
            </thead>
            <tbody id="approvals-table-body">
              <?php foreach ($providers as $p): ?>
                <tr 
                  id="provider-row-<?= $p['id'] ?>"
                  data-status="<?= htmlspecialchars($p['status']) ?>"
                  data-category="<?= htmlspecialchars($p['trade']) ?>"
                  data-city="<?= htmlspecialchars($p['city'] ?? '') ?>"
                >
                  <td>
                    <div class="table-provider-col">
                      <div class="avatar-initials-badge <?= htmlspecialchars($p['initials_color'] ?? 'blue') ?>">
                        <?= htmlspecialchars($p['initials'] ?? 'WL') ?>
                      </div>
                      <div class="table-provider-info">
                        <span class="table-provider-name"><?= htmlspecialchars($p['name']) ?></span>
                        <span class="table-provider-nic">NIC: <?= htmlspecialchars($p['nic'] ?? '—') ?></span>
                      </div>
                    </div>
                  </td>

                  <td>
                    <div class="table-trade-col">
                      <span class="table-trade-title"><?= htmlspecialchars($p['trade']) ?></span>
                      <?php if (!empty($p['specialization'])): ?>
                        <span class="table-trade-sub"><?= htmlspecialchars($p['specialization']) ?></span>
                      <?php endif; ?>
                    </div>
                  </td>

                  <td>
                    <span class="table-contact-val"><?= htmlspecialchars($p['phone']) ?></span>
                  </td>

                  <td>
                    <div class="table-city-col">
                      <span class="table-city-title"><?= htmlspecialchars($p['city'] ?: $p['location']) ?></span>
                      <span class="table-province-sub"><?= htmlspecialchars($p['province']) ?></span>
                    </div>
                  </td>

                  <td>
                    <span class="table-exp-text"><?= htmlspecialchars($p['experience']) ?></span>
                  </td>

                  <td>
                    <div class="table-reg-col">
                      <span class="table-reg-day"><?= htmlspecialchars($p['registered_day']) ?></span>
                      <span class="table-reg-time"><?= htmlspecialchars($p['registered_time']) ?></span>
                    </div>
                  </td>

                  <td>
                    <?php if ($p['status'] === 'pending'): ?>
                      <span class="table-status-pill pending">
                        <span class="status-indicator-dot"></span>
                        Pending
                      </span>
                    <?php elseif ($p['status'] === 'approved'): ?>
                      <span class="table-status-pill approved">
                        <span class="status-indicator-dot"></span>
                        Approved
                      </span>
                    <?php else: ?>
                      <span class="table-status-pill pending" style="color:#DC2626;">
                        <span class="status-indicator-dot" style="background:#DC2626;"></span>
                        Suspended
                      </span>
                    <?php endif; ?>
                  </td>

                  <td>
                    <div class="table-actions-group">
                      <?php if ($p['status'] === 'pending'): ?>
                        <button 
                          type="button" 
                          class="btn-tbl-approve" 
                          onclick="approveProvider(<?= $p['id'] ?>, <?= htmlspecialchars(json_encode($p['name']), ENT_QUOTES, "UTF-8") ?>)"
                        >
                          <span>&check;</span> Approve
                        </button>
                        <button 
                          type="button" 
                          class="btn-tbl-reject" 
                          onclick="rejectProvider(<?= $p['id'] ?>, <?= htmlspecialchars(json_encode($p['name']), ENT_QUOTES, "UTF-8") ?>)"
                        >
                          <span>&times;</span> Reject
                        </button>
                        <button 
                          type="button" 
                          class="btn-tbl-view" 
                          title="View Details" 
                          onclick="viewProviderModal(<?= htmlspecialchars(json_encode($p['name']), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($p['nic']), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($p['trade']), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($p['experience']), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($p['phone']), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($p['city'] ?: $p['location']), ENT_QUOTES, "UTF-8") ?>, 'Pending')"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 16px; height: 16px;">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                          </svg>
                        </button>
                      <?php else: ?>
                        <button 
                          type="button" 
                          class="btn-tbl-profile" 
                          onclick="viewProviderModal(<?= htmlspecialchars(json_encode($p['name']), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($p['nic']), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($p['trade']), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($p['experience']), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($p['phone']), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($p['city'] ?: $p['location']), ENT_QUOTES, "UTF-8") ?>, 'Approved')"
                        >
                          <span>View</span>
                        </button>
                        <button 
                          type="button" 
                          class="btn-tbl-suspend" 
                          onclick="suspendProvider(<?= $p['id'] ?>, <?= htmlspecialchars(json_encode($p['name']), ENT_QUOTES, "UTF-8") ?>)"
                        >
                          <span>Suspend</span>
                        </button>
                      <?php endif; ?>
                    </div>
                  </td>
                </tr>
              <?php endforeach; ?>
            </tbody>
          </table>
        </div>

        <!-- Clean Table Footer -->
        <div class="table-footer-bar">
          <div class="table-summary-info">
            <span id="table-showing-summary">Showing <?= $totalProviders ?> total providers</span>
          </div>
        </div>
      </section>
    </main>
  </div>
</div>

<!-- Provider Details Modal -->
<div class="modal-overlay" id="provider-detail-modal">
  <div class="modal-card">
    <div class="modal-header">
      <h3 class="modal-title">Provider Details</h3>
      <button class="modal-close-btn" onclick="document.getElementById('provider-detail-modal').classList.remove('active');">&times;</button>
    </div>
    <div class="modal-body">
      <div style="display: flex; align-items: center; gap: 14px; margin-bottom: 18px;">
        <div class="avatar-initials-badge blue" style="width: 48px; height: 48px; font-size: 16px;">
          <span>PRO</span>
        </div>
        <div>
          <h4 id="modal-provider-name" style="font-size: 16px; font-weight: 700;">Provider Name</h4>
          <span id="modal-provider-nic" style="font-size: 12px; color: var(--muted-text);">NIC: —</span>
        </div>
      </div>

      <div style="background:#F8FAFC; border:1px solid var(--border-color); border-radius:8px; padding:14px; margin-bottom:16px;">
        <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:12px; font-size:13px;">
          <div><strong>Trade:</strong> <span id="modal-provider-trade">Trade</span></div>
          <div><strong>Experience:</strong> <span id="modal-provider-exp">Experience</span></div>
          <div><strong>Phone:</strong> <span id="modal-provider-phone">—</span></div>
          <div><strong>Location:</strong> <span id="modal-provider-city">City</span></div>
          <div><strong>Status:</strong> <span id="modal-provider-status">Pending</span></div>
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px;">
        <button class="filter-pill-btn" onclick="document.getElementById('provider-detail-modal').classList.remove('active');" style="padding: 8px 16px; border: 1px solid var(--border-color);">Close</button>
      </div>
    </div>
  </div>
</div>

<div class="toast-container" id="toast-container"></div>
<script src="../assets/js/admin.js"></script>
</body>
</html>