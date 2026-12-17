<?php
/**
 * WedaLink Control Center - Service Listings Moderation
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/config.php';
requireAdminAuth();

$currentPage = 'listings';
$pendingCount = getPendingProvidersCount();
$apiRes = wedalink_api('GET', '/admin/service-requests');
$rawRequests = ($apiRes['status'] === 200 && is_array($apiRes['data'])) ? $apiRes['data'] : [];

$serviceRequests = array_map(static function (array $r): array {
    $isFlagged = !empty($r['isFlagged']);
    $conf = $r['confidence'] !== null ? round(((float)$r['confidence']) * 100) . '% Match' : 'Manual';
    $badges = [];
    if ($isFlagged && !empty($r['flagReason'])) {
        $badges[] = ['text' => (string)$r['flagReason'], 'type' => 'danger'];
    } else {
        $badges[] = ['text' => 'Urgency: ' . ucfirst((string)($r['urgency'] ?? 'medium')), 'type' => 'neutral'];
    }
    $createdAt = !empty($r['createdAt']) ? strtotime((string)$r['createdAt']) : false;
    return [
        'id' => (string)($r['code'] ?? ('SR-' . ($r['requestId'] ?? '0'))),
        'time_ago' => $createdAt ? date('d M, h:i A', $createdAt) : 'Recently',
        'customer_name' => (string)($r['customerName'] ?? 'Customer'),
        'customer_sub' => (string)($r['city'] ?: ($r['address'] ?? 'Sri Lanka')),
        'customer_initials' => (string)($r['customerInitials'] ?? 'CU'),
        'customer_color' => $isFlagged ? 'red' : 'blue',
        'title' => (string)($r['title'] ?? ''),
        'badges' => $badges,
        'category' => (string)($r['category'] ?? 'Uncategorized'),
        'confidence' => $conf,
        'city' => (string)($r['city'] ?? ''),
        'district' => (string)($r['district'] ?? ''),
        'urgency' => ucfirst((string)($r['urgency'] ?? 'medium')),
        'status' => ucwords(str_replace('_', ' ', (string)($r['status'] ?? 'open'))),
        'is_flagged' => $isFlagged,
    ];
}, $rawRequests);

// Real database counts
$totalRequests = count($serviceRequests);
$openCount = 0;
$flaggedCount = 0;
foreach ($serviceRequests as $sr) {
    if ($sr['is_flagged']) {
        $flaggedCount++;
    }
    if ($sr['status'] === 'Open') {
        $openCount++;
    }
}

$adminUser = $_SESSION['admin_user'] ?? [];
$adminDisplayName = htmlspecialchars((string)($adminUser['name'] ?? ADMIN_NAME), ENT_QUOTES, 'UTF-8');
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta name="csrf-token" content="<?= htmlspecialchars(csrfToken(), ENT_QUOTES) ?>">
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Service Listings &bull; <?= htmlspecialchars(APP_NAME) ?></title>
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
      <div class="brand-details">
        <img src="../assets/img/brand-logo.png" alt="<?= htmlspecialchars(APP_NAME) ?>" class="brand-logo">
        <span class="brand-subtitle"><?= htmlspecialchars(APP_TAGLINE) ?></span>
      </div>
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
      <a href="service-listings.php" class="nav-link active">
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
          <h1>Service Listings</h1>
          <p>Review customer job requests and manage active listings.</p>
        </div>

        <div class="header-stats-cluster">
          <div class="header-stat-item">
            <span class="header-stat-label">TOTAL JOBS</span>
            <span class="header-stat-value"><?= $totalRequests ?></span>
          </div>
          <div class="header-stat-item">
            <span class="header-stat-label danger">FLAGGED</span>
            <span class="header-stat-value danger"><?= $flaggedCount ?></span>
          </div>
        </div>
      </div>

      <!-- Clean Full-Width Filter Card -->
      <section class="filter-card-shell" style="margin-bottom: 20px;">
        <div class="service-tabs-row" style="margin-bottom: 14px;">
          <button class="service-tab-pill active" data-tab="all">
            <span>All Requests</span>
            <span class="service-tab-badge"><?= $totalRequests ?></span>
          </button>
          <button class="service-tab-pill" data-tab="flagged">
            <span>Flagged</span>
            <span class="service-tab-badge danger"><?= $flaggedCount ?></span>
          </button>
        </div>

        <div class="filter-inputs-row">
          <div class="table-search-box" style="width: 100%;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input 
              type="text" 
              id="service-search-input" 
              placeholder="Search job title, customer name, or city..."
            >
          </div>

          <select class="table-select" id="service-cat-select">
            <option value="all">All Categories</option>
            <option value="Plumbing">Plumbing</option>
            <option value="AC Repair">AC Repair</option>
            <option value="Electrical">Electrical</option>
            <option value="Painting">Painting</option>
            <option value="Locksmith">Locksmith</option>
            <option value="Carpentry">Carpentry</option>
            <option value="Masonry">Masonry</option>
          </select>

          <select class="table-select" id="service-status-select">
            <option value="all">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Flagged">Flagged</option>
          </select>
        </div>
      </section>

      <!-- Main Moderation Queue White Container -->
      <section class="table-card-container">
        <div class="table-toolbar-row">
          <div style="display: flex; align-items: center; gap: 10px;">
            <h2 class="box-title" style="font-size: 15.5px;">Job Requests</h2>
            <span class="service-tab-badge" style="background:#EBF3FF; color:var(--primary-blue); font-weight:700;"><?= $totalRequests ?> Total</span>
          </div>

          <div>
            <button class="btn-primary-action" onclick="exportServiceListingsCSV()" style="padding: 7px 14px; font-size: 12px;">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px;">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="7 10 12 15 17 10"></polyline>
                <line x1="12" y1="15" x2="12" y2="3"></line>
              </svg>
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <!-- Moderation Data Table -->
        <div class="table-responsive">
          <table class="approvals-data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>CUSTOMER</th>
                <th>JOB REQUEST</th>
                <th>CATEGORY</th>
                <th>LOCATION</th>
                <th>URGENCY</th>
                <th>STATUS</th>
                <th style="text-align: right;">ACTIONS</th>
              </tr>
            </thead>
            <tbody id="service-requests-table-body">
              <?php if (empty($serviceRequests)): ?>
                <tr>
                  <td colspan="8" style="text-align:center; padding:24px; color:var(--secondary-text);">No service requests found.</td>
                </tr>
              <?php endif; ?>
              <?php foreach ($serviceRequests as $req): ?>
                <tr 
                  id="service-row-<?= htmlspecialchars($req['id']) ?>"
                  class="<?= $req['is_flagged'] ? 'tr-flagged' : '' ?>"
                  data-cat="<?= htmlspecialchars($req['category']) ?>"
                  data-status="<?= htmlspecialchars($req['status']) ?>"
                  data-flagged="<?= $req['is_flagged'] ? '1' : '0' ?>"
                >
                  <td>
                    <div class="req-id-col">
                      <?php if ($req['is_flagged']): ?>
                        <svg class="req-flag-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path>
                          <line x1="4" y1="22" x2="4" y2="15"></line>
                        </svg>
                      <?php else: ?>
                        <span class="req-radio-circle"></span>
                      <?php endif; ?>
                      <div class="req-id-text-group">
                        <span class="req-id-code" style="<?= $req['is_flagged'] ? 'color:#DC2626;' : '' ?>">#<?= htmlspecialchars($req['id']) ?></span>
                        <span class="req-time-ago"><?= htmlspecialchars($req['time_ago']) ?></span>
                      </div>
                    </div>
                  </td>

                  <td>
                    <div class="table-provider-col">
                      <div class="avatar-initials-badge <?= htmlspecialchars($req['customer_color']) ?>" style="<?= $req['is_flagged'] ? 'background:#FEE2E2; color:#DC2626; font-weight:800;' : '' ?>">
                        <?= htmlspecialchars($req['customer_initials']) ?>
                      </div>
                      <div class="table-provider-info">
                        <span class="table-provider-name" style="<?= $req['is_flagged'] ? 'color:#DC2626;' : '' ?>"><?= htmlspecialchars($req['customer_name']) ?></span>
                        <span class="table-provider-nic"><?= htmlspecialchars($req['customer_sub']) ?></span>
                      </div>
                    </div>
                  </td>

                  <td>
                    <div class="job-title-line"><?= htmlspecialchars($req['title']) ?></div>
                    <div class="job-badges-wrap">
                      <?php foreach ($req['badges'] as $b): ?>
                        <span class="sub-tag-pill <?= htmlspecialchars($b['type']) ?>">
                          <?= htmlspecialchars($b['text']) ?>
                        </span>
                      <?php endforeach; ?>
                    </div>
                  </td>

                  <td>
                    <div class="ai-classification-cell">
                      <?php
                        $catLower = strtolower($req['category']);
                        $catClass = 'plumbing';
                        if (str_contains($catLower, 'ac')) $catClass = 'ac';
                        elseif (str_contains($catLower, 'elec')) $catClass = 'electrical';
                        elseif (str_contains($catLower, 'carp')) $catClass = 'carpentry';
                        elseif (str_contains($catLower, 'mas')) $catClass = 'masonry';
                      ?>
                      <span class="ai-category-badge <?= $catClass ?>">
                        <?= htmlspecialchars($req['category']) ?>
                      </span>
                      <span class="ai-confidence-sub <?= $req['is_flagged'] ? 'low' : '' ?>">
                        <?= htmlspecialchars($req['confidence']) ?>
                      </span>
                    </div>
                  </td>

                  <td>
                    <div class="table-city-col">
                      <span class="table-city-title"><?= htmlspecialchars($req['city'] ?: '—') ?></span>
                      <span class="table-province-sub"><?= htmlspecialchars($req['district']) ?></span>
                    </div>
                  </td>

                  <td>
                    <?php if ($req['urgency'] === 'High'): ?>
                      <span class="urgency-indicator high">
                        <span class="urgency-dot"></span>
                        High
                      </span>
                    <?php elseif ($req['urgency'] === 'Normal'): ?>
                      <span class="urgency-indicator normal">Normal</span>
                    <?php else: ?>
                      <span class="urgency-indicator low">Low</span>
                    <?php endif; ?>
                  </td>

                  <td>
                    <?php if ($req['status'] === 'Open'): ?>
                      <span style="font-weight: 600; color: var(--primary-text);">Open</span>
                    <?php elseif ($req['status'] === 'In Progress'): ?>
                      <span style="font-weight: 600; color: #0284C7;">In Progress</span>
                    <?php elseif ($req['status'] === 'Completed'): ?>
                      <span style="font-weight: 600; color: #16A34A;">Completed</span>
                    <?php else: ?>
                      <span class="service-tab-badge danger" style="padding: 3px 8px; font-size: 11px;">Flagged</span>
                    <?php endif; ?>
                  </td>

                  <td>
                    <div class="table-actions-group">
                      <?php if ($req['is_flagged']): ?>
                        <button 
                          type="button" 
                          class="btn-action-inspect" 
                          onclick="inspectRequestModal('<?= htmlspecialchars($req['id']) ?>', <?= htmlspecialchars(json_encode($req['title']), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($req['customer_name']), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($req['category']), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($req['confidence']), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($req['urgency']), ENT_QUOTES, "UTF-8") ?>)"
                        >
                          <span>Inspect</span>
                        </button>
                        <button 
                          type="button" 
                          class="btn-action-remove-solid" 
                          onclick="deleteRequestRow('<?= htmlspecialchars($req['id']) ?>')"
                        >
                          <span>Remove &times;</span>
                        </button>
                      <?php else: ?>
                        <?php if ($req['status'] === 'Completed'): ?>
                          <button type="button" class="btn-tbl-approve" style="background:#F1F5F9; color:#475569; border-color:#E2E8F0;" disabled>
                            <span>&check;</span> Approved
                          </button>
                        <?php else: ?>
                          <button 
                            type="button" 
                            class="btn-tbl-approve" 
                            onclick="showToast('Listing #<?= htmlspecialchars($req['id']) ?> approved.', 'success'); this.disabled=true; this.style.opacity='0.6';"
                          >
                            <span>&check;</span> Approve
                          </button>
                        <?php endif; ?>

                        <button 
                          type="button" 
                          class="btn-action-reassign" 
                          onclick="reassignRequest('<?= htmlspecialchars($req['id']) ?>', <?= htmlspecialchars(json_encode($req['category']), ENT_QUOTES, "UTF-8") ?>)"
                        >
                          <span>&#8644;</span> Reassign
                        </button>

                        <button 
                          type="button" 
                          class="btn-action-delete" 
                          title="Delete Request" 
                          onclick="deleteRequestRow('<?= htmlspecialchars($req['id']) ?>')"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 15px; height: 15px;">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                          </svg>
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
            <span id="service-summary-text">Showing <?= $totalRequests ?> service requests</span>
          </div>
        </div>
      </section>
    </main>
  </div>
</div>

<!-- Request Details Modal -->
<div class="modal-overlay" id="request-detail-modal">
  <div class="modal-card">
    <div class="modal-header">
      <h3 class="modal-title">Flagged Request Details</h3>
      <button class="modal-close-btn" onclick="document.getElementById('request-detail-modal').classList.remove('active');">&times;</button>
    </div>
    <div class="modal-body">
      <div style="background:#FFF5F5; border:1px solid #FECACA; border-radius:8px; padding:12px 16px; margin-bottom:16px;">
        <h4 style="color:#DC2626; font-size:14px; font-weight:700; margin-bottom:4px;">Flagged for Review</h4>
        <p style="font-size:12.5px; color:#991B1B;">This job request was flagged during moderation.</p>
      </div>

      <div style="background:#F8FAFC; border:1px solid var(--border-color); border-radius:8px; padding:14px; margin-bottom:16px;">
        <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:10px; font-size:13px;">
          <div><strong>Request ID:</strong> #<span id="modal-req-id">—</span></div>
          <div><strong>Customer:</strong> <span id="modal-req-customer">—</span></div>
          <div><strong>Category:</strong> <span id="modal-req-category">—</span></div>
          <div><strong>Match:</strong> <span id="modal-req-confidence">—</span></div>
          <div><strong>Urgency:</strong> <span id="modal-req-urgency">—</span></div>
        </div>
        <div style="margin-top:12px; font-size:12.5px;">
          <strong>Description:</strong>
          <p id="modal-req-title" style="color:var(--secondary-text); margin-top:4px;">—</p>
        </div>
      </div>

      <div style="display:flex; justify-content:flex-end; gap:10px;">
        <button class="filter-pill-btn" onclick="document.getElementById('request-detail-modal').classList.remove('active');" style="padding:8px 16px; border:1px solid var(--border-color);">Close</button>
        <button class="btn-action-remove-solid" onclick="deleteRequestRow(document.getElementById('modal-req-id').textContent); document.getElementById('request-detail-modal').classList.remove('active');">Remove Listing</button>
      </div>
    </div>
  </div>
</div>

<div class="toast-container" id="toast-container"></div>
<script src="../assets/js/admin.js"></script>
</body>
</html>