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
    $csrfToken = (string)($_POST['csrf_token'] ?? '');
    if (!verifyCsrfToken($csrfToken)) {
        $error = 'Invalid security token. Please refresh the page and try again.';
    } else {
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
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta name="csrf-token" content="<?= htmlspecialchars(csrfToken(), ENT_QUOTES) ?>">
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin Sign In &bull; <?= htmlspecialchars(APP_NAME) ?></title>
  <link rel="icon" type="image/png" href="assets/img/favicon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      min-height: 100vh;
      display: flex;
      background: #FFFFFF;
      color: #0F172A;
    }

    /* Left Panel - Brand & Illustration */
    .login-left {
      position: relative;
      width: 50%;
      min-height: 100vh;
      background-color: #061A4D;
      background-image: url('assets/images/admin-login-illustration.png');
      background-size: cover;
      background-position: center;
      background-repeat: no-repeat;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 44px 48px;
      color: #FFFFFF;
      overflow: hidden;
    }

    .login-left::before {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(
        180deg,
        rgba(6, 26, 77, 0.55) 0%,
        rgba(6, 26, 77, 0.15) 45%,
        rgba(6, 26, 77, 0.78) 100%
      );
      pointer-events: none;
    }

    .left-top,
    .left-bottom {
      position: relative;
      z-index: 1;
    }

    .left-brand-label {
      font-size: 16px;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: #FFFFFF;
    }

    .left-brand-label span {
      font-weight: 400;
      opacity: 0.75;
      margin: 0 6px;
    }

    .left-bottom h1 {
      font-size: clamp(28px, 3vw, 38px);
      font-weight: 800;
      line-height: 1.18;
      letter-spacing: -0.02em;
      margin-bottom: 12px;
    }

    .left-bottom p {
      font-size: 15px;
      color: rgba(255, 255, 255, 0.8);
      font-weight: 400;
    }

    /* Right Panel - Login Form */
    .login-right {
      width: 50%;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      padding: 40px 48px;
      background: #FFFFFF;
    }

    .form-wrapper {
      width: 100%;
      max-width: 390px;
      margin: auto 0;
    }

    .right-logo {
      margin-bottom: 32px;
    }

    .right-logo img {
      height: 44px;
      width: auto;
      display: block;
    }

    .form-header {
      margin-bottom: 28px;
    }

    .form-header h2 {
      font-size: 28px;
      font-weight: 800;
      color: #0F172A;
      letter-spacing: -0.02em;
      margin-bottom: 8px;
    }

    .form-header p {
      font-size: 14.5px;
      color: #64748B;
    }

    .login-error {
      background: #FEF2F2;
      border: 1px solid #FECACA;
      color: #B91C1C;
      padding: 11px 14px;
      border-radius: 8px;
      font-size: 13.5px;
      margin-bottom: 20px;
    }

    .form-group {
      margin-bottom: 20px;
    }

    .form-group label {
      display: block;
      font-size: 13.5px;
      font-weight: 600;
      color: #1E293B;
      margin-bottom: 8px;
    }

    .input-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }

    .form-group input {
      width: 100%;
      padding: 12px 14px;
      border: 1px solid #CBD5E1;
      border-radius: 8px;
      font-size: 14.5px;
      font-family: inherit;
      color: #0F172A;
      background: #FFFFFF;
      outline: none;
      transition: border-color 0.2s, box-shadow 0.2s;
    }

    .form-group input::placeholder {
      color: #94A3B8;
    }

    .form-group input:focus {
      border-color: #0252C2;
      box-shadow: 0 0 0 3px rgba(2, 82, 194, 0.14);
    }

    .input-wrap input[type="password"],
    .input-wrap input[type="text"] {
      padding-right: 44px;
    }

    .toggle-password {
      position: absolute;
      right: 12px;
      background: none;
      border: none;
      cursor: pointer;
      color: #0252C2;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 4px;
    }

    .toggle-password:hover {
      opacity: 0.75;
    }

    .login-submit {
      width: 100%;
      padding: 13px 16px;
      margin-top: 8px;
      border: none;
      border-radius: 8px;
      background: #0252C2;
      color: #FFFFFF;
      font-size: 15px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      transition: background 0.2s, transform 0.1s;
    }

    .login-submit:hover {
      background: #01419A;
    }

    .login-submit:active {
      transform: translateY(1px);
    }

    .auth-note {
      text-align: center;
      font-size: 12.5px;
      color: #64748B;
      margin-top: 16px;
    }

    .right-footer {
      font-size: 12.5px;
      color: #64748B;
      text-align: center;
    }

    /* Responsive */
    @media (max-width: 900px) {
      .login-left {
        display: none;
      }
      .login-right {
        width: 100%;
        padding: 32px 24px;
      }
    }
  </style>
</head>
<body>
  <!-- Left Brand Panel -->
  <div class="login-left">
    <div class="left-top">
      <div class="left-brand-label">
        WadaLink <span>/</span> Administration
      </div>
    </div>

    <div class="left-bottom">
      <h1>One platform.<br>Intelligent operations.</h1>
      <p>Marketplace management and AI governance.</p>
    </div>
  </div>

  <!-- Right Form Panel -->
  <div class="login-right">
    <div class="form-wrapper">
      <div class="right-logo">
        <img src="assets/images/WadaLink_Logo.png" alt="WadaLink Logo">
      </div>

      <div class="form-header">
        <h2>Welcome back</h2>
        <p>Sign in to your administrator account.</p>
      </div>

      <?php if ($error !== ''): ?>
        <div class="login-error"><?= htmlspecialchars($error) ?></div>
      <?php endif; ?>

      <form method="POST" action="login.php">
        <input type="hidden" name="csrf_token" value="<?= htmlspecialchars(getCsrfToken(), ENT_QUOTES, 'UTF-8') ?>">
        <div class="form-group">
          <label for="email">Email address</label>
          <input
            id="email"
            name="email"
            type="email"
            value="<?= htmlspecialchars($email) ?>"
            placeholder="admin@example.com"
            required
            autofocus
          >
        </div>

        <div class="form-group">
          <label for="password">Password</label>
          <div class="input-wrap">
            <input
              id="password"
              name="password"
              type="password"
              placeholder="Enter your password"
              required
            >
            <button type="button" class="toggle-password" id="togglePassword" aria-label="Toggle password visibility">
              <svg id="eyeIcon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
            </button>
          </div>
        </div>

        <button type="submit" class="login-submit">Sign in</button>
        <p class="auth-note">Authorized administrators only</p>
      </form>
    </div>

    <div class="right-footer">
      WadaLink &bull; Administration
    </div>
  </div>

  <script>
    const toggleBtn = document.getElementById('togglePassword');
    const passwordInput = document.getElementById('password');
    const eyeIcon = document.getElementById('eyeIcon');

    toggleBtn.addEventListener('click', () => {
      const isPassword = passwordInput.type === 'password';
      passwordInput.type = isPassword ? 'text' : 'password';
      eyeIcon.innerHTML = isPassword
        ? '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line>'
        : '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle>';
    });
  </script>
</body>
</html>