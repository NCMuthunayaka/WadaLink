<?php
/**
 * WedaLink Control Center - Manage Administrators
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/config.php';
requireAdminAuth();

$currentPage = 'admins';
$pendingCount = getPendingProvidersCount();

$successMsg = '';
$errorMsg = '';
$openModalOnLoad = false;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $fullName = trim((string)($_POST['full_name'] ?? ''));
    $email = trim((string)($_POST['email'] ?? ''));
    $phone = trim((string)($_POST['phone'] ?? ''));
    $password = (string)($_POST['password'] ?? '');
    $confirmPassword = (string)($_POST['confirm_password'] ?? '');

    if ($fullName === '' || $email === '' || $password === '') {
        $errorMsg = 'Full name, email, and password are required.';
        $openModalOnLoad = true;
    } elseif (strlen($password) < 6) {
        $errorMsg = 'Password must be at least 6 characters long.';
        $openModalOnLoad = true;
    } elseif ($password !== $confirmPassword) {
        $errorMsg = 'Passwords do not match.';
        $openModalOnLoad = true;
    } else {
        $payload = [
            'full_name' => $fullName,
            'email' => $email,
            'password' => $password,
            'phone' => $phone !== '' ? $phone : null,
        ];
        $res = wedalink_api('POST', '/admin/admins', $payload);
        if ($res['status'] === 201 || $res['status'] === 200) {
            $successMsg = "Admin account for \"{$fullName}\" created successfully.";
        } else {
            $detail = $res['data']['detail'] ?? 'Failed to create admin account.';
            $errorMsg = is_string($detail) ? $detail : 'Failed to create admin account.';
            $openModalOnLoad = true;
        }
    }
}

$adminsRes = wedalink_api('GET', '/admin/admins');
$admins = ($adminsRes['status'] === 200 && is_array($adminsRes['data'])) ? $adminsRes['data'] : [];

$adminUser = $_SESSION['admin_user'] ?? [];
$adminDisplayName = htmlspecialchars((string)($adminUser['name'] ?? ADMIN_NAME), ENT_QUOTES, 'UTF-8');
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Manage Admins &bull; <?= htmlspecialchars(APP_NAME) ?></title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../assets/css/admin.css">
  <style>
    .pw-input-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }
    .pw-input-wrap input {
      padding-right: 42px !important;
    }
    .pw-toggle-btn {
      position: absolute;
      right: 10px;
      background: none;
      border: none;
      cursor: pointer;
      color: #64748B;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 4px;
    }
    .pw-toggle-btn:hover {
      color: #0252C2;
    }
  </style>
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
      <a href="manage-admins.php" class="nav-link active">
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
      <div class="page-header-row" style="align-items: flex-start;">
        <div class="header-title-group">
          <h1>Manage Administrators</h1>
          <p>Create new administrator accounts and view existing admins.</p>
        </div>
        <div style="display:flex; flex-direction:column; align-items:flex-end; gap:12px;">
          <div class="header-stats-cluster">
            <div class="header-stat-item" style="text-align:right;">
              <span class="header-stat-label">TOTAL ADMINS</span>
              <span class="header-stat-value"><?= count($admins) ?></span>
            </div>
          </div>
          <button type="button" class="btn-primary-action" onclick="openCreateAdminModal()" style="padding: 10px 18px; font-size: 13.5px; cursor:pointer;">
            <span>+ Create New Admin</span>
          </button>
        </div>
      </div>

      <?php if ($successMsg !== ''): ?>
        <div style="background:#ECFDF5; border:1px solid #A7F3D0; color:#065F46; padding:12px 16px; border-radius:8px; margin-bottom:20px; font-size:13.5px; font-weight:500;">
          &#10003; <?= htmlspecialchars($successMsg) ?>
        </div>
      <?php endif; ?>

      <!-- Full-Width Existing Admins Table -->
      <section class="table-card-container" style="width: 100%;">
        <div class="table-toolbar-row">
          <div style="display:flex; align-items:center; gap:10px;">
            <h2 class="box-title" style="font-size: 15.5px;">Existing Administrators</h2>
            <span class="service-tab-badge" style="background:#EBF3FF; color:var(--primary-blue); font-weight:700;"><?= count($admins) ?> Total</span>
          </div>
        </div>
        <div class="table-responsive">
          <table class="approvals-data-table">
            <thead>
              <tr>
                <th>ADMIN</th>
                <th>EMAIL</th>
                <th>PHONE</th>
                <th>STATUS</th>
                <th>CREATED</th>
              </tr>
            </thead>
            <tbody>
              <?php if (empty($admins)): ?>
                <tr>
                  <td colspan="5" style="text-align:center; padding:24px; color:var(--secondary-text);">No administrators found.</td>
                </tr>
              <?php endif; ?>
              <?php foreach ($admins as $adm): ?>
                <tr>
                  <td>
                    <div class="table-provider-col">
                      <div class="avatar-initials-badge blue"><?= htmlspecialchars((string)$adm['initials']) ?></div>
                      <div class="table-provider-info">
                        <span class="table-provider-name"><?= htmlspecialchars((string)$adm['fullName']) ?></span>
                        <span class="table-provider-nic">ID #<?= (int)$adm['userId'] ?></span>
                      </div>
                    </div>
                  </td>
                  <td><?= htmlspecialchars((string)$adm['email']) ?></td>
                  <td><?= htmlspecialchars((string)($adm['phone'] ?: '—')) ?></td>
                  <td>
                    <span class="table-status-pill <?= $adm['status'] === 'active' ? 'approved' : 'pending' ?>">
                      <?= ucfirst(htmlspecialchars((string)$adm['status'])) ?>
                    </span>
                  </td>
                  <td><?= !empty($adm['createdAt']) ? date('d M Y', strtotime((string)$adm['createdAt'])) : '—' ?></td>
                </tr>
              <?php endforeach; ?>
            </tbody>
          </table>
        </div>
      </section>
    </main>
  </div>
</div>

<!-- Create Admin Popup Modal -->
<div class="modal-overlay <?= $openModalOnLoad ? 'active' : '' ?>" id="create-admin-modal">
  <div class="modal-card" style="max-width: 460px; width: 100%;">
    <div class="modal-header">
      <h3 class="modal-title">Create New Admin</h3>
      <button type="button" class="modal-close-btn" onclick="closeCreateAdminModal()">&times;</button>
    </div>
    <div class="modal-body">
      <?php if ($errorMsg !== ''): ?>
        <div style="background:#FEF2F2; border:1px solid #FECACA; color:#B91C1C; padding:10px 14px; border-radius:8px; margin-bottom:16px; font-size:13px; font-weight:500;">
          &#9888; <?= htmlspecialchars($errorMsg) ?>
        </div>
      <?php endif; ?>

      <form method="POST" action="manage-admins.php" autocomplete="off">
        <div style="margin-bottom: 14px;">
          <label style="display:block; font-size:12.5px; font-weight:600; color:#334155; margin-bottom:6px;">Full Name *</label>
          <input type="text" name="full_name" required placeholder="e.g. Kasun Perera"
                 value="<?= htmlspecialchars((string)($_POST['full_name'] ?? '')) ?>"
                 style="width:100%; box-sizing:border-box; padding:10px 12px; border:1px solid #CBD5E1; border-radius:8px; font-size:13.5px;">
        </div>
        <div style="margin-bottom: 14px;">
          <label style="display:block; font-size:12.5px; font-weight:600; color:#334155; margin-bottom:6px;">Email Address *</label>
          <input type="email" name="email" required placeholder="admin@wadalink.lk"
                 value="<?= htmlspecialchars((string)($_POST['email'] ?? '')) ?>"
                 style="width:100%; box-sizing:border-box; padding:10px 12px; border:1px solid #CBD5E1; border-radius:8px; font-size:13.5px;">
        </div>
        <div style="margin-bottom: 14px;">
          <label style="display:block; font-size:12.5px; font-weight:600; color:#334155; margin-bottom:6px;">Phone Number</label>
          <input type="text" name="phone" placeholder="07X XXX XXXX"
                 value="<?= htmlspecialchars((string)($_POST['phone'] ?? '')) ?>"
                 style="width:100%; box-sizing:border-box; padding:10px 12px; border:1px solid #CBD5E1; border-radius:8px; font-size:13.5px;">
        </div>
        <div style="margin-bottom: 14px;">
          <label style="display:block; font-size:12.5px; font-weight:600; color:#334155; margin-bottom:6px;">Password *</label>
          <div class="pw-input-wrap">
            <input type="password" id="admin-password" name="password" required minlength="6" placeholder="Minimum 6 characters"
                   style="width:100%; box-sizing:border-box; padding:10px 12px; border:1px solid #CBD5E1; border-radius:8px; font-size:13.5px;">
            <button type="button" class="pw-toggle-btn" aria-label="Toggle password visibility" onclick="togglePw('admin-password', this)">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
            </button>
          </div>
        </div>
        <div style="margin-bottom: 20px;">
          <label style="display:block; font-size:12.5px; font-weight:600; color:#334155; margin-bottom:6px;">Confirm Password *</label>
          <div class="pw-input-wrap">
            <input type="password" id="admin-confirm-password" name="confirm_password" required minlength="6" placeholder="Re-enter password"
                   style="width:100%; box-sizing:border-box; padding:10px 12px; border:1px solid #CBD5E1; border-radius:8px; font-size:13.5px;">
            <button type="button" class="pw-toggle-btn" aria-label="Toggle password visibility" onclick="togglePw('admin-confirm-password', this)">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
            </button>
          </div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:10px;">
          <button type="button" class="filter-pill-btn" onclick="closeCreateAdminModal()" style="padding:10px 16px; border:1px solid var(--border-color); cursor:pointer;">Cancel</button>
          <button type="submit" class="btn-primary-action" style="padding:10px 18px; cursor:pointer;">
            <span>+ Create Admin Account</span>
          </button>
        </div>
      </form>
    </div>
  </div>
</div>

<div class="toast-container" id="toast-container"></div>
<script src="../assets/js/admin.js"></script>
<script>
  const createAdminModal = document.getElementById('create-admin-modal');
  function openCreateAdminModal() {
    createAdminModal.classList.add('active');
  }
  function closeCreateAdminModal() {
    createAdminModal.classList.remove('active');
  }
  createAdminModal.addEventListener('click', (e) => {
    if (e.target === createAdminModal) {
      closeCreateAdminModal();
    }
  });

  function togglePw(inputId, btn) {
    const input = document.getElementById(inputId);
    const svg = btn.querySelector('svg');
    const isPassword = input.type === 'password';
    input.type = isPassword ? 'text' : 'password';
    svg.innerHTML = isPassword
      ? '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line>'
      : '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle>';
  }
</script>
</body>
</html>