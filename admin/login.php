<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/config.php';

if (!empty($_SESSION['admin_jwt'])) {
    header('Location: index.php');
    exit;
}

$error = '';
$email = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    requireCsrf();
    $email = trim((string)($_POST['email'] ?? ''));
    $password = (string)($_POST['password'] ?? '');

    if ($email === '' || $password === '') {
        $error = 'Please enter both email and password.';
    } else {
        $res = wedalink_api('POST', '/auth/admin/login', [
            'email' => $email,
            'password' => $password,
        ]);

        if ($res['status'] === 200 && !empty($res['data']['access_token'])) {
            session_regenerate_id(true);
            $_SESSION['admin_jwt'] = $res['data']['access_token'];
            $_SESSION['admin_user'] = $res['data']['user'] ?? [];
            header('Location: index.php');
            exit;
        }

        $detail = $res['data']['detail'] ?? null;
        if ($res['status'] === 0) {
            $error = 'Unable to reach FastAPI backend at ' . API_BASE_URL . '.';
        } elseif (is_string($detail) && $detail !== '') {
            $error = $detail;
        } else {
            $error = 'Invalid admin credentials.';
        }
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta name="csrf-token" content="<?= htmlspecialchars(csrfToken(), ENT_QUOTES) ?>">
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin Sign In &bull; <?= htmlspecialchars(APP_NAME) ?></title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="assets/css/admin.css">
  <style>
    body.login-page {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #F8FAFC;
      font-family: 'Inter', sans-serif;
      margin: 0;
      padding: 20px;
    }
    .login-card {
      width: 100%;
      max-width: 420px;
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 16px;
      padding: 32px;
      box-shadow: 0 10px 25px rgba(15, 23, 42, 0.06);
    }
    .login-brand {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 24px;
    }
    .login-brand .brand-logo-icon {
      width: 42px;
      height: 42px;
      border-radius: 10px;
      background: #2563EB;
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .login-brand h1 {
      font-size: 20px;
      font-weight: 800;
      color: #0F172A;
      margin: 0;
    }
    .login-brand p {
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.06em;
      color: #64748B;
      margin: 2px 0 0;
    }
    .form-group {
      margin-bottom: 16px;
    }
    .form-group label {
      display: block;
      font-size: 13px;
      font-weight: 600;
      color: #334155;
      margin-bottom: 6px;
    }
    .form-group input {
      width: 100%;
      box-sizing: border-box;
      padding: 10px 12px;
      border: 1px solid #CBD5E1;
      border-radius: 8px;
      font-size: 14px;
      color: #0F172A;
      outline: none;
    }
    .form-group input:focus {
      border-color: #2563EB;
      box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
    }
    .login-error {
      background: #FEF2F2;
      border: 1px solid #FECACA;
      color: #B91C1C;
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 13px;
      margin-bottom: 16px;
    }
    .login-submit {
      width: 100%;
      padding: 11px 16px;
      border: none;
      border-radius: 8px;
      background: #2563EB;
      color: #FFFFFF;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .login-submit:hover {
      background: #1D4ED8;
    }
  </style>
</head>
<body class="login-page">
  <div class="login-card">
    <div class="login-brand">
      <div class="brand-logo-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="width:20px;height:20px;">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
        </svg>
      </div>
      <div>
        <h1><?= htmlspecialchars(APP_NAME) ?></h1>
        <p><?= htmlspecialchars(APP_TAGLINE) ?></p>
      </div>
    </div>

    <?php if ($error !== ''): ?>
      <div class="login-error"><?= htmlspecialchars($error) ?></div>
    <?php endif; ?>

    <form method="POST" action="login.php">
      <input type="hidden" name="csrf_token" value="<?= htmlspecialchars(csrfToken(), ENT_QUOTES) ?>">
      <div class="form-group">
        <label for="email">Admin Email</label>
        <input id="email" name="email" type="email" value="<?= htmlspecialchars($email) ?>" placeholder="admin@wedalink.lk" required autofocus>
      </div>
      <div class="form-group">
        <label for="password">Password</label>
        <input id="password" name="password" type="password" placeholder="Enter password" required>
      </div>
      <button type="submit" class="login-submit">Sign In to Control Center</button>
    </form>
  </div>
</body>
</html>
