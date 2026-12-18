<?php
/**
 * WedaLink Control Center - Reviews & Reports
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/config.php';
requireAdminAuth();

$currentPage = 'reviews';
$pendingCount = getPendingProvidersCount();
$apiRes = wedalink_api('GET', '/admin/reviews');
$rawReviews = ($apiRes['status'] === 200 && is_array($apiRes['data'])) ? $apiRes['data'] : [];
$complaintsRes = wedalink_api('GET', '/complaints/admin');
$complaints = ($complaintsRes['status'] === 200 && is_array($complaintsRes['data'])) ? $complaintsRes['data'] : [];
$appFeedbackRes = wedalink_api('GET', '/admin/app-feedback');
$appFeedback = ($appFeedbackRes['status'] === 200 && is_array($appFeedbackRes['data'])) ? $appFeedbackRes['data'] : [];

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

// Real database counts
$totalReviews = count($reviews);
$flaggedReviewsCount = 0;
foreach ($reviews as $r) {
    if ($r['is_flagged']) {
        $flaggedReviewsCount++;
    }
}

$adminDisplayName = htmlspecialchars(ADMIN_NAME, ENT_QUOTES, 'UTF-8');
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta name="csrf-token" content="<?= htmlspecialchars(csrfToken(), ENT_QUOTES) ?>">
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reviews &amp; Reports &bull; <?= htmlspecialchars(APP_NAME) ?></title>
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
          <h1>Reviews &amp; Reports</h1>
          <p>Monitor user ratings, reported reviews, and disputes.</p>
        </div>

        <div class="reviews-stat-badges-row">
          <div class="review-stat-badge-box">
            <div class="stat-badge-icon blue">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 16px; height: 16px;">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
              </svg>
            </div>
            <div class="stat-badge-text-group">
              <span class="stat-badge-label">Total Reviews</span>
              <span class="stat-badge-num"><?= $totalReviews ?></span>
            </div>
          </div>

          <div class="review-stat-badge-box danger">
            <div class="stat-badge-icon red">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 16px; height: 16px;">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
            </div>
            <div class="stat-badge-text-group">
              <span class="stat-badge-label danger">Flagged</span>
              <span class="stat-badge-num danger"><?= $flaggedReviewsCount ?></span>
            </div>
          </div>
        </div>
      </div>

      <!-- Filter Chips & Search Toolbar -->
      <section class="reviews-filter-bar">
        <div class="filter-chips-row">
          <button class="filter-chip-btn active" data-chip="all">All (<?= $totalReviews ?>)</button>
          <button class="filter-chip-btn flagged-chip" data-chip="flagged">
            <span style="color:#DC2626; font-size:14px;">&bull;</span> Flagged (<?= $flaggedReviewsCount ?>)
          </button>
          <button class="filter-chip-btn" data-chip="5stars">
            <span style="color:#F59E0B;">&#9733;</span> 5 Stars
          </button>
          <button class="filter-chip-btn" data-chip="low">
            <span style="color:#DC2626; font-weight:700;">!</span> 1-2 Stars
          </button>
        </div>

        <div class="filter-search-cluster">
          <div class="table-search-box" style="width: 260px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input 
              type="text" 
              id="reviews-search-input" 
              placeholder="Search by Job ID or Name..."
            >
          </div>
        </div>
      </section>

      <!-- Review Cards Stack -->
      <section style="margin:28px 0 12px">
        <h2>Safety and conduct complaints <span class="nav-badge danger"><?= count($complaints) ?></span></h2>
        <p>Private reports from customers and providers. Follow up and record an outcome.</p>
      </section>
      <section class="reviews-cards-stack">
        <?php if (empty($complaints)): ?><div class="content-box" style="padding:20px;color:var(--secondary-text)">No complaints have been filed.</div><?php endif; ?>
        <?php foreach ($complaints as $complaint): ?>
          <article class="review-card-item flagged" id="complaint-<?= (int)$complaint['id'] ?>">
            <div class="review-score-block"><div class="score-type-label red"><?= htmlspecialchars(ucwords(str_replace('_', ' ', (string)$complaint['reason']))) ?></div><div class="score-num red">#<?= (int)$complaint['requestId'] ?></div><div class="score-type-label"><?= htmlspecialchars(ucfirst((string)$complaint['status'])) ?></div></div>
            <div class="review-body-section">
              <div class="review-parties-header"><span class="party-name"><?= htmlspecialchars((string)$complaint['reporterName']) ?></span><span class="party-arrow">reported</span><span class="party-name"><?= htmlspecialchars((string)$complaint['reportedUserName']) ?></span></div>
              <p class="review-quote-text"><?= nl2br(htmlspecialchars((string)$complaint['details'])) ?></p>
              <div class="review-meta-footer"><span><?= htmlspecialchars((string)($complaint['requestTitle'] ?? 'Service request')) ?></span><span><?= htmlspecialchars((string)$complaint['createdAt']) ?></span><?php if (!empty($complaint['adminNote'])): ?><span>Admin note: <?= htmlspecialchars((string)$complaint['adminNote']) ?></span><?php endif; ?></div>
            </div>
            <div class="review-actions-column">
              <button type="button" class="btn-open-investigation" onclick="updateComplaint(<?= (int)$complaint['id'] ?>, 'reviewing')">Reviewing</button>
              <button type="button" class="btn-eq-approve" onclick="updateComplaint(<?= (int)$complaint['id'] ?>, 'resolved')">Resolve</button>
              <button type="button" class="btn-eq-outline" onclick="updateComplaint(<?= (int)$complaint['id'] ?>, 'dismissed')">Dismiss</button>
            </div>
          </article>
        <?php endforeach; ?>
      </section>

      <section style="margin:28px 0 12px"><h2>App ratings and feedback <span class="nav-badge"><?= count($appFeedback) ?></span></h2></section>
      <section class="reviews-cards-stack">
        <?php if (empty($appFeedback)): ?><div class="content-box" style="padding:20px;color:var(--secondary-text)">No app feedback yet.</div><?php endif; ?>
        <?php foreach ($appFeedback as $feedback): ?>
          <article class="review-card-item"><div class="review-score-block"><div class="star-rating-icons"><?= str_repeat('&#9733;', (int)$feedback['rating']) ?></div><div class="score-num"><?= (int)$feedback['rating'] ?>/5</div></div><div class="review-body-section"><div class="review-parties-header"><span class="party-name"><?= htmlspecialchars((string)$feedback['userName']) ?></span><span class="party-role-tag"><?= htmlspecialchars(ucfirst((string)$feedback['role'])) ?></span></div><p class="review-quote-text"><?= htmlspecialchars((string)($feedback['comment'] ?? 'Rating only')) ?></p><div class="review-meta-footer"><?= htmlspecialchars((string)$feedback['createdAt']) ?></div></div></article>
        <?php endforeach; ?>
      </section>

      <section class="reviews-cards-stack">
        <?php if (empty($reviews)): ?>
          <div class="content-box" style="text-align: center; padding: 36px; color: var(--secondary-text);">
            No reviews or reports found yet.
          </div>
        <?php endif; ?>

        <?php foreach ($reviews as $rev): ?>
          <article 
            class="review-card-item <?= $rev['is_flagged'] ? 'flagged' : '' ?>"
            id="review-card-<?= htmlspecialchars($rev['id']) ?>"
            data-flagged="<?= $rev['is_flagged'] ? '1' : '0' ?>"
            data-rating="<?= htmlspecialchars($rev['rating']) ?>"
          >
            <div class="review-score-block">
              <div class="star-rating-icons <?= $rev['is_flagged'] ? 'red' : '' ?>">
                <?php for ($i = 1; $i <= 5; $i++): ?>
                  <?= $i <= $rev['stars'] ? '&#9733;' : '&#9734;' ?>
                <?php endfor; ?>
              </div>
              <div class="score-num <?= $rev['is_flagged'] ? 'red' : '' ?>"><?= htmlspecialchars($rev['rating']) ?></div>
              <div class="score-type-label <?= $rev['is_flagged'] ? 'red' : '' ?>"><?= htmlspecialchars($rev['rating_type']) ?></div>
            </div>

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
                  <span><?= htmlspecialchars($rev['flag_title']) ?></span>
                </div>
              <?php endif; ?>

              <p class="review-quote-text">&ldquo;<?= htmlspecialchars($rev['review_text']) ?>&rdquo;</p>

              <div class="review-meta-footer">
                <span class="meta-footer-item">
                  <span><?= htmlspecialchars($rev['time_location']) ?></span>
                </span>

                <?php if (!empty($rev['alert_info'])): ?>
                  <span class="meta-footer-item alert">
                    <span><?= htmlspecialchars($rev['alert_info']) ?></span>
                  </span>
                <?php endif; ?>
              </div>
            </div>

            <div class="review-actions-column">
              <?php if ($rev['is_flagged']): ?>
                <button 
                  type="button" 
                  class="btn-open-investigation"
                  onclick="openChatInvestigation('<?= htmlspecialchars($rev['id']) ?>', <?= htmlspecialchars(json_encode($rev['author_name']), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($rev['target_name']), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($rev['flag_title']), ENT_QUOTES, "UTF-8") ?>)"
                >
                  <span>Inspect Chat</span>
                </button>

                <button 
                  type="button" 
                  class="btn-remove-abuse"
                  onclick="hideReviewAction('<?= htmlspecialchars($rev['id']) ?>')"
                >
                  <span>Hide Review</span>
                </button>

                <button 
                  type="button" 
                  class="btn-eq-outline"
                  onclick="approveReviewAction('<?= htmlspecialchars($rev['id']) ?>')"
                >
                  <span>&check;</span> Keep
                </button>
              <?php else: ?>
                <button 
                  type="button" 
                  class="btn-eq-approve"
                  onclick="approveReviewAction('<?= htmlspecialchars($rev['id']) ?>')"
                >
                  <span>&check;</span> Approve
                </button>

                <button 
                  type="button" 
                  class="btn-eq-outline"
                  onclick="hideReviewAction('<?= htmlspecialchars($rev['id']) ?>')"
                >
                  <span>Hide</span>
                </button>
              <?php endif; ?>
            </div>
          </article>
        <?php endforeach; ?>
      </section>
    </main>
  </div>
</div>

<!-- Chat Investigation Modal -->
<div class="modal-overlay" id="chat-investigation-modal">
  <div class="modal-card" style="max-width: 680px;">
    <div class="modal-header">
      <div>
        <h3 class="modal-title">Job Chat Log &bull; <span id="modal-chat-job-id">#JOB-098</span></h3>
        <p style="font-size: 11.5px; color: var(--muted-text); margin-top: 2px;">
          Between <strong id="modal-chat-customer">Customer</strong> and <strong id="modal-chat-provider">Provider</strong>
        </p>
      </div>
      <button class="modal-close-btn" onclick="document.getElementById('chat-investigation-modal').classList.remove('active');">&times;</button>
    </div>
    <div class="modal-body">
      <div style="background:#FFF5F5; border:1px solid #FECACA; border-radius:8px; padding:10px 14px; margin-bottom:14px; font-size:12.5px; color:#DC2626;">
        <strong>Flag Reason:</strong> <span id="modal-chat-reason">Reported message</span>
      </div>

      <div class="chat-investigation-box" id="modal-chat-messages">
        <p style="font-size: 13px; color: var(--secondary-text); padding: 12px;">Loading chat messages...</p>
      </div>

      <div style="display:flex; justify-content:flex-end; gap:10px; margin-top: 14px;">
        <button class="filter-pill-btn" onclick="document.getElementById('chat-investigation-modal').classList.remove('active');" style="padding:7px 14px; border:1px solid var(--border-color);">Close</button>
        <button class="btn-action-remove-solid" onclick="penalizeProvider(document.getElementById('modal-chat-job-id').textContent);">Penalize Provider</button>
      </div>
    </div>
  </div>
</div>

<div class="toast-container" id="toast-container"></div>
<script>
async function updateComplaint(id, status) {
  const note = prompt('Optional note for the case record:') || '';
  const form = new URLSearchParams({ action: 'complaint_action', id: String(id), status, note });
  const response = await fetch('../api/actions.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]').content }, body: form });
  const result = await response.json();
  alert(result.message || 'Complaint updated.');
  if (result.success) location.reload();
}
</script>
<script src="../assets/js/admin.js"></script>
</body>
</html>
