<?php
/**
 * WedaLink Control Center - Equipment Rentals
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/config.php';
requireAdminAuth();

$currentPage = 'equipment';
$pendingCount = getPendingProvidersCount();
$apiRes = wedalink_api('GET', '/admin/equipment');
$rawEquipment = ($apiRes['status'] === 200 && is_array($apiRes['data'])) ? $apiRes['data'] : [];

$totalDailyRate = 0.0;
$pendingEquipmentCount = 0;
$initialApprovalFilter = (string)($_GET['status'] ?? 'all');
if (!in_array($initialApprovalFilter, ['all', 'pending', 'approved', 'rejected', 'flagged'], true)) {
    $initialApprovalFilter = 'all';
}

$equipmentFleet = array_map(static function (array $eq) use (&$totalDailyRate, &$pendingEquipmentCount): array {
    $status = (string)($eq['status'] ?? 'available');
    $approvalStatus = (string)($eq['approvalStatus'] ?? 'approved');
    if ($approvalStatus === 'pending') {
        $pendingEquipmentCount++;
    }
    $uiStatus = $status === 'return_pending' ? 'inspection' : $status;
    $rate = (float)($eq['dailyRate'] ?? 0);
    $totalDailyRate += $rate;

    return [
        'id' => (string)($eq['code'] ?? ('EQ-' . ($eq['equipmentId'] ?? '0'))),
        'title' => (string)($eq['title'] ?? 'Equipment'),
        'model' => (string)($eq['model'] ?? ''),
        'category' => (string)($eq['category'] ?? 'General'),
        'price' => 'LKR ' . number_format($rate, 0),
        'image' => resolveAdminMediaUrl(
            $eq['imageUrl'] ?? null,
            'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=600&q=80'
        ),
        'owner' => (string)($eq['ownerName'] ?? 'Provider'),
        'location' => (string)($eq['location'] ?? 'Sri Lanka'),
        'district' => (string)($eq['district'] ?? ''),
        'meta_label' => 'Approval',
        'meta_val' => ucwords(str_replace('_', ' ', $approvalStatus)) . ' · ' . ucwords(str_replace('_', ' ', $status)),
        'status' => $uiStatus,
        'approval_status' => $approvalStatus,
        'rejection_reason' => (string)($eq['rejectionReason'] ?? ''),
        'is_flagged' => !empty($eq['isFlagged']),
        'flag_reason' => (string)($eq['flagReason'] ?? ''),
    ];
}, $rawEquipment);

$totalEquipment = count($equipmentFleet);
$adminDisplayName = htmlspecialchars(ADMIN_NAME, ENT_QUOTES, 'UTF-8');
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta name="csrf-token" content="<?= htmlspecialchars(csrfToken(), ENT_QUOTES) ?>">
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Equipment Rentals &bull; <?= htmlspecialchars(APP_NAME) ?></title>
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
      <a href="equipment-rentals.php" class="nav-link active">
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
          <h1>Equipment Rentals</h1>
          <p>Manage and approve tools listed by providers for rent.</p>
        </div>

        <div class="header-right-actions">
          <button class="btn-primary-action" onclick="exportEquipmentCSV()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <!-- Clean Filter Card -->
      <section class="equipment-toolbar-card">
        <div class="equipment-toolbar-filters">
          <div class="table-search-box" style="width: 100%;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input 
              type="text" 
              id="equipment-search-input" 
              placeholder="Search equipment name, owner, or city..."
            >
          </div>

          <select class="table-select" id="equipment-tool-select">
            <option value="all">All Categories</option>
            <option value="Power Tools">Power Tools</option>
            <option value="Diagnostic Tools">Diagnostic Tools</option>
            <option value="Access Equipment">Access Equipment</option>
            <option value="Ladders & Access">Ladders &amp; Access</option>
            <option value="Cleaning Equipment">Cleaning Equipment</option>
            <option value="Plumbing Gear">Plumbing Gear</option>
          </select>

          <select class="table-select" id="equipment-district-select">
            <option value="all">All Districts</option>
            <option value="Colombo">Colombo</option>
            <option value="Kandy">Kandy</option>
            <option value="Kurunegala">Kurunegala</option>
            <option value="Gampaha">Gampaha</option>
          </select>

          <select class="table-select" id="equipment-approval-select">
            <option value="all" <?= $initialApprovalFilter === 'all' ? 'selected' : '' ?>>All Approvals</option>
            <option value="pending" <?= $initialApprovalFilter === 'pending' ? 'selected' : '' ?>>Pending Approval (<?= $pendingEquipmentCount ?>)</option>
            <option value="approved" <?= $initialApprovalFilter === 'approved' ? 'selected' : '' ?>>Approved</option>
            <option value="rejected" <?= $initialApprovalFilter === 'rejected' ? 'selected' : '' ?>>Rejected</option>
            <option value="flagged" <?= $initialApprovalFilter === 'flagged' ? 'selected' : '' ?>>Flagged</option>
          </select>
        </div>
      </section>

      <!-- 3-Column Equipment Cards Grid -->
      <section class="equipment-cards-grid">
        <?php if (empty($equipmentFleet)): ?>
          <p style="padding: 16px; color: var(--secondary-text);">No equipment listings found.</p>
        <?php endif; ?>
        <?php foreach ($equipmentFleet as $eq): ?>
          <article 
            class="equipment-card <?= $eq['is_flagged'] ? 'flagged' : '' ?>"
            id="eq-card-<?= htmlspecialchars($eq['id']) ?>"
            data-cat="<?= htmlspecialchars($eq['category']) ?>"
            data-district="<?= htmlspecialchars($eq['district']) ?>"
            data-approval="<?= htmlspecialchars($eq['approval_status']) ?>"
          >
            <div class="equipment-image-container">
              <img src="<?= htmlspecialchars($eq['image']) ?>" alt="<?= htmlspecialchars($eq['title']) ?>">
              
              <?php if ($eq['is_flagged'] || $eq['approval_status'] !== 'approved'): ?>
                <div style="position: absolute; top: 12px; left: 12px; display: flex; gap: 6px; flex-wrap: wrap;">
                  <?php if ($eq['approval_status'] === 'pending'): ?>
                    <span class="equipment-cat-pill" style="background: #FEF3C7; color: #92400E;">Pending Approval</span>
                  <?php elseif ($eq['approval_status'] === 'rejected'): ?>
                    <span class="equipment-cat-pill" style="background: #FEE2E2; color: #991B1B;">Rejected</span>
                  <?php endif; ?>
                  <?php if ($eq['is_flagged']): ?>
                    <span class="equipment-cat-pill flagged-pill">&#9888; Flagged</span>
                  <?php endif; ?>
                  <span class="equipment-cat-pill"><?= htmlspecialchars($eq['category']) ?></span>
                </div>
              <?php else: ?>
                <span class="equipment-cat-pill"><?= htmlspecialchars($eq['category']) ?></span>
              <?php endif; ?>

              <div class="equipment-price-badge">
                <?= htmlspecialchars($eq['price']) ?>
                <span>/day</span>
              </div>
            </div>

            <div class="equipment-card-body">
              <div>
                <div class="equipment-title-row">
                  <h3 class="equipment-title"><?= htmlspecialchars($eq['title']) ?></h3>
                  <?php if ($eq['model'] !== ''): ?>
                    <div class="equipment-model-sub"><?= htmlspecialchars($eq['model']) ?></div>
                  <?php endif; ?>
                </div>

                <?php if ($eq['is_flagged'] && !empty($eq['flag_reason'])): ?>
                  <div class="equipment-flag-alert">
                    <span>&#9888;</span>
                    <span><?= htmlspecialchars($eq['flag_reason']) ?></span>
                  </div>
                <?php elseif ($eq['approval_status'] === 'rejected' && !empty($eq['rejection_reason'])): ?>
                  <div class="equipment-flag-alert">
                    <span>&times;</span>
                    <span>Rejected: <?= htmlspecialchars($eq['rejection_reason']) ?></span>
                  </div>
                <?php endif; ?>

                <div class="equipment-meta-grid">
                  <div class="equipment-meta-item">
                    <span class="equipment-meta-label">Owner:</span>
                    <span class="equipment-meta-val"><?= htmlspecialchars($eq['owner']) ?></span>
                  </div>
                  <div class="equipment-meta-item" style="text-align: right;">
                    <span class="equipment-meta-label">Location:</span>
                    <span class="equipment-meta-val location-link" style="justify-content: flex-end;">
                      <?= htmlspecialchars($eq['location']) ?>
                    </span>
                  </div>
                  <div class="equipment-meta-item">
                    <span class="equipment-meta-label"><?= htmlspecialchars($eq['meta_label']) ?>:</span>
                    <span class="equipment-meta-val">
                      <?= htmlspecialchars($eq['meta_val']) ?>
                    </span>
                  </div>
                </div>
              </div>

              <!-- Action Buttons Row -->
              <div class="equipment-actions-row">
                <?php if ($eq['is_flagged']): ?>
                  <div class="equipment-actions-left">
                    <button 
                      type="button" 
                      class="btn-eq-dismiss" 
                      onclick="dismissEquipmentFlag('<?= htmlspecialchars($eq['id']) ?>', <?= htmlspecialchars(json_encode($eq['title']), ENT_QUOTES, "UTF-8") ?>)"
                    >
                      <span>&check;</span> Dismiss Flag
                    </button>
                  </div>
                  <button 
                    type="button" 
                    class="btn-eq-remove-soft" 
                    onclick="removeEquipmentListing('<?= htmlspecialchars($eq['id']) ?>', <?= htmlspecialchars(json_encode($eq['title']), ENT_QUOTES, "UTF-8") ?>)"
                  >
                    <span>&oslash;</span> Remove
                  </button>
                <?php elseif ($eq['approval_status'] !== 'approved'): ?>
                  <div class="equipment-actions-left">
                    <button 
                      type="button" 
                      class="btn-eq-approve"
                      onclick="approveEquipmentListing('<?= htmlspecialchars($eq['id']) ?>', <?= htmlspecialchars(json_encode($eq['title']), ENT_QUOTES, "UTF-8") ?>)"
                    >
                      <span>&check;</span> Approve
                    </button>
                  </div>

                  <?php if ($eq['approval_status'] === 'pending'): ?>
                    <button 
                      type="button" 
                      class="btn-eq-remove-soft"
                      onclick="rejectEquipmentListing('<?= htmlspecialchars($eq['id']) ?>', <?= htmlspecialchars(json_encode($eq['title']), ENT_QUOTES, "UTF-8") ?>)"
                    >
                      <span>&times;</span> Reject
                    </button>
                  <?php else: ?>
                    <button 
                      type="button" 
                      class="btn-eq-remove-link"
                      onclick="removeEquipmentListing('<?= htmlspecialchars($eq['id']) ?>', <?= htmlspecialchars(json_encode($eq['title']), ENT_QUOTES, "UTF-8") ?>)"
                    >
                      Remove
                    </button>
                  <?php endif; ?>
                <?php else: ?>
                  <div class="equipment-actions-left">
                    <span class="badge badge-approved" style="font-size: 12px; color: #166534; font-weight: 600;">&#10003; Approved</span>
                  </div>

                  <button 
                    type="button" 
                    class="btn-eq-remove-link"
                    onclick="removeEquipmentListing('<?= htmlspecialchars($eq['id']) ?>', <?= htmlspecialchars(json_encode($eq['title']), ENT_QUOTES, "UTF-8") ?>)"
                  >
                    Remove
                  </button>
                <?php endif; ?>
              </div>
            </div>
          </article>
        <?php endforeach; ?>
      </section>

      <!-- Real Database Summary Bar -->
      <section class="equipment-summary-bar">
        <div class="summary-item-group">
          <span>Total equipment: <strong><?= $totalEquipment ?> items</strong></span>
        </div>

        <div class="summary-item-group">
          <span>Combined daily rate: <strong>LKR <?= number_format($totalDailyRate, 0) ?>/day</strong></span>
        </div>

        <div>
          <button class="btn-refresh-queue" id="btn-refresh-eq" onclick="refreshEquipmentQueue();">
            <span>Refresh</span>
          </button>
        </div>
      </section>
    </main>
  </div>
</div>

<div class="toast-container" id="toast-container"></div>
<script src="../assets/js/admin.js"></script>
</body>
</html>