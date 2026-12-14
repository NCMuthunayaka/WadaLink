<?php
/**
 * WedaLink Control Center - Reviews & Job-Scoped Chat Moderation
 * PHP Admin Implementation matching UI Design Specifications
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/config.php';
requireAdminAuth();

$currentPage = 'reviews';
$pendingCount = getPendingProvidersCount();
$apiRes = wedalink_api('GET', '/admin/reviews');
$rawReviews = ($apiRes['status'] === 200 && is_array($apiRes['data'])) ? $apiRes['data'] : [];
$reviews = array_map(static function (array $rev): array {
    $stars = (int)($rev['rating'] ?? 5);
    $isFlagged = !empty($rev['isFlagged']);
    $createdAt = !empty($rev['createdAt']) ? strtotime((string)$rev['createdAt']) : false;
    return [
        'id' => (string)($rev['code'] ?? ('REV-' . ($rev['reviewId'] ?? '0'))),
        'rating' => number_format((float)$stars, 1),
        'rating_type' => $isFlagged ? 'Flagged' : ($stars >= 4 ? 'Verified' : 'Low Rating'),
        'stars' => $stars,
        'is_flagged' => $isFlagged,
        'flag_title' => (string)($rev['flagTitle'] ?? ''),
        'author_name' => (string)($rev['authorName'] ?? 'User'),
        'author_role' => ucfirst((string)($rev['authorRole'] ?? 'Customer')),
        'author_color' => '',
        'target_name' => (string)($rev['targetName'] ?? 'Provider'),
        'target_role' => ucfirst((string)($rev['targetRole'] ?? 'Provider')),
        'target_color' => 'blue',
        'job_id' => (string)($rev['requestId'] ?? ($rev['reservationId'] ?? '0')),
        'review_text' => (string)($rev['comment'] ?? ''),
        'time_location' => $createdAt ? date('d M Y, h:i A', $createdAt) : 'Recently',
        'payment_info' => '',
        'alert_info' => (string)($rev['alertInfo'] ?? ''),
        'status' => (string)($rev['moderationStatus'] ?? 'approved'),
    ];
}, $rawReviews);
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reviews &amp; Job-Scoped Chat Moderation &bull; <?= htmlspecialchars(APP_NAME) ?></title>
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
      <a href="reviews-reports.php" class="nav-link active">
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
        <button class="icon-btn-round" title="View Notifications" onclick="showToast('Arbitration queue live.', 'success');">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
          </svg>
          <span class="badge-dot"></span>
        </button>
        <button class="btn-admin-actions" onclick="showToast('Trust & Safety tools active.', 'success');">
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
      <!-- Header Row with Trust & Safety Breadcrumb & Right Stat Badges -->
      <div class="page-header-row">
        <div class="header-title-group">
          <div class="header-meta-stream">
            <span>TRUST &amp; SAFETY COMPLIANCE &bull; COLOMBO HQ MODERATION CLUSTER</span>
          </div>
          <h1>Reviews &amp; Job-Scoped Chat Moderation</h1>
          <p>Arbitrate customer and provider ratings, inspect flagged conversations, and resolve platform disputes across Sri Lanka.</p>
        </div>

        <div class="reviews-stat-badges-row">
          <!-- Pending Reviews Badge -->
          <div class="review-stat-badge-box">
            <div class="stat-badge-icon blue">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 16px; height: 16px;">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
              </svg>
            </div>
            <div class="stat-badge-text-group">
              <span class="stat-badge-label">Pending Reviews</span>
              <span class="stat-badge-num">12</span>
            </div>
          </div>

          <!-- Flagged Disputes Badge -->
          <div class="review-stat-badge-box danger">
            <div class="stat-badge-icon red">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 16px; height: 16px;">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
            </div>
            <div class="stat-badge-text-group">
              <span class="stat-badge-label danger">Flagged Disputes</span>
              <span class="stat-badge-num danger">2 Cases</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Top Navigation Tabs Card -->
      <section class="reviews-nav-card">
        <div class="reviews-tabs-left">
          <button class="rev-tab-pill active">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 15px; height: 15px;">
              <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
            </svg>
            <span>Bidirectional Reviews Moderation</span>
            <span class="rev-badge-pill teal">12 Pending</span>
          </button>

          <button class="rev-tab-pill" onclick="showToast('Loading reported conversation logs...', 'success');">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 15px; height: 15px;">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
            </svg>
            <span>Reported Job-Scoped Chats</span>
            <span class="rev-badge-pill red">2 Flagged</span>
          </button>
        </div>

        <div class="reviews-sla-status">
          <span class="reviews-sla-dot"></span>
          <span>Live Sri Lankan SLA Queue: 24m Avg Resolution</span>
        </div>
      </section>

      <!-- Filter Chips & Search Toolbar -->
      <section class="reviews-filter-bar">
        <div class="filter-chips-row">
          <button class="filter-chip-btn active" data-chip="all">All Reviews</button>
          <button class="filter-chip-btn flagged-chip" data-chip="flagged">
            <span style="color:#DC2626; font-size:14px;">&bull;</span> Flagged (3)
          </button>
          <button class="filter-chip-btn" data-chip="5stars">
            <span style="color:#F59E0B;">&#9733;</span> 5 Stars
          </button>
          <button class="filter-chip-btn" data-chip="low">
            <span style="color:#DC2626; font-weight:700;">!</span> 1-2 Stars (Low Rating Audit)
          </button>
        </div>

        <div class="filter-search-cluster">
          <div class="table-search-box" style="width: 250px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input 
              type="text" 
              id="reviews-search-input" 
              placeholder="Filter by Job ID or Name..."
            >
          </div>

          <button class="refine-btn" title="Refine Filters">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px;">
              <line x1="4" y1="21" x2="4" y2="14"></line><line x1="4" y1="10" x2="4" y2="3"></line>
              <line x1="12" y1="21" x2="12" y2="12"></line><line x1="12" y1="8" x2="12" y2="3"></line>
              <line x1="20" y1="21" x2="20" y2="16"></line><line x1="20" y1="12" x2="20" y2="3"></line>
              <line x1="1" y1="14" x2="7" y2="14"></line><line x1="9" y1="8" x2="15" y2="8"></line><line x1="17" y1="16" x2="23" y2="16"></line>
            </svg>
            <span>Refine</span>
          </button>
        </div>
      </section>

      <!-- Review Cards Stack -->
      <section class="reviews-cards-stack">
        <?php foreach ($reviews as $rev): ?>
          <article 
            class="review-card-item <?= $rev['is_flagged'] ? 'flagged' : '' ?>"
            id="review-card-<?= htmlspecialchars($rev['id']) ?>"
            data-flagged="<?= $rev['is_flagged'] ? '1' : '0' ?>"
            data-rating="<?= htmlspecialchars($rev['rating']) ?>"
          >
            <!-- Score Block Left -->
            <div class="review-score-block">
              <div class="star-rating-icons <?= $rev['is_flagged'] ? 'red' : '' ?>">
                <?php if ($rev['stars'] === 5): ?>
                  &#9733;&#9733;&#9733;&#9733;&#9733;
                <?php else: ?>
                  &#9733;&#9734;&#9734;&#9734;&#9734;
                <?php endif; ?>
              </div>
              <div class="score-num <?= $rev['is_flagged'] ? 'red' : '' ?>"><?= htmlspecialchars($rev['rating']) ?></div>
              <div class="score-type-label <?= $rev['is_flagged'] ? 'red' : '' ?>"><?= htmlspecialchars($rev['rating_type']) ?></div>
            </div>

            <!-- Content Body Center -->
            <div class="review-body-section">
              <div class="review-parties-header">
                <span class="party-name"><?= htmlspecialchars($rev['author_name']) ?></span>
                <span class="party-role-tag <?= !empty($rev['author_color']) ? htmlspecialchars($rev['author_color']) : '' ?>"><?= htmlspecialchars($rev['author_role']) ?></span>
                <span class="party-arrow">&rarr;</span>
                <span class="party-name"><?= htmlspecialchars($rev['target_name']) ?></span>
                <span class="party-role-tag <?= !empty($rev['target_color']) ? htmlspecialchars($rev['target_color']) : '' ?>"><?= htmlspecialchars($rev['target_role']) ?></span>
                <span class="review-job-id">&bull; Job #<?= htmlspecialchars($rev['job_id']) ?></span>
              </div>

              <?php if ($rev['is_flagged'] && !empty($rev['flag_title'])): ?>
                <div class="review-flag-pill">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width: 12px; height: 12px;">
                    <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path>
                    <line x1="4" y1="22" x2="4" y2="15"></line>
                  </svg>
                  <span><?= htmlspecialchars($rev['flag_title']) ?></span>
                </div>
              <?php endif; ?>

              <p class="review-quote-text">&ldquo;<?= htmlspecialchars($rev['review_text']) ?>&rdquo;</p>

              <div class="review-meta-footer">
                <span class="meta-footer-item">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 13px; height: 13px;">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                  </svg>
                  <span><?= htmlspecialchars($rev['time_location']) ?></span>
                </span>

                <?php if (!empty($rev['payment_info'])): ?>
                  <span class="meta-footer-item">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="width: 13px; height: 13px; color: var(--success);">
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                      <polyline points="22 4 12 14.01 9 11.01"></polyline>
                    </svg>
                    <span><?= htmlspecialchars($rev['payment_info']) ?></span>
                  </span>
                <?php endif; ?>

                <?php if (!empty($rev['alert_info'])): ?>
                  <span class="meta-footer-item alert">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width: 13px; height: 13px;">
                      <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"></polygon>
                      <line x1="12" y1="8" x2="12" y2="12"></line>
                      <line x1="12" y1="16" x2="12.01" y2="16"></line>
                    </svg>
                    <span><?= htmlspecialchars($rev['alert_info']) ?></span>
                  </span>
                <?php endif; ?>
              </div>
            </div>

            <!-- Actions Column Right -->
            <div class="review-actions-column">
              <?php if ($rev['is_flagged']): ?>
                <button 
                  type="button" 
                  class="btn-open-investigation"
                  onclick="openChatInvestigation('<?= htmlspecialchars($rev['job_id']) ?>', '<?= addslashes($rev['author_name']) ?>', '<?= addslashes($rev['target_name']) ?>', '<?= addslashes($rev['flag_title']) ?>')"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px;">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                  </svg>
                  <span>Open Investigation</span>
                </button>

                <button 
                  type="button" 
                  class="btn-remove-abuse"
                  onclick="hideReviewAction('<?= htmlspecialchars($rev['id']) ?>')"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 13px; height: 13px;">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                  <span>Hide / Remove Abuse</span>
                </button>

                <button 
                  type="button" 
                  class="btn-eq-outline"
                  onclick="approveReviewAction('<?= htmlspecialchars($rev['id']) ?>')"
                >
                  <span>&check;</span> Keep Review
                </button>
              <?php else: ?>
                <button 
                  type="button" 
                  class="btn-eq-approve"
                  onclick="approveReviewAction('<?= htmlspecialchars($rev['id']) ?>')"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="width: 13px; height: 13px;">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                  <span><?= $rev['status'] === 'approved' ? 'Keep / Approve' : 'Approve' ?></span>
                </button>

                <button 
                  type="button" 
                  class="btn-eq-outline"
                  onclick="hideReviewAction('<?= htmlspecialchars($rev['id']) ?>')"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 13px; height: 13px;">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                    <line x1="1" y1="1" x2="23" y2="23"></line>
                  </svg>
                  <span>Hide Review</span>
                </button>
              <?php endif; ?>
            </div>
          </article>
        <?php endforeach; ?>
      </section>
    </main>
  </div>
</div>

<!-- Chat Investigation & Dispute Arbitration Modal -->
<div class="modal-overlay" id="chat-investigation-modal">
  <div class="modal-card" style="max-width: 680px;">
    <div class="modal-header">
      <div>
        <h3 class="modal-title">Job-Scoped Chat Transcript &bull; <span id="modal-chat-job-id">#JOB-098</span></h3>
        <p style="font-size: 11.5px; color: var(--muted-text); margin-top: 2px;">
          Between <strong id="modal-chat-customer">Customer</strong> and <strong id="modal-chat-provider">Provider</strong>
        </p>
      </div>
      <button class="modal-close-btn" onclick="document.getElementById('chat-investigation-modal').classList.remove('active');">&times;</button>
    </div>
    <div class="modal-body">
      <div style="background:#FFF5F5; border:1px solid #FECACA; border-radius:8px; padding:10px 14px; margin-bottom:14px; font-size:12.5px; color:#DC2626;">
        <strong>Dispute Flag:</strong> <span id="modal-chat-reason">Off-platform payment solicitation report</span>
      </div>

      <!-- Chat bubbles -->
      <div class="chat-investigation-box">
        <div class="chat-bubble customer">
          <div class="chat-bubble-author">Anoma Senanayake (Homeowner)</div>
          <div>Hello Ruwan, did you inspect the AC outdoor condenser unit?</div>
          <span style="font-size:10px; color:var(--muted-text);">Yesterday 11:20 AM</span>
        </div>

        <div class="chat-bubble provider">
          <div class="chat-bubble-author">Ruwan Jayasinghe (AC Tech)</div>
          <div>Yes madam, the gas pressure is down. Needs R32 gas charging.</div>
          <span style="font-size:10px; color:var(--muted-text);">Yesterday 11:26 AM</span>
        </div>

        <div class="chat-bubble provider flagged-bubble">
          <div class="chat-bubble-author">&#9888; Ruwan Jayasinghe (Flagged Message)</div>
          <div>If you pay me Rs. 6,500 direct cash, I will do it now without adding quotation on WedaLink platform so you don't pay commission.</div>
          <span style="font-size:10px; color:#DC2626; font-weight:600;">Flagged by AI NLP Parser &bull; Direct Payment Solicitation</span>
        </div>

        <div class="chat-bubble customer">
          <div class="chat-bubble-author">Anoma Senanayake (Homeowner)</div>
          <div>No, please add it through the app quote or I will report this to support.</div>
          <span style="font-size:10px; color:var(--muted-text);">Yesterday 11:32 AM</span>
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <span style="font-size:11.5px; color:var(--muted-text);">Arbitration policy: Section 4.2 Platform Exclusivity</span>
        <div style="display:flex; gap:10px;">
          <button class="filter-pill-btn" onclick="document.getElementById('chat-investigation-modal').classList.remove('active');" style="padding:7px 14px; border:1px solid var(--border-color);">Dismiss</button>
          <button class="btn-action-remove-solid" onclick="penalizeProvider(document.getElementById('modal-chat-job-id').textContent);">Penalize Provider &amp; Freeze Payout</button>
        </div>
      </div>
    </div>
  </div>
</div>

<div class="toast-container" id="toast-container"></div>
<script src="../assets/js/admin.js"></script>
</body>
</html>
