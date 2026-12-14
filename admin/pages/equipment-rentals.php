<?php
/**
 * WedaLink Control Center - Equipment Rental Moderation
 * PHP Admin Implementation matching UI Design Specifications
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/config.php';
requireAdminAuth();

$currentPage = 'equipment';
$pendingCount = getPendingProvidersCount();
$apiRes = wedalink_api('GET', '/admin/equipment');
$rawEquipment = ($apiRes['status'] === 200 && is_array($apiRes['data'])) ? $apiRes['data'] : [];
$equipmentFleet = array_map(static function (array $eq): array {
    $status = (string)($eq['status'] ?? 'available');
    $uiStatus = $status === 'return_pending' ? 'inspection' : $status;
    return [
        'id' => (string)($eq['code'] ?? ('EQ-' . ($eq['equipmentId'] ?? '0'))),
        'title' => (string)($eq['title'] ?? 'Equipment'),
        'model' => (string)($eq['model'] ?? ''),
        'category' => (string)($eq['category'] ?? 'General'),
        'price' => 'LKR ' . number_format((float)($eq['dailyRate'] ?? 0), 0),
        'image' => (string)($eq['imageUrl'] ?: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=600&q=80'),
        'owner' => (string)($eq['ownerName'] ?? 'Provider'),
        'location' => (string)($eq['location'] ?? 'Sri Lanka'),
        'district' => (string)($eq['district'] ?? ''),
        'meta_label' => 'Status',
        'meta_val' => ucwords(str_replace('_', ' ', $status)),
        'status' => $uiStatus,
        'is_flagged' => !empty($eq['isFlagged']),
        'flag_reason' => (string)($eq['flagReason'] ?? ''),
    ];
}, $rawEquipment);
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Equipment Rental Moderation &bull; <?= htmlspecialchars(APP_NAME) ?></title>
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
        <input type="text" class="search-input" placeholder="Search providers, requests, equipment in Sri Lanka...">
      </div>

      <div class="topbar-actions">
        <div class="status-pill">
          <span class="status-dot"></span>
          <span>System Operational &bull; Sri Lanka</span>
        </div>
        <button class="icon-btn-round" title="View Notifications" onclick="showToast('Equipment fleet tracking active across all depots.', 'success');">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
          </svg>
          <span class="badge-dot"></span>
        </button>
        <button class="btn-admin-actions" onclick="showToast('Admin actions toolbar loaded.', 'success');">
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
      <!-- Header Row with Breadcrumb & Title -->
      <div class="page-header-row">
        <div class="header-title-group">
          <div class="header-meta-stream">
            <span>MODERATION DESK &bull; SRI LANKA RENTAL FLEET</span>
          </div>
          <h1>Equipment Rental Moderation</h1>
          <p>Inspect, moderate, and track tools and heavy machinery listed by providers for peer rental across Sri Lanka.</p>
        </div>
      </div>

      <!-- Top Filter Card with Export Button -->
      <section class="equipment-toolbar-card">
        <div class="equipment-toolbar-top">
          <button class="btn-primary-action" onclick="showToast('Rental fleet catalog exported as CSV.', 'success');" style="padding: 7px 16px; font-size: 12.5px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px;">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            <span>Export Fleet Data</span>
          </button>
        </div>

        <div class="equipment-toolbar-filters">
          <!-- Search input -->
          <div class="table-search-box" style="width: 100%;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input 
              type="text" 
              id="equipment-search-input" 
              placeholder="Search equipment name, owner, serial number, or city..."
            >
          </div>

          <!-- All Tools Dropdown -->
          <select class="table-select" id="equipment-tool-select">
            <option value="all">All Tools</option>
            <option value="Power Tools">Power Tools</option>
            <option value="Ladders & Access">Ladders &amp; Access</option>
            <option value="Cleaning Equipment">Cleaning Equipment</option>
            <option value="Plumbing Gear">Plumbing Gear</option>
            <option value="Woodworking">Woodworking</option>
            <option value="Dewatering">Dewatering</option>
          </select>

          <!-- All Districts Dropdown -->
          <select class="table-select" id="equipment-district-select">
            <option value="all">All Districts</option>
            <option value="Colombo">Colombo</option>
            <option value="Kandy">Kandy</option>
            <option value="Galle">Galle</option>
            <option value="Gampaha">Gampaha</option>
          </select>
        </div>
      </section>

      <!-- 3-Column Equipment Cards Grid -->
      <section class="equipment-cards-grid">
        <?php foreach ($equipmentFleet as $eq): ?>
          <article 
            class="equipment-card <?= $eq['is_flagged'] ? 'flagged' : '' ?>"
            id="eq-card-<?= htmlspecialchars($eq['id']) ?>"
            data-cat="<?= htmlspecialchars($eq['category']) ?>"
            data-district="<?= htmlspecialchars($eq['district']) ?>"
          >
            <!-- Image with Overlay Category & Price -->
            <div class="equipment-image-container">
              <img src="<?= htmlspecialchars($eq['image']) ?>" alt="<?= htmlspecialchars($eq['title']) ?>">
              
              <?php if ($eq['is_flagged']): ?>
                <div style="position: absolute; top: 12px; left: 12px; display: flex; gap: 6px;">
                  <span class="equipment-cat-pill flagged-pill">&#9888; Flagged Listing</span>
                  <span class="equipment-cat-pill"><?= htmlspecialchars($eq['category']) ?></span>
                </div>
              <?php else: ?>
                <span class="equipment-cat-pill"><?= htmlspecialchars($eq['category']) ?></span>
              <?php endif; ?>

              <div class="equipment-price-badge">
                <?= htmlspecialchars(explode(' ', $eq['price'])[0] . ' ' . explode(' ', $eq['price'])[1]) ?>
                <span>/day</span>
              </div>
            </div>

            <!-- Card Body -->
            <div class="equipment-card-body">
              <div>
                <div class="equipment-title-row">
                  <h3 class="equipment-title"><?= htmlspecialchars($eq['title']) ?></h3>
                  <div class="equipment-model-sub"><?= htmlspecialchars($eq['model']) ?></div>
                </div>

                <?php if ($eq['is_flagged'] && !empty($eq['flag_reason'])): ?>
                  <div class="equipment-flag-alert">
                    <span>&#9888;</span>
                    <span><?= htmlspecialchars($eq['flag_reason']) ?></span>
                  </div>
                <?php endif; ?>

                <div class="equipment-meta-grid">
                  <div class="equipment-meta-item">
                    <span class="equipment-meta-label">Provider Owner:</span>
                    <span class="equipment-meta-val"><?= htmlspecialchars($eq['owner']) ?></span>
                  </div>
                  <div class="equipment-meta-item" style="text-align: right;">
                    <span class="equipment-meta-label">Location:</span>
                    <span class="equipment-meta-val location-link" style="justify-content: flex-end;">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 12px; height: 12px;">
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                        <circle cx="12" cy="10" r="3"></circle>
                      </svg>
                      <?= htmlspecialchars($eq['location']) ?>
                    </span>
                  </div>
                  <div class="equipment-meta-item">
                    <span class="equipment-meta-label"><?= htmlspecialchars($eq['meta_label']) ?>:</span>
                    <span class="equipment-meta-val" style="<?= str_contains($eq['meta_val'], 'Days Left') ? 'color: var(--primary-blue); font-weight: 700;' : '' ?>">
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
                      onclick="dismissEquipmentFlag('<?= htmlspecialchars($eq['id']) ?>', '<?= addslashes($eq['title']) ?>')"
                    >
                      <span>&check;</span> Dismiss Flag
                    </button>
                  </div>
                  <button 
                    type="button" 
                    class="btn-eq-remove-soft" 
                    onclick="removeEquipmentListing('<?= htmlspecialchars($eq['id']) ?>', '<?= addslashes($eq['title']) ?>')"
                  >
                    <span>&oslash;</span> Remove Listing
                  </button>
                <?php else: ?>
                  <div class="equipment-actions-left">
                    <?php if ($eq['status'] === 'inspection'): ?>
                      <button 
                        type="button" 
                        class="btn-eq-outline"
                        onclick="showToast('Return inspection dossier loaded for #<?= htmlspecialchars($eq['id']) ?>.', 'success');"
                      >
                        <span>&#128203;</span> Inspect Return
                      </button>
                      <button 
                        type="button" 
                        class="btn-eq-approve"
                        onclick="approveEquipmentListing('<?= htmlspecialchars($eq['id']) ?>', '<?= addslashes($eq['title']) ?>')"
                      >
                        <span>&check;</span> Approve
                      </button>
                    <?php elseif ($eq['status'] === 'rented'): ?>
                      <button 
                        type="button" 
                        class="btn-eq-outline"
                        onclick="showToast('Active rental contract #RT-9921 active until end of week.', 'success');"
                      >
                        <span>&#128065;</span> View Rental
                      </button>
                      <button 
                        type="button" 
                        class="btn-eq-approve"
                        onclick="approveEquipmentListing('<?= htmlspecialchars($eq['id']) ?>', '<?= addslashes($eq['title']) ?>')"
                      >
                        <span>&check;</span> Approve Listing
                      </button>
                    <?php else: ?>
                      <button 
                        type="button" 
                        class="btn-eq-approve"
                        onclick="approveEquipmentListing('<?= htmlspecialchars($eq['id']) ?>', '<?= addslashes($eq['title']) ?>')"
                      >
                        <span>&check;</span> Approve Listing
                      </button>
                      <?php if ($eq['id'] === 'EQ-101'): ?>
                        <button 
                          type="button" 
                          class="btn-eq-outline"
                          onclick="showToast('Listing edit editor launched.', 'success');"
                        >
                          <span>&#9998;</span> Edit Listing
                        </button>
                      <?php endif; ?>
                    <?php endif; ?>
                  </div>

                  <button 
                    type="button" 
                    class="btn-eq-remove-link"
                    onclick="removeEquipmentListing('<?= htmlspecialchars($eq['id']) ?>', '<?= addslashes($eq['title']) ?>')"
                  >
                    Remove Listing
                  </button>
                <?php endif; ?>
              </div>
            </div>
          </article>
        <?php endforeach; ?>
      </section>

      <!-- Bottom Equipment Fleet Summary Bar -->
      <section class="equipment-summary-bar">
        <div class="summary-item-group">
          <!-- Catalog Box Icon -->
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 17px; height: 17px; color: var(--primary-blue);">
            <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
            <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
          </svg>
          <span>Total registered equipment: <strong>24 items</strong></span>
        </div>

        <div class="summary-item-group">
          <!-- Pulse / Trend Icon -->
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width: 16px; height: 16px; color: var(--success);">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
          </svg>
          <span>Active rental circulation: <strong>LKR 48,200/day</strong> platform listing volume</span>
        </div>

        <div>
          <button class="btn-refresh-queue" id="btn-refresh-eq" onclick="refreshEquipmentQueue();">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px;">
              <polyline points="23 4 23 10 17 10"></polyline>
              <polyline points="1 20 1 14 7 14"></polyline>
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
            </svg>
            <span>Refresh Queue</span>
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
