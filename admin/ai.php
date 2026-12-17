<?php
declare(strict_types=1);
require_once __DIR__ . '/includes/config.php';
requireAdminAuth();

$currentPage = 'ai';
$sections = [
    'overview' => 'AI Overview',
    'reviews' => 'Classification Reviews',
    'unmatched' => 'Unsupported & Unmatched',
    'categories' => 'Category Management',
    'training' => 'Feedback & Training Data',
    'models' => 'Model Lifecycle & Health',
];
$section = (string)($_GET['section'] ?? 'overview');
if (!isset($sections[$section])) {
    $section = 'overview';
}

function aiEscape($value): string
{
    return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function aiJson($value): string
{
    return aiEscape(json_encode($value, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE));
}

function aiPct($rate): string
{
    return $rate === null ? 'No observations' : aiEscape((string)round(((float)$rate) * 100, 1)) . '%';
}

$message = '';
$errors = [];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    requireCsrf();
    $action = (string)($_POST['action'] ?? '');
    $id = max(0, (int)($_POST['id'] ?? 0));
    $path = null;
    $body = [];

    switch ($action) {
        case 'approve':
        case 'reject':
            $path = "/admin/ai/review-queue/$id/$action";
            $subId = (int)($_POST['subcategoryId'] ?? 0);
            $body = [
                'category' => (string)($_POST['category'] ?? ''),
                'reason' => (string)($_POST['reason'] ?? ''),
                'subcategoryId' => $subId > 0 ? $subId : null,
            ];
            break;
        case 'resolve-conflict':
            $path = "/admin/ai/review-queue/$id/resolve-conflict";
            $body = [
                'category' => (string)($_POST['category'] ?? ''),
                'reason' => (string)($_POST['reason'] ?? ''),
            ];
            break;
        case 'assign':
        case 'close':
        case 'propose-unmatched':
            $path = "/admin/ai/unmatched-requests/$id/review";
            $decision = $action === 'propose-unmatched' ? 'propose' : $action;
            $body = [
                'decision' => $decision,
                'categoryId' => ((int)($_POST['categoryId'] ?? 0)) ?: null,
                'proposalName' => trim((string)($_POST['proposalName'] ?? '')) ?: null,
                'reason' => trim((string)($_POST['reason'] ?? '')) ?: null,
            ];
            break;
        case 'proposal-approve':
        case 'proposal-reject':
            $decision = $action === 'proposal-approve' ? 'approve' : 'reject';
            $path = "/admin/ai/category-proposals/$id/$decision";
            break;
        case 'propose':
            $path = '/admin/ai/category-proposals';
            $body = [
                'name' => (string)($_POST['name'] ?? ''),
                'description' => (string)($_POST['description'] ?? ''),
            ];
            break;
        case 'category-status':
            $path = "/admin/ai/categories/$id/status";
            $body = ['active' => ($_POST['active'] ?? '') === '1'];
            break;
        case 'import-subcategories':
            $path = '/admin/ai/categories/import-subcategories';
            break;
        case 'specialization':
            $path = "/admin/ai/specializations/$id";
            $body = [
                'subcategoryId' => (int)($_POST['subcategoryId'] ?? 0),
                'enabled' => ($_POST['enabled'] ?? '1') === '1',
            ];
            break;
        case 'train':
            $path = '/admin/ai/models/train';
            break;
        case 'promote':
        case 'rollback':
            $path = "/admin/ai/models/$id/$action";
            break;
        case 'probe-llm':
            $path = '/admin/ai/health/probe-llm';
            break;
    }

    if ($path !== null) {
        $result = wedalink_api('POST', $path, $body);
        if ($result['status'] >= 200 && $result['status'] < 300) {
            if ($action === 'train') {
                $message = 'Training queued. A backend worker must finish before a candidate is available.';
            } elseif ($action === 'import-subcategories') {
                $added = (int)($result['data']['added'] ?? 0);
                $conflicts = $result['data']['conflictsRequireReview'] ?? [];
                $message = "Imported {$added} subcategories." . ($conflicts ? ' Conflicts retained for review: ' . implode(', ', $conflicts) : '');
            } elseif ($action === 'probe-llm') {
                $ok = !empty($result['data']['ok']);
                $message = $ok ? 'Live Groq probe succeeded.' : ('Groq probe did not succeed: ' . (string)($result['data']['reason'] ?? 'Unavailable'));
            } else {
                $message = 'Backend confirmed the action.';
            }
            $_SESSION['ai_notice'] = $message;
            header('Location: ai.php?section=' . rawurlencode($section));
            exit;
        }
        $errors[] = is_string($result['data']['detail'] ?? null)
            ? $result['data']['detail']
            : 'The backend could not complete the action.';
    } else {
        $errors[] = 'Unknown action.';
    }
}

$message = (string)($_SESSION['ai_notice'] ?? $message);
unset($_SESSION['ai_notice']);

if (isset($_GET['export'])) {
    $result = wedalink_api('GET', '/admin/ai/approved-export', null, true);
    if ($result['status'] === 200) {
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="approved-training.csv"');
        echo $result['raw'];
        exit;
    }
    $detail = is_array($result['data'] ?? null) ? ($result['data']['detail'] ?? null) : null;
    $errors[] = is_string($detail) && $detail !== '' ? $detail : 'Export unavailable. Resolve any conflicts and try again.';
}

function aiFetch(string $path): array
{
    global $errors;
    $result = wedalink_api('GET', $path);
    if ($result['status'] !== 200) {
        $errors[] = 'Backend data unavailable for ' . $path . '. No metrics or records are being substituted.';
        return [];
    }
    return is_array($result['data']) ? $result['data'] : [];
}

function aiHidden(string $action, int $id = 0): void
{
    echo '<input type="hidden" name="csrf_token" value="' . aiEscape(csrfToken()) . '">'
        . '<input type="hidden" name="action" value="' . aiEscape($action) . '">'
        . '<input type="hidden" name="id" value="' . $id . '">';
}

$categoryRows = in_array($section, ['reviews', 'unmatched', 'categories', 'training'], true) ? aiFetch('/admin/ai/categories') : [];
$parentCategories = array_values(array_filter($categoryRows, static fn (array $c): bool => empty($c['parentId'])));
$categoryNameById = [];
foreach ($parentCategories as $p) {
    $categoryNameById[(int)$p['id']] = (string)$p['name'];
}

$offset = max(0, (int)($_GET['offset'] ?? 0));
$search = substr((string)($_GET['search'] ?? ''), 0, 200);
$status = (string)($_GET['status'] ?? ($section === 'reviews' ? 'pending' : 'approved'));
if (!in_array($status, ['pending', 'approved', 'rejected', 'all'], true)) {
    $status = 'pending';
}

$data = match ($section) {
    'overview' => aiFetch('/admin/ai/overview'),
    'reviews', 'training' => aiFetch('/admin/ai/training-data?' . http_build_query([
        'status' => $status,
        'search' => $search,
        'offset' => $offset,
        'limit' => 25,
    ])),
    'unmatched' => aiFetch('/admin/ai/unmatched-requests?' . http_build_query([
        'search' => $search,
        'offset' => $offset,
        'limit' => 50,
    ])),
    'categories' => aiFetch('/admin/ai/category-proposals'),
    'models' => aiFetch('/admin/ai/models'),
};
$stats = $section === 'overview' ? aiFetch('/admin/ai/stats') : [];
$dataset = $section === 'training' ? aiFetch('/admin/ai/dataset') : [];
$history = $section !== 'overview' ? aiFetch('/admin/ai/history') : [];

require __DIR__ . '/includes/header.php';
require __DIR__ . '/includes/sidebar.php';
?>
<div class="main-wrapper">
<?php require __DIR__ . '/includes/topbar.php'; ?>
<main class="page-content ai-management">
  <div class="page-header-row">
    <div class="header-title-group">
      <h1><?= aiEscape($sections[$section]) ?></h1>
      <p>Govern hybrid classification, unsupported services, verified training feedback, and model lifecycle.</p>
    </div>
  </div>

  <nav class="ai-tabs" aria-label="AI management sections">
    <?php foreach ($sections as $key => $label): ?>
      <a class="<?= $key === $section ? 'active' : '' ?>" href="ai.php?section=<?= aiEscape($key) ?>" <?= $key === $section ? 'aria-current="page"' : '' ?>><?= aiEscape($label) ?></a>
    <?php endforeach; ?>
  </nav>

  <?php foreach ($errors as $err): ?>
    <p role="alert" class="ai-notice ai-error"><?= aiEscape($err) ?></p>
  <?php endforeach; ?>
  <?php if ($message): ?>
    <p role="status" class="ai-notice"><?= aiEscape($message) ?></p>
  <?php endif; ?>

  <?php if ($section === 'overview' && $data): ?>
    <section class="metric-cards-grid">
      <?php
      $overviewCards = [
          'Total classifications' => $data['totalClassifications'] ?? 0,
          'Classified successfully' => $data['successfulClassifications'] ?? 0,
          'Clarification rate' => aiPct($data['clarificationRate'] ?? null),
          'Unsupported-service rate' => aiPct($data['unsupportedRate'] ?? null),
          'Manual-selection rate' => aiPct($data['manualRate'] ?? null),
          'Pending reviews' => $stats['pendingReviews'] ?? 0,
          'Pending unmatched' => $stats['pendingUnmatchedRequests'] ?? 0,
          'Mean / P95 latency (ms)' => ($data['meanLatencyMs'] === null ? 'Unavailable' : round((float)$data['meanLatencyMs'], 1) . ' / ' . round((float)($data['p95LatencyMs'] ?? 0), 1)),
      ];
      foreach ($overviewCards as $label => $value):
      ?>
        <article class="metric-card">
          <div class="metric-value"><?= aiEscape((string)$value) ?></div>
          <div class="metric-title"><?= aiEscape($label) ?></div>
        </article>
      <?php endforeach; ?>
    </section>

    <section class="ai-card">
      <h2>Classification Mechanisms &amp; Decision States</h2>
      <table class="ai-table">
        <thead><tr><th>Source Layer</th><th>Share</th><th>Count</th></tr></thead>
        <tbody>
          <?php foreach ($data['layerRates'] ?? [] as $label => $rate): ?>
            <tr>
              <td><?= aiEscape(ucfirst((string)$label)) ?></td>
              <td><?= aiPct($rate) ?></td>
              <td><?= (int)($data['layerCounts'][$label] ?? 0) ?></td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
      <?php if (!empty($data['decisionStateCounts'])): ?>
        <p style="margin-top:12px;">
          <?php foreach ($data['decisionStateCounts'] as $stateKey => $stateCount): ?>
            <span class="ai-badge"><?= aiEscape($stateKey) ?>: <?= (int)$stateCount ?></span>
          <?php endforeach; ?>
        </p>
      <?php endif; ?>
      <p>Latency sample: <?= (int)($data['latencySampleSize'] ?? 0) ?> timed records from the latest 1,000 classifications.</p>
    </section>

    <section class="ai-card">
      <h2>AI Component Availability &amp; Runtime Health</h2>
      <?php $health = $data['health'] ?? []; ?>
      <dl class="ai-kv">
        <div class="ai-kv-item"><dt>Local ML Model</dt><dd><?= !empty($health['modelAvailable']) ? 'Available (' . aiEscape($health['modelVersion'] ?? '') . ')' : 'Unavailable (' . aiEscape($health['loadError'] ?? 'missing') . ')' ?></dd></div>
        <div class="ai-kv-item"><dt>Lexical Example Index</dt><dd><?= !empty($health['lexicalAvailable']) ? 'Available (' . (int)($health['exampleCount'] ?? 0) . ' rows)' : 'Unavailable' ?></dd></div>
        <div class="ai-kv-item"><dt>Semantic Embeddings</dt><dd><?= !empty($health['semanticAvailable']) ? 'Available' : 'Unavailable' ?></dd></div>
        <div class="ai-kv-item"><dt>Groq Configured / Authorized</dt><dd><?= !empty($health['llmConfigured']) ? 'Key set' : 'No key' ?> · <?= !empty($health['llmAuthorized']) ? 'Enabled' : 'Disabled' ?></dd></div>
        <div class="ai-kv-item"><dt>Groq Circuit Breaker</dt><dd><?= !empty($health['circuitOpen']) ? 'OPEN (' . aiEscape((string)$health['cooldownRemainingSec']) . 's)' : 'Closed (healthy)' ?></dd></div>
        <div class="ai-kv-item"><dt>Policy / Taxonomy</dt><dd><?= aiEscape(($health['policyVersion'] ?? '—') . ' / ' . ($health['taxonomyVersion'] ?? '—')) ?></dd></div>
      </dl>
      <form method="post" class="ai-toolbar">
        <?php aiHidden('probe-llm'); ?>
        <button type="submit">Test Live Groq Reachability</button>
      </form>
      <p>Configuration alone does not prove live external API availability until probed.</p>
    </section>

  <?php elseif (in_array($section, ['reviews', 'training'], true)): ?>
    <form method="get" class="ai-toolbar">
      <input type="hidden" name="section" value="<?= aiEscape($section) ?>">
      <label>Search <input name="search" value="<?= aiEscape($search) ?>" placeholder="Search request text..."></label>
      <label>Status
        <select name="status">
          <?php foreach (['pending', 'approved', 'rejected', 'all'] as $option): ?>
            <option value="<?= aiEscape($option) ?>" <?= $option === $status ? 'selected' : '' ?>><?= aiEscape(ucfirst($option)) ?></option>
          <?php endforeach; ?>
        </select>
      </label>
      <button class="btn-primary-action">Filter</button>
    </form>

    <?php if ($section === 'training'): ?>
      <section class="ai-card">
        <h2>Baseline Dataset &amp; Approved Feedback Summary</h2>
        <?php if (!empty($dataset['available'])): ?>
          <dl class="ai-kv">
            <div class="ai-kv-item"><dt>Dataset Rows</dt><dd><?= (int)($dataset['rows'] ?? 0) ?></dd></div>
            <div class="ai-kv-item"><dt>Duplicates Detected</dt><dd><?= (int)($dataset['duplicates'] ?? 0) ?></dd></div>
            <div class="ai-kv-item"><dt>Conflicting Text Labels</dt><dd><?= (int)($dataset['conflicts'] ?? 0) ?></dd></div>
            <div class="ai-kv-item"><dt>Approved Feedback Conflict Groups</dt><dd><?= (int)($data['conflictGroups'] ?? 0) ?></dd></div>
          </dl>
        <?php else: ?>
          <p>Baseline dataset file not present on this runtime.</p>
        <?php endif; ?>
        <p style="margin-top:14px;">
          <a class="btn-primary-action" style="display:inline-flex;text-decoration:none;" href="ai.php?section=training&amp;export=1">Export Approved Anonymized CSV</a>
        </p>
      </section>
    <?php endif; ?>

    <?php if (empty($data['items'])): ?>
      <section class="ai-card"><p>No records match the current filter.</p></section>
    <?php endif; ?>

    <?php foreach ($data['items'] ?? [] as $row): ?>
      <?php
      $orig = $row['originalPrediction'] ?? null;
      $fb = $row['feedback'] ?? [];
      $hasConflict = !empty($row['conflictDetected']);
      $isDuplicate = ((int)($row['duplicateCount'] ?? 0)) > 1;
      $subcategories = array_values(array_filter($categoryRows, static fn (array $c): bool => !empty($c['parentId']) && !empty($c['active'])));
      ?>
      <article class="ai-card">
        <h2>
          Request #<?= (int)$row['requestId'] ?> · <?= aiEscape($row['category']) ?>
          <span class="ai-badge <?= $row['status'] === 'approved' ? 'ok' : ($row['status'] === 'pending' ? 'warn' : 'danger') ?>"><?= aiEscape($row['status']) ?></span>
          <?php if ($hasConflict): ?><span class="ai-badge danger">Conflicting Approved Labels</span><?php endif; ?>
          <?php if ($isDuplicate && !$hasConflict): ?><span class="ai-badge warn">Duplicate (<?= (int)$row['duplicateCount'] ?>)</span><?php endif; ?>
        </h2>
        <p><?= aiEscape($row['text']) ?></p>
        <p>
          <strong>Provenance:</strong> <?= aiEscape($fb['provenance'] ?? 'unknown') ?>
          <?php if (!empty($fb['subcategory'])): ?> · <strong>Subcategory:</strong> <?= aiEscape($fb['subcategory']) ?><?php endif; ?>
          · <strong>Reviewer:</strong> <?= $row['reviewedBy'] ? 'Admin #' . (int)$row['reviewedBy'] : 'Pending' ?>
        </p>
        <?php if ($orig): ?>
          <p>
            <strong>Original model/layer:</strong> <?= aiEscape(($orig['mechanism'] ?? $orig['source'] ?? '—') . ' (' . ($orig['modelVersion'] ?? '—') . ')') ?>
            · <strong>Score:</strong> <?= aiEscape((string)($orig['confidence'] ?? 0)) ?>
          </p>
        <?php endif; ?>

        <?php if ($row['status'] === 'pending'): ?>
          <form method="post" class="ai-toolbar">
            <?php aiHidden('approve', (int)$row['id']); ?>
            <label>Main category
              <select name="category">
                <?php foreach ($parentCategories as $cat): if (!$cat['active']) continue; ?>
                  <option value="<?= aiEscape($cat['name']) ?>" <?= strcasecmp((string)$cat['name'], (string)$row['category']) === 0 ? 'selected' : '' ?>><?= aiEscape($cat['name']) ?></option>
                <?php endforeach; ?>
                <option value="other" <?= $row['category'] === 'other' ? 'selected' : '' ?>>Unsupported (other)</option>
              </select>
            </label>
            <label>Subcategory (optional)
              <select name="subcategoryId">
                <option value="">None</option>
                <?php foreach ($subcategories as $sub): ?>
                  <option value="<?= (int)$sub['id'] ?>" <?= (int)($fb['subcategoryId'] ?? 0) === (int)$sub['id'] ? 'selected' : '' ?>><?= aiEscape(($categoryNameById[(int)$sub['parentId']] ?? 'Parent') . ' → ' . $sub['name']) ?></option>
                <?php endforeach; ?>
              </select>
            </label>
            <label>Reason <input name="reason" maxlength="500" placeholder="Audit note..."></label>
            <button class="btn-primary-action">Approve Label</button>
            <button name="action" value="reject">Reject</button>
          </form>
        <?php elseif ($hasConflict): ?>
          <form method="post" class="ai-toolbar">
            <?php aiHidden('resolve-conflict', (int)$row['id']); ?>
            <label>Resolve conflict to
              <select name="category">
                <option value="reject">Reject this conflicting record</option>
                <?php foreach ($parentCategories as $cat): if (!$cat['active']) continue; ?>
                  <option value="<?= aiEscape($cat['name']) ?>"><?= aiEscape($cat['name']) ?></option>
                <?php endforeach; ?>
                <option value="other">other</option>
              </select>
            </label>
            <input name="reason" maxlength="300" placeholder="Conflict resolution note">
            <button class="btn-primary-action">Apply Conflict Resolution</button>
          </form>
        <?php endif; ?>

        <details>
          <summary>Technical details (JSON)</summary>
          <pre><?= aiJson(['originalPrediction' => $orig, 'feedback' => $fb]) ?></pre>
        </details>
      </article>
    <?php endforeach; ?>

    <p><?= (int)($data['total'] ?? 0) ?> records</p>
    <nav class="ai-tabs" aria-label="Pagination">
      <?php if ($offset > 0): ?><a href="?<?= aiEscape(http_build_query(['section' => $section, 'status' => $status, 'search' => $search, 'offset' => max(0, $offset - 25)])) ?>">Previous</a><?php endif; ?>
      <?php if ($offset + 25 < ($data['total'] ?? 0)): ?><a href="?<?= aiEscape(http_build_query(['section' => $section, 'status' => $status, 'search' => $search, 'offset' => $offset + 25])) ?>">Next</a><?php endif; ?>
    </nav>

  <?php elseif ($section === 'unmatched'): ?>
    <form method="get" class="ai-toolbar">
      <input type="hidden" name="section" value="unmatched">
      <label>Search unmatched <input name="search" value="<?= aiEscape($search) ?>" placeholder="Filter description..."></label>
      <button class="btn-primary-action">Filter</button>
    </form>

    <?php if (empty($data)): ?>
      <section class="ai-card"><p>No pending unmatched or unsupported requests.</p></section>
    <?php endif; ?>

    <?php foreach ($data as $row): ?>
      <article class="ai-card">
        <h2>
          Request #<?= (int)$row['requestId'] ?>
          <?php if (!empty($row['unsupported'])): ?><span class="ai-badge warn">Unsupported Service Candidate</span><?php endif; ?>
        </h2>
        <p><?= aiEscape($row['text']) ?></p>
        <p><strong>Reason:</strong> <?= aiEscape($row['reason']) ?></p>
        <form method="post" class="ai-toolbar">
          <?php aiHidden('assign', (int)$row['id']); ?>
          <label>Assign category
            <select name="categoryId">
              <?php foreach ($parentCategories as $cat): if (!$cat['active']) continue; ?>
                <option value="<?= (int)$cat['id'] ?>"><?= aiEscape($cat['name']) ?></option>
              <?php endforeach; ?>
              <?php foreach ($categoryRows as $cat): if (empty($cat['parentId']) || !$cat['active']) continue; ?>
                <option value="<?= (int)$cat['id'] ?>"><?= aiEscape(($categoryNameById[(int)$cat['parentId']] ?? 'Parent') . ' → ' . $cat['name']) ?></option>
              <?php endforeach; ?>
            </select>
          </label>
          <input name="reason" maxlength="250" placeholder="Close note (optional)">
          <button class="btn-primary-action">Assign &amp; Notify</button>
          <button name="action" value="close">Close &amp; Notify</button>
        </form>
        <form method="post" class="ai-toolbar">
          <?php aiHidden('propose-unmatched', (int)$row['id']); ?>
          <label>Or propose new category <input name="proposalName" minlength="2" maxlength="100" placeholder="New category name..."></label>
          <button type="submit">Create Category Proposal</button>
        </form>
      </article>
    <?php endforeach; ?>

  <?php elseif ($section === 'categories'): ?>
    <section class="ai-card">
      <h2>Provider Specialization</h2>
      <form method="post" class="ai-toolbar">
        <?php aiHidden('specialization'); ?>
        <label>Provider ID <input name="id" type="number" required min="1"></label>
        <label>Specialization
          <select name="subcategoryId">
            <?php foreach ($categoryRows as $category): if (!$category['parentId'] || !$category['active']) continue; ?>
              <option value="<?= (int)$category['id'] ?>"><?= aiEscape(($categoryNameById[(int)$category['parentId']] ?? 'Parent') . ' → ' . $category['name']) ?></option>
            <?php endforeach; ?>
          </select>
        </label>
        <label>Action <select name="enabled"><option value="1">Add</option><option value="0">Remove</option></select></label>
        <button>Save specialization</button>
      </form>
      <p>The provider must already have the approved parent service category.</p>
    </section>

    <section class="ai-card">
      <h2>Existing Categories &amp; Specializations</h2>
      <table class="ai-table">
        <thead><tr><th>Name</th><th>Hierarchy</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>
          <?php foreach ($categoryRows as $category): ?>
            <tr>
              <td><?= aiEscape($category['name']) ?></td>
              <td><?= $category['parentId'] ? aiEscape('Subcategory of ' . ($categoryNameById[(int)$category['parentId']] ?? '#' . (int)$category['parentId'])) : 'Main category' ?></td>
              <td><span class="ai-badge <?= $category['active'] ? 'ok' : 'danger' ?>"><?= $category['active'] ? 'Active' : 'Inactive' ?></span></td>
              <td>
                <form method="post" style="margin:0;">
                  <?php aiHidden('category-status', (int)$category['id']); ?>
                  <input type="hidden" name="active" value="<?= $category['active'] ? '0' : '1' ?>">
                  <button><?= $category['active'] ? 'Deactivate' : 'Activate' ?></button>
                </form>
              </td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
      <form method="post" class="ai-toolbar">
        <?php aiHidden('import-subcategories'); ?>
        <button class="btn-primary-action">Approve Import of Dataset Subcategories</button>
      </form>
    </section>

    <section class="ai-card">
      <h2>Category Proposals</h2>
      <form method="post" class="ai-toolbar">
        <?php aiHidden('propose'); ?>
        <label>Name <input name="name" required minlength="2" maxlength="100"></label>
        <label>Description <input name="description"></label>
        <button>Submit proposal</button>
      </form>
      <?php foreach ($data as $row): ?>
        <form method="post" class="ai-toolbar">
          <?php aiHidden('proposal-approve', (int)$row['id']); ?>
          <span><strong><?= aiEscape($row['name']) ?></strong> — <?= aiEscape($row['description'] ?? 'No description') ?> · <span class="ai-badge"><?= aiEscape($row['status']) ?></span></span>
          <?php if ($row['status'] === 'pending'): ?>
            <button>Approve</button>
            <button name="action" value="proposal-reject">Reject</button>
          <?php endif; ?>
        </form>
      <?php endforeach; ?>
    </section>

  <?php elseif ($section === 'models'): ?>
    <?php $health = $data['health'] ?? []; ?>
    <section class="ai-card">
      <h2>Active Runtime &amp; Component Health</h2>
      <dl class="ai-kv">
        <div class="ai-kv-item"><dt>Active Model</dt><dd><?= !empty($health['modelAvailable']) ? aiEscape(($health['modelName'] ?? '') . ' · ' . ($health['modelVersion'] ?? '')) : 'Unavailable' ?></dd></div>
        <div class="ai-kv-item"><dt>Artifact SHA256</dt><dd><?= aiEscape(substr((string)($health['artifactSha256'] ?? 'Unavailable'), 0, 16)) ?></dd></div>
        <div class="ai-kv-item"><dt>Thresholds</dt><dd>conf≥<?= aiEscape((string)($health['thresholds']['confidence'] ?? '—')) ?>, margin≥<?= aiEscape((string)($health['thresholds']['margin'] ?? '—')) ?>, sim≥<?= aiEscape((string)($health['thresholds']['similarity'] ?? '—')) ?></dd></div>
        <div class="ai-kv-item"><dt>Groq Model / Circuit</dt><dd><?= aiEscape(($health['llmModel'] ?? '—') . ' · ' . (!empty($health['circuitOpen']) ? 'OPEN' : 'Closed')) ?></dd></div>
      </dl>
      <form method="post" class="ai-toolbar">
        <?php aiHidden('train'); ?>
        <button class="btn-primary-action">Queue Candidate Training</button>
      </form>
      <p>Training runs in the backend worker. Promotion requires passing the validation &amp; OOS quality gate.</p>
    </section>

    <?php if (!empty($data['registry'])): ?>
      <section class="ai-card">
        <h2>Model Registry</h2>
        <table class="ai-table">
          <thead><tr><th>Version</th><th>Status</th><th>Reported Accuracy</th><th>Registered</th></tr></thead>
          <tbody>
            <?php foreach ($data['registry'] as $reg): ?>
              <tr>
                <td><?= aiEscape($reg['modelVersion']) ?></td>
                <td><span class="ai-badge <?= $reg['status'] === 'active' ? 'ok' : '' ?>"><?= aiEscape($reg['status']) ?></span></td>
                <td><?= aiEscape((string)round(((float)$reg['validationAccuracy']) * 100, 2)) ?>%</td>
                <td><?= aiEscape((string)$reg['createdAt']) ?></td>
              </tr>
            <?php endforeach; ?>
          </tbody>
        </table>
      </section>
    <?php endif; ?>

    <?php foreach ($data['jobs'] ?? [] as $job): ?>
      <?php $report = $job['report'] ?? []; ?>
      <article class="ai-card">
        <h2>Job #<?= (int)$job['id'] ?> · <span class="ai-badge <?= $job['status'] === 'active' ? 'ok' : ($job['status'] === 'failed' ? 'danger' : 'warn') ?>"><?= aiEscape($job['status']) ?></span></h2>
        <p>Requested by #<?= (int)$job['requestedBy'] ?> · Created <?= aiEscape($job['createdAt']) ?></p>
        <?php if ($job['error']): ?><p role="alert" class="ai-notice ai-error"><?= aiEscape($job['error']) ?></p><?php endif; ?>
        <?php if ($report): ?>
          <p>
            Evidence: <strong><?= aiEscape($report['evidenceType'] ?? '—') ?></strong>
            <?php if (isset($report['test']['macroF1'])): ?> · Test Macro-F1: <strong><?= aiEscape((string)$report['test']['macroF1']) ?></strong><?php endif; ?>
            <?php if (isset($report['reviewedValidationRows'])): ?> · Reviewed Val Rows: <strong><?= (int)$report['reviewedValidationRows'] ?></strong><?php endif; ?>
            · Gate Eligible: <strong><?= !empty($report['eligible']) ? 'Yes' : 'No' ?></strong>
          </p>
          <details><summary>Full evaluation report (JSON)</summary><pre><?= aiJson($report) ?></pre></details>
        <?php endif; ?>
        <?php if ($job['status'] === 'candidate' && ($report['eligible'] ?? false)): ?>
          <form method="post" class="ai-toolbar"><?php aiHidden('promote', (int)$job['id']); ?><button class="btn-primary-action">Approve Deployment</button></form>
        <?php endif; ?>
        <?php if ($job['status'] === 'active'): ?>
          <form method="post" class="ai-toolbar"><?php aiHidden('rollback', (int)$job['id']); ?><button>Roll Back Deployment</button></form>
        <?php endif; ?>
      </article>
    <?php endforeach; ?>
  <?php endif; ?>

  <?php if ($section !== 'overview'): ?>
    <section class="ai-card">
      <h2>Recent AI Governance Audit Logs</h2>
      <?php if (empty($history)): ?>
        <p>No recorded AI governance actions yet.</p>
      <?php else: ?>
        <table class="ai-table">
          <thead><tr><th>When</th><th>Action</th><th>Target ID</th><th>Admin</th><th>Details</th></tr></thead>
          <tbody>
            <?php foreach (array_slice($history, 0, 25) as $item): ?>
              <tr>
                <td><?= aiEscape((string)($item['createdAt'] ?? '—')) ?></td>
                <td><?= aiEscape((string)($item['action'] ?? '—')) ?></td>
                <td><?= $item['targetId'] !== null ? '#' . (int)$item['targetId'] : '—' ?></td>
                <td>#<?= (int)($item['reviewer'] ?? 0) ?></td>
                <td><?= aiEscape((string)($item['reason'] ?? '—')) ?></td>
              </tr>
            <?php endforeach; ?>
          </tbody>
        </table>
      <?php endif; ?>
    </section>
  <?php endif; ?>
</main>
</div>
<?php require __DIR__ . '/includes/footer.php'; ?>
