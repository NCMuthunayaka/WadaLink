<?php
/**
 * WedaLink Control Center - Dashboard Overview
 */
declare(strict_types=1);

require_once __DIR__ . '/includes/config.php';
requireAdminAuth();

$currentPage = 'overview';
$stats = getDashboardStats();
$pendingCount = (int)($stats['pendingApprovals'] ?? 0);
$categoryCounts = getProviderCategoryCounts();

$pendingProvidersRes = wedalink_api('GET', '/admin/providers?status=pending');
$pendingProviders = ($pendingProvidersRes['status'] === 200 && is_array($pendingProvidersRes['data'])) ? $pendingProvidersRes['data'] : [];

$recentLogsRes = wedalink_api('GET', '/admin/logs?limit=3');
$recentLogs = ($recentLogsRes['status'] === 200 && is_array($recentLogsRes['data'])) ? $recentLogsRes['data'] : [];
$provinces = is_array($stats['provinces'] ?? null) ? $stats['provinces'] : ['Western' => 0, 'Central' => 0, 'North Western' => 0];

require_once __DIR__ . '/includes/header.php';
require_once __DIR__ . '/includes/sidebar.php';
?>

<div class="main-wrapper">
  <?php require_once __DIR__ . '/includes/topbar.php'; ?>

  <main class="page-content">
    <!-- Clean Header Section -->
    <div class="page-header-row">
      <div class="header-title-group">
        <h1>Dashboard Overview</h1>
        <p>Summary of pending approvals, active jobs, rentals, and reports.</p>
      </div>

      <div class="header-right-actions">
        <button class="btn-primary-action" id="btn-daily-audit">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" y1="15" x2="12" y2="3"></line>
          </svg>
          <span>Export Report</span>
        </button>
      </div>
    </div>

    <!-- Top 4 Metric Cards Grid -->
    <section class="metric-cards-grid">
      <article class="metric-card">
        <div class="metric-card-top">
          <div class="metric-icon-square red">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
            </svg>
          </div>
          <span class="metric-status-badge red">Action Needed</span>
        </div>
        <div class="metric-value" id="stat-pending-approvals"><?= $pendingCount ?></div>
        <div class="metric-title">Pending Approvals</div>
      </article>

      <article class="metric-card">
        <div class="metric-card-top">
          <div class="metric-icon-square teal">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
              <circle cx="9" cy="7" r="4"></circle>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
            </svg>
          </div>
          <span class="metric-status-badge green">Active</span>
        </div>
        <div class="metric-value"><?= (int)($stats['activeJobs'] ?? 0) ?></div>
        <div class="metric-title">Active Service Jobs</div>
      </article>

      <article class="metric-card">
        <div class="metric-card-top">
          <div class="metric-icon-square blue">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
            </svg>
          </div>
          <span class="metric-status-badge gray">Listed</span>
        </div>
        <div class="metric-value"><?= (int)($stats['activeEquipment'] ?? 0) ?></div>
        <div class="metric-title">Equipment Rentals</div>
        <?php if (!empty($stats['pendingEquipmentApprovals'])): ?>
          <a href="pages/equipment-rentals.php?status=pending" style="display:inline-block;margin-top:6px;font-size:12px;font-weight:600;color:#B45309;text-decoration:underline;">
            <?= (int)$stats['pendingEquipmentApprovals'] ?> pending approval &rarr;
          </a>
        <?php endif; ?>
      </article>

      <article class="metric-card">
        <div class="metric-card-top">
          <div class="metric-icon-square orange">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
              <line x1="9" y1="10" x2="15" y2="10"></line>
            </svg>
          </div>
          <span class="metric-status-badge red">Flagged</span>
        </div>
        <div class="metric-value"><?= (int)($stats['flaggedReviews'] ?? 0) ?></div>
        <div class="metric-title">Flagged Reviews</div>
      </article>
    </section>

    <!-- Two-Column Main Operations Grid -->
    <div class="dashboard-main-grid">
      <!-- LEFT COLUMN: Pending Provider Applications -->
      <section class="content-box">
        <div class="content-box-header">
          <h2 class="box-title">Pending Applications</h2>

          <div class="box-header-filters">
            <span class="pending-tag-badge" id="box-pending-badge"><?= $pendingCount ?> Pending</span>
            <div class="filter-pills-row">
              <button class="filter-pill-btn active" data-filter="all">All (<?= $pendingCount ?>)</button>
              <button class="filter-pill-btn" data-filter="Electrician">Electrician (<?= (int)($categoryCounts['Electrician'] ?? 0) ?>)</button>
              <button class="filter-pill-btn" data-filter="Plumber">Plumber (<?= (int)($categoryCounts['Plumber'] ?? 0) ?>)</button>
              <button class="filter-pill-btn" data-filter="AC Tech">AC Tech (<?= (int)($categoryCounts['AC Tech'] ?? 0) ?>)</button>
            </div>
          </div>
        </div>

        <div class="providers-list" id="providers-list-container">
          <?php if (empty($pendingProviders)): ?>
            <p style="padding: 16px; color: var(--secondary-text);">No pending provider applications.</p>
          <?php endif; ?>
          <?php foreach ($pendingProviders as $p): ?>
            <?php
              $pid = (int)($p['providerId'] ?? 0);
              $pName = (string)($p['name'] ?? 'Provider');
              $pInitials = (string)($p['initials'] ?? 'WL');
              $pTrade = (string)($p['trade'] ?? 'General');
              $pLocation = (string)($p['location'] ?? ($p['city'] ?? 'Sri Lanka'));
              $pPhone = (string)($p['phone'] ?? '—');
              $pExp = ((int)($p['experienceYears'] ?? 0)) . ' Years';
              $pNicVerified = !empty($p['nicVerified']);
              $pCreated = !empty($p['createdAt']) ? date('d M, h:i A', strtotime((string)$p['createdAt'])) : 'Recently';
            ?>
            <div 
              class="provider-item-card" 
              id="provider-card-<?= $pid ?>"
              data-trade="<?= htmlspecialchars($pTrade) ?>"
            >
              <div class="provider-card-header">
                <div class="provider-identity-group">
                  <div class="user-avatar-circle" style="width: 42px; height: 42px; flex-shrink: 0;"><?= htmlspecialchars($pInitials) ?></div>
                  <div>
                    <div class="provider-name-row">
                      <span class="provider-name"><?= htmlspecialchars($pName) ?></span>
                      <?php if ($pNicVerified): ?>
                        <svg class="verified-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                          <path d="m9 12 2 2 4-4"></path>
                        </svg>
                      <?php else: ?>
                        <svg class="pending-shield-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <circle cx="12" cy="12" r="10"></circle>
                          <line x1="8" y1="12" x2="16" y2="12"></line>
                        </svg>
                      <?php endif; ?>
                    </div>
                    <div class="provider-meta-row">
                      <?= htmlspecialchars($pTrade) ?> &bull; <?= htmlspecialchars($pLocation) ?>
                    </div>
                  </div>
                </div>

                <div class="provider-time-col">
                  <span class="time-label">Applied</span>
                  <span class="time-value"><?= htmlspecialchars($pCreated) ?></span>
                </div>
              </div>

              <!-- Metadata Grid -->
              <div class="provider-details-grid">
                <div class="detail-item-col">
                  <span class="detail-key">Phone</span>
                  <span class="detail-val"><?= htmlspecialchars($pPhone) ?></span>
                </div>
                <div class="detail-item-col">
                  <span class="detail-key">Experience</span>
                  <span class="detail-val"><?= htmlspecialchars($pExp) ?></span>
                </div>
                <div class="detail-item-col">
                  <span class="detail-key">NIC Status</span>
                  <span class="detail-val">
                    <?php if ($pNicVerified): ?>
                      <span class="status-check-doc">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px;">
                          <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                        Verified
                      </span>
                    <?php else: ?>
                      <span class="status-pending-doc">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px;">
                          <circle cx="12" cy="12" r="10"></circle>
                          <polyline points="12 6 12 12 14 14"></polyline>
                        </svg>
                        <?= htmlspecialchars((string)($p['policeClearance'] ?? 'Pending')) ?>
                      </span>
                    <?php endif; ?>
                  </span>
                </div>
              </div>

              <!-- Action Buttons -->
              <div class="provider-actions-row">
                <button 
                  type="button" 
                  class="btn-reject-action" 
                  onclick="rejectProvider(<?= $pid ?>, <?= htmlspecialchars(json_encode($pName), ENT_QUOTES, "UTF-8") ?>)"
                >
                  <span>&times;</span>
                  <span>Reject</span>
                </button>
                <button 
                  type="button" 
                  class="btn-approve-action" 
                  onclick="approveProvider(<?= $pid ?>, <?= htmlspecialchars(json_encode($pName), ENT_QUOTES, "UTF-8") ?>)"
                >
                  <span>&check;</span>
                  <span>Approve</span>
                </button>
              </div>
            </div>
          <?php endforeach; ?>
        </div>

        <div class="view-all-link-row">
          <a href="pages/provider-approvals.php" class="view-all-link">
            <span>View all applications &rarr;</span>
          </a>
        </div>
      </section>

      <!-- RIGHT COLUMN: Recent Logs & Provincial Summary -->
      <aside class="right-stack-column">
        <!-- Recent Activity -->
        <section class="content-box">
          <div class="content-box-header">
            <div class="box-title-area">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
              </svg>
              <h3 class="box-title" style="font-size: 15px;">Recent Activity</h3>
            </div>
          </div>

          <div class="admin-logs-timeline" id="admin-logs-timeline">
            <?php if (empty($recentLogs)): ?>
              <p style="font-size: 13px; color: var(--secondary-text);">No recent activity.</p>
            <?php endif; ?>
            <?php foreach ($recentLogs as $log): ?>
              <?php
                $logAction = ($log['actionLabel'] ?? 'Action') . ': ' . ($log['targetTitle'] ?? '');
                $logTime = !empty($log['createdAt']) ? date('h:i A', strtotime((string)$log['createdAt'])) : 'Just now';
                $logDetail = $log['notes'] ?: ($log['targetSub'] ?? '');
              ?>
              <div class="log-timeline-entry">
                <div class="log-dot-circle"></div>
                <div class="log-content-body">
                  <div class="log-header-line">
                    <span class="log-action-text"><?= htmlspecialchars($logAction) ?></span>
                    <span class="log-timestamp"><?= htmlspecialchars($logTime) ?></span>
                  </div>
                  <?php if ($logDetail !== ''): ?>
                    <div class="log-subtext"><?= htmlspecialchars((string)$logDetail) ?></div>
                  <?php endif; ?>
                </div>
              </div>
            <?php endforeach; ?>
          </div>

          <div class="logs-footer-row">
            <span class="ledger-text">Audit Trail</span>
            <a href="pages/activity-logs.php" class="full-report-link">View All &rarr;</a>
          </div>
        </section>

        <!-- Providers by Province -->
        <section class="content-box">
          <div class="content-box-header" style="margin-bottom: 12px;">
            <div class="box-title-area">
              <h3 class="box-title" style="font-size: 15px;">Providers by Province</h3>
            </div>
          </div>

          <div class="provincial-stats-row">
            <div class="provincial-stat-box">
              <div class="provincial-count"><?= (int)($provinces['Western'] ?? 0) ?></div>
              <div class="provincial-name">Western</div>
            </div>
            <div class="provincial-stat-box">
              <div class="provincial-count"><?= (int)($provinces['Central'] ?? 0) ?></div>
              <div class="provincial-name">Central</div>
            </div>
            <div class="provincial-stat-box">
              <div class="provincial-count"><?= (int)($provinces['North Western'] ?? 0) ?></div>
              <div class="provincial-name">North Western</div>
            </div>
          </div>
        </section>
      </aside>
    </div>
  </main>

<?php require_once __DIR__ . '/includes/footer.php'; ?>