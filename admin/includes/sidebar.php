<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';
$pendingCount = getPendingProvidersCount();
?>
<aside class="sidebar">
  <div class="brand-section">
    <a href="index.php" style="display: flex; align-items: center; text-decoration: none;">
      <img src="assets/images/WadaLink_Logo.png" alt="WadaLink Logo" style="height: 36px; width: auto; display: block;">
    </a>
  </div>

  <div class="nav-eyebrow">CORE NAVIGATION</div>

  <nav class="sidebar-nav">
    <a href="ai.php" class="nav-link <?= ($currentPage === 'ai') ? 'active' : '' ?>">
      <div class="nav-link-content">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"></path>
          <circle cx="12" cy="12" r="3"></circle>
        </svg>
        <span>AI Management</span>
      </div>
    </a>
    <!-- Overview & Stats -->
    <a href="index.php" class="nav-link <?= ($currentPage === 'overview') ? 'active' : '' ?>">
      <div class="nav-link-content">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="3" width="7" height="7"></rect>
          <rect x="14" y="3" width="7" height="7"></rect>
          <rect x="14" y="14" width="7" height="7"></rect>
          <rect x="3" y="14" width="7" height="7"></rect>
        </svg>
        <span>Overview &amp; Stats</span>
      </div>
    </a>

    <!-- Provider Approvals -->
    <a href="pages/provider-approvals.php" class="nav-link <?= ($currentPage === 'approvals') ? 'active' : '' ?>">
      <div class="nav-link-content">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
          <path d="m9 12 2 2 4-4"></path>
        </svg>
        <span>Provider Approvals</span>
      </div>
      <span class="nav-badge danger" id="nav-pending-badge"><?= $pendingCount ?></span>
    </a>

    <!-- Service Listings -->
    <a href="pages/service-listings.php" class="nav-link <?= ($currentPage === 'listings') ? 'active' : '' ?>">
      <div class="nav-link-content">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
          <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
        </svg>
        <span>Service Listings</span>
      </div>
    </a>

    <!-- Equipment Rentals -->
    <a href="pages/equipment-rentals.php" class="nav-link <?= ($currentPage === 'equipment') ? 'active' : '' ?>">
      <div class="nav-link-content">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
        </svg>
        <span>Equipment Rentals</span>
      </div>
    </a>

    <!-- Reviews & Reports -->
    <a href="pages/reviews-reports.php" class="nav-link <?= ($currentPage === 'reviews') ? 'active' : '' ?>">
      <div class="nav-link-content">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <span>Reviews &amp; Reports</span>
      </div>
    </a>

    <!-- Activity Logs -->
    <a href="pages/activity-logs.php" class="nav-link <?= ($currentPage === 'logs') ? 'active' : '' ?>">
      <div class="nav-link-content">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <polyline points="12 6 12 12 16 14"></polyline>
        </svg>
        <span>Activity Logs</span>
      </div>
    </a>

    <!-- Manage Admins -->
    <a href="pages/manage-admins.php" class="nav-link <?= ($currentPage === 'admins') ? 'active' : '' ?>">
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

  <!-- Sidebar Footer / Admin Identity -->
  <div class="sidebar-footer">
    <div class="user-profile-widget">
      <div class="user-profile-left">
        <div class="user-avatar-circle"><?= htmlspecialchars(ADMIN_INITIALS) ?></div>
        <div class="user-info">
          <span class="user-name"><?= htmlspecialchars(ADMIN_NAME) ?></span>
          <span class="user-role"><?= htmlspecialchars(ADMIN_ROLE) ?></span>
        </div>
      </div>
      <button class="logout-btn" title="Sign out" onclick="signOutAdmin()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
          <polyline points="16 17 21 12 16 7"></polyline>
          <line x1="21" y1="12" x2="9" y2="12"></line>
        </svg>
      </button>
    </div>
  </div>
</aside>