<?php
declare(strict_types=1);
require_once __DIR__ . '/includes/config.php';
requireAdminAuth();
$currentPage = 'ai';
$sections = ['overview' => 'AI Overview', 'reviews' => 'Classification Reviews', 'unmatched' => 'Unmatched Requests', 'categories' => 'Category Management', 'training' => 'Training Data', 'models' => 'Model Management'];
$section = (string)($_GET['section'] ?? 'overview');
if (!isset($sections[$section])) $section = 'overview';
function aiEscape($value): string { return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function aiJson($value): string { return aiEscape(json_encode($value, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE)); }
$message = '';
$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    requireCsrf();
    $action = (string)($_POST['action'] ?? '');
    $id = max(0, (int)($_POST['id'] ?? 0));
    $path = null;
    $body = [];
    switch ($action) {
        case 'approve': case 'reject':
            $path = "/admin/ai/review-queue/$id/$action";
            $body = ['category' => (string)($_POST['category'] ?? ''), 'reason' => (string)($_POST['reason'] ?? '')]; break;
        case 'assign': case 'close':
            $path = "/admin/ai/unmatched-requests/$id/review";
            $body = ['decision' => $action, 'categoryId' => (int)($_POST['categoryId'] ?? 0) ?: null]; break;
        case 'proposal-approve': case 'proposal-reject':
            $decision = $action === 'proposal-approve' ? 'approve' : 'reject';
            $path = "/admin/ai/category-proposals/$id/$decision"; break;
        case 'propose':
            $path = '/admin/ai/category-proposals';
            $body = ['name' => (string)($_POST['name'] ?? ''), 'description' => (string)($_POST['description'] ?? '')]; break;
        case 'category-status':
            $path = "/admin/ai/categories/$id/status"; $body = ['active' => ($_POST['active'] ?? '') === '1']; break;
        case 'import-subcategories': $path = '/admin/ai/categories/import-subcategories'; break;
        case 'train': $path = '/admin/ai/models/train'; break;
        case 'specialization':
            $path = "/admin/ai/specializations/$id"; $body = ['subcategoryId' => (int)($_POST['subcategoryId'] ?? 0), 'enabled' => ($_POST['enabled'] ?? '1') === '1']; break;
        case 'promote': case 'rollback': $path = "/admin/ai/models/$id/$action"; break;
    }
    if ($path !== null) {
        $result = wedalink_api('POST', $path, $body);
        if ($result['status'] >= 200 && $result['status'] < 300) {
            $message = $action === 'train' ? 'Training queued. A backend worker must finish before a candidate is available.' : 'Backend confirmed the action.';
            $_SESSION['ai_notice'] = $message;
            header('Location: ai.php?section=' . rawurlencode($section)); exit;
        } else {
            $error = is_string($result['data']['detail'] ?? null) ? $result['data']['detail'] : 'The backend could not complete the action.';
        }
    } else $error = 'Unknown action.';
}
$message = (string)($_SESSION['ai_notice'] ?? $message);
unset($_SESSION['ai_notice']);
if (isset($_GET['export'])) {
    $result = wedalink_api('GET', '/admin/ai/approved-export', null, true);
    if ($result['status'] === 200) {
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="approved-training.csv"');
        echo $result['raw']; exit;
    }
    $error = 'Export unavailable. Please try again.';
}
function aiFetch(string $path): array {
    global $error;
    $result = wedalink_api('GET', $path);
    if ($result['status'] !== 200) { $error = 'Backend data unavailable. No metrics or records are being substituted.'; return []; }
    return $result['data'];
}
function aiHidden(string $action, int $id = 0): void {
    echo '<input type="hidden" name="csrf_token" value="' . aiEscape(csrfToken()) . '"><input type="hidden" name="action" value="' . aiEscape($action) . '"><input type="hidden" name="id" value="' . $id . '">';
}
$categoryRows = in_array($section, ['reviews', 'unmatched', 'categories'], true) ? aiFetch('/admin/ai/categories') : [];
$offset = max(0, (int)($_GET['offset'] ?? 0));
$search = substr((string)($_GET['search'] ?? ''), 0, 200);
$status = (string)($_GET['status'] ?? ($section === 'reviews' ? 'pending' : 'approved'));
if (!in_array($status, ['pending', 'approved', 'rejected', 'all'], true)) $status = 'pending';
$data = match ($section) {
    'overview' => aiFetch('/admin/ai/overview'),
    'reviews', 'training' => aiFetch('/admin/ai/training-data?' . http_build_query(['status' => $status, 'search' => $search, 'offset' => $offset, 'limit' => 25])),
    'unmatched' => aiFetch('/admin/ai/unmatched-requests'),
    'categories' => aiFetch('/admin/ai/category-proposals'),
    'models' => aiFetch('/admin/ai/models'),
};
$stats = $section === 'overview' ? aiFetch('/admin/ai/stats') : [];
$dataset = $section === 'training' ? aiFetch('/admin/ai/dataset') : [];
require __DIR__ . '/includes/header.php';
require __DIR__ . '/includes/sidebar.php';
?>
<div class="main-wrapper">
<?php require __DIR__ . '/includes/topbar.php'; ?>
<main class="page-content ai-management">
  <div class="page-header-row"><div class="header-title-group"><h1><?= aiEscape($sections[$section]) ?></h1><p>Review service intelligence and manage verified training data.</p></div></div>
  <nav class="ai-tabs" aria-label="AI management sections">
    <?php foreach ($sections as $key => $label): ?><a class="<?= $key === $section ? 'active' : '' ?>" href="ai.php?section=<?= aiEscape($key) ?>" <?= $key === $section ? 'aria-current="page"' : '' ?>><?= aiEscape($label) ?></a><?php endforeach; ?>
  </nav>
  <?php if ($error): ?><p role="alert" class="ai-notice"><?= aiEscape($error) ?></p><?php endif; ?>
  <?php if ($message): ?><p role="status" class="ai-notice"><?= aiEscape($message) ?></p><?php endif; ?>
  <?php if ($section === 'overview' && $data): ?>
    <section class="metric-cards-grid">
    <?php foreach (['Total classifications' => $data['totalClassifications'], 'Successful classifications' => $data['successfulClassifications'], 'Pending reviews' => $stats['pendingReviews'] ?? null, 'Unmatched requests' => $stats['pendingUnmatchedRequests'] ?? null, 'Mean latency (ms)' => $data['meanLatencyMs'], 'P95 latency (ms)' => $data['p95LatencyMs']] as $label => $value): ?>
      <article class="metric-card"><div class="metric-value"><?= $value === null ? 'Unavailable' : aiEscape(is_float($value) ? round($value, 2) : $value) ?></div><div class="metric-title"><?= aiEscape($label) ?></div></article>
    <?php endforeach; ?></section>
    <section class="ai-card"><h2>Classification sources</h2><?php foreach ($data['layerRates'] ?? [] as $label => $value): ?><p><?= aiEscape(ucfirst($label)) ?>: <?= $value === null ? 'No observations' : aiEscape(round($value * 100, 1)) . '%' ?></p><?php endforeach; ?><p>Latency sample: <?= (int)($data['latencySampleSize'] ?? 0) ?> timed records from the latest 1,000 classifications.</p></section>
    <section class="ai-card"><h2>Runtime health</h2><dl><?php foreach ($data['health'] ?? [] as $label => $value): ?><dt><?= aiEscape($label) ?></dt><dd><?= aiEscape(is_bool($value) ? ($value ? 'Yes' : 'No') : ($value ?? 'Unavailable')) ?></dd><?php endforeach; ?></dl><p>LLM configuration does not confirm live API availability.</p></section>
  <?php elseif (in_array($section, ['reviews', 'training'], true)): ?>
    <form method="get" class="ai-toolbar"><input type="hidden" name="section" value="<?= aiEscape($section) ?>"><label>Search <input name="search" value="<?= aiEscape($search) ?>"></label><label>Status <select name="status"><?php foreach (['pending', 'approved', 'rejected', 'all'] as $option): ?><option <?= $option === $status ? 'selected' : '' ?>><?= aiEscape($option) ?></option><?php endforeach; ?></select></label><button class="btn-primary-action">Filter</button></form>
    <?php if ($section === 'training'): ?><section class="ai-card"><h2>Dataset statistics</h2><pre><?= aiJson($dataset) ?></pre><a href="ai.php?section=training&amp;export=1">Export approved anonymized records</a></section><?php endif; ?>
    <?php foreach ($data['items'] ?? [] as $row): ?><article class="ai-card"><h2>Request #<?= (int)$row['requestId'] ?> · <?= aiEscape($row['category']) ?></h2><p><?= aiEscape($row['text']) ?></p><p>Status: <?= aiEscape($row['status']) ?> · Reviewer: <?= aiEscape($row['reviewedBy'] ?? 'Pending') ?></p><details><summary>Original prediction and confidence</summary><pre><?= aiJson($row['originalPrediction']) ?></pre></details>
      <?php if ($row['status'] === 'pending'): ?><form method="post" class="ai-toolbar"><?php aiHidden('approve', (int)$row['id']); ?><label>Reviewed category <select name="category"><?php foreach ($categoryRows as $category): if (!$category['active']) continue; ?><option value="<?= aiEscape($category['name']) ?>" <?= $category['name'] === $row['category'] ? 'selected' : '' ?>><?= aiEscape($category['name']) ?></option><?php endforeach; ?><option value="other">Unsupported (other)</option></select></label><label>Review reason <input name="reason" maxlength="500"></label><button class="btn-primary-action">Approve reviewed label</button><button name="action" value="reject">Reject</button></form><?php endif; ?>
    </article><?php endforeach; ?>
    <p><?= (int)($data['total'] ?? 0) ?> records</p><nav class="ai-tabs" aria-label="Pagination"><?php if ($offset > 0): ?><a href="?<?= aiEscape(http_build_query(['section' => $section, 'status' => $status, 'search' => $search, 'offset' => max(0, $offset - 25)])) ?>">Previous</a><?php endif; ?><?php if ($offset + 25 < ($data['total'] ?? 0)): ?><a href="?<?= aiEscape(http_build_query(['section' => $section, 'status' => $status, 'search' => $search, 'offset' => $offset + 25])) ?>">Next</a><?php endif; ?></nav>
  <?php elseif ($section === 'unmatched'): ?>
    <?php foreach ($data as $row): ?><article class="ai-card"><h2>Request #<?= (int)$row['requestId'] ?></h2><p><?= aiEscape($row['text']) ?></p><p><?= aiEscape($row['reason']) ?></p><form method="post" class="ai-toolbar"><?php aiHidden('assign', (int)$row['id']); ?><label>Category <select name="categoryId"><?php foreach ($categoryRows as $category): if (!$category['active']) continue; ?><option value="<?= (int)$category['id'] ?>"><?= aiEscape($category['name']) ?></option><?php endforeach; ?></select></label><button class="btn-primary-action">Assign and notify customer</button><button name="action" value="close">Close and notify customer</button></form></article><?php endforeach; ?>
  <?php elseif ($section === 'categories'): ?>
    <section class="ai-card"><h2>Provider specialization</h2><form method="post" class="ai-toolbar"><?php aiHidden('specialization'); ?><label>Provider ID <input name="id" type="number" required min="1"></label><label>Specialization <select name="subcategoryId"><?php foreach ($categoryRows as $category): if (!$category['parentId'] || !$category['active']) continue; ?><option value="<?= (int)$category['id'] ?>"><?= aiEscape($category['name']) ?></option><?php endforeach; ?></select></label><label>Action <select name="enabled"><option value="1">Add</option><option value="0">Remove</option></select></label><button>Save specialization</button></form><p>The provider must already have the approved parent service category.</p></section>
    <section class="ai-card"><h2>Existing categories and specializations</h2><?php foreach ($categoryRows as $category): ?><form method="post" class="ai-toolbar"><?php aiHidden('category-status', (int)$category['id']); ?><span><?= aiEscape($category['name']) ?> <?= $category['parentId'] ? '(parent #' . (int)$category['parentId'] . ')' : '' ?></span><input type="hidden" name="active" value="<?= $category['active'] ? '0' : '1' ?>"><button><?= $category['active'] ? 'Deactivate' : 'Activate' ?></button></form><?php endforeach; ?><form method="post"><?php aiHidden('import-subcategories'); ?><button class="btn-primary-action">Approve import of existing dataset subcategories</button></form><p>Conflicting names are retained for review. Existing requests and providers remain linked.</p></section>
    <section class="ai-card"><h2>Category proposals</h2><form method="post" class="ai-toolbar"><?php aiHidden('propose'); ?><label>Name <input name="name" required minlength="2" maxlength="100"></label><label>Description <input name="description"></label><button>Submit proposal</button></form><?php foreach ($data as $row): ?><form method="post" class="ai-toolbar"><?php aiHidden('proposal-approve', (int)$row['id']); ?><span><?= aiEscape($row['name']) ?> · <?= aiEscape($row['status']) ?></span><?php if ($row['status'] === 'pending'): ?><button>Approve</button><button name="action" value="proposal-reject">Reject</button><?php endif; ?></form><?php endforeach; ?></section>
  <?php elseif ($section === 'models'): ?>
    <section class="ai-card"><h2>Active runtime</h2><pre><?= aiJson($data['health'] ?? []) ?></pre><form method="post"><?php aiHidden('train'); ?><button class="btn-primary-action">Queue candidate training</button></form><p>Training runs in the backend worker. Generated internal evaluation data cannot authorize deployment.</p></section>
    <?php foreach ($data['jobs'] ?? [] as $job): ?><article class="ai-card"><h2>Job #<?= (int)$job['id'] ?> · <?= aiEscape($job['status']) ?></h2><p>Requested by #<?= (int)$job['requestedBy'] ?> · <?= aiEscape($job['createdAt']) ?></p><?php if ($job['error']): ?><p role="alert"><?= aiEscape($job['error']) ?></p><?php endif; ?><details><summary>Evaluation report</summary><pre><?= aiJson($job['report']) ?></pre></details><?php if ($job['status'] === 'candidate' && ($job['report']['eligible'] ?? false)): ?><form method="post"><?php aiHidden('promote', (int)$job['id']); ?><button>Approve deployment</button></form><?php endif; ?><?php if ($job['status'] === 'active'): ?><form method="post"><?php aiHidden('rollback', (int)$job['id']); ?><button>Roll back this deployment</button></form><?php endif; ?></article><?php endforeach; ?>
  <?php endif; ?>
  <?php if ($section !== 'overview'): ?><details class="ai-card"><summary>Recent AI review history</summary><pre><?= aiJson(aiFetch('/admin/ai/history')) ?></pre></details><?php endif; ?>
</main></div>
<?php require __DIR__ . '/includes/footer.php'; ?>
