<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';

$adminName = htmlspecialchars(ADMIN_NAME, ENT_QUOTES, 'UTF-8');

?>
<header class="topbar">
  <!-- Search Field -->
  <div class="search-container">
    <div class="search-icon">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="11" cy="11" r="8"></circle>
        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
      </svg>
    </div>
    <input 
      type="text" 
      class="search-input" 
      placeholder="Search providers, jobs, equipment..."
      autocomplete="off"
    >
  </div>

  <!-- Minimal Topbar Right -->
  <div class="topbar-actions">
    <div class="status-pill" title="Logged in as <?= $adminName ?>">
      <span class="status-dot"></span>
      <span><?= $adminName ?></span>
    </div>
  </div>
</header>