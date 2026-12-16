/**
 * WadaLink Admin Panel Core JavaScript
 */
document.addEventListener('DOMContentLoaded', () => {
  // Category Filter Tabs
  const filterBtns = document.querySelectorAll('.filter-pill-btn');
  const providerCards = document.querySelectorAll('.provider-item-card');

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const filter = btn.getAttribute('data-filter');
      let visibleCount = 0;

      providerCards.forEach(card => {
        const trade = card.getAttribute('data-trade');
        if (filter === 'all' || trade === filter) {
          card.style.display = 'block';
          visibleCount++;
        } else {
          card.style.display = 'none';
        }
      });
    });
  });

  // Live Search Input Filter
  const searchInput = document.querySelector('.search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const query = e.target.value.toLowerCase().trim();
      providerCards.forEach(card => {
        const text = card.textContent.toLowerCase();
        if (text.includes(query)) {
          card.style.display = 'block';
        } else {
          card.style.display = 'none';
        }
      });
    });
  }

  // Auto-sync ticker simulation
  const syncSubtitle = document.querySelector('.sync-subtitle');
  let secondsAgo = 0;
  setInterval(() => {
    secondsAgo++;
    if (syncSubtitle) {
      if (secondsAgo < 5) {
        syncSubtitle.textContent = 'Last check: Just now';
      } else {
        syncSubtitle.textContent = `Last check: ${secondsAgo}s ago`;
      }
    }
  }, 1000);

  // Manual Refresh Button Click
  const syncBox = document.querySelector('.sync-status-box');
  if (syncBox) {
    syncBox.style.cursor = 'pointer';
    syncBox.title = 'Click to force sync';
    syncBox.addEventListener('click', () => {
      secondsAgo = 0;
      if (syncSubtitle) syncSubtitle.textContent = 'Last check: Just now';
      showToast('Synchronization complete with central dispatch stream.', 'success');
    });
  }

  // Export Dashboard Report (Clean Print/PDF + Real CSV Download)
  const auditBtn = document.querySelector('#btn-daily-audit');
  if (auditBtn) {
    auditBtn.addEventListener('click', () => {
      generateDashboardReport();
    });
  }
});

// Toast notification helper
function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span>${type === 'success' ? '✓' : '⚠️'}</span>
    <div>${message}</div>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Approve Provider Action
async function approveProvider(providerId, providerName) {
  if (!confirm(`Are you sure you want to approve provider credentials for ${providerName}?`)) {
    return;
  }

  try {
    const response = await fetch(`api/actions.php?action=approve_provider&id=${providerId}`, {
      method: 'POST'
    });
    const result = await response.json();

    if (result.success) {
      showToast(`Provider "${providerName}" has been successfully approved!`, 'success');
      const card = document.getElementById(`provider-card-${providerId}`);
      if (card) {
        card.style.transition = 'all 0.35s ease';
        card.style.opacity = '0';
        card.style.transform = 'scale(0.96)';
        setTimeout(() => card.remove(), 350);
      }
      updateCounters();
      prependLog(`Admin approved provider ${providerName}`, 'Verification checklist complete (NVQ Cert validated)');
    } else {
      showToast(result.message || 'Action failed', 'error');
    }
  } catch (err) {
    showToast('Failed to connect to admin API', 'error');
  }
}

// Reject Provider Action
async function rejectProvider(providerId, providerName) {
  const reason = prompt(`Enter rejection reason for ${providerName}:`, 'Incomplete document verification / NIC mismatch');
  if (reason === null) return;

  try {
    const response = await fetch(`api/actions.php?action=reject_provider&id=${providerId}&reason=${encodeURIComponent(reason)}`, {
      method: 'POST'
    });
    const result = await response.json();

    if (result.success) {
      showToast(`Provider "${providerName}" application has been rejected.`, 'error');
      const card = document.getElementById(`provider-card-${providerId}`);
      if (card) {
        card.style.transition = 'all 0.35s ease';
        card.style.opacity = '0';
        card.style.transform = 'scale(0.96)';
        setTimeout(() => card.remove(), 350);
      }
      updateCounters();
      prependLog(`Admin rejected provider application for ${providerName}`, `Reason: ${reason}`);
    } else {
      showToast(result.message || 'Action failed', 'error');
    }
  } catch (err) {
    showToast('Failed to connect to admin API', 'error');
  }
}

// Approve Listing Action
async function approveListing(listingId, title) {
  try {
    const response = await fetch(`api/actions.php?action=approve_listing&id=${listingId}`, {
      method: 'POST'
    });
    const result = await response.json();

    if (result.success) {
      showToast(`Listing #${listingId} approved for public marketplace.`, 'success');
      const item = document.getElementById(`listing-item-${listingId}`);
      if (item) {
        item.style.transition = 'all 0.3s ease';
        item.style.opacity = '0';
        setTimeout(() => item.remove(), 300);
      }
      decrementQueueBadge();
      prependLog(`Admin approved listing #${listingId}`, title);
    }
  } catch (err) {
    showToast('Error approving listing', 'error');
  }
}

// Remove Listing Action
async function removeListing(listingId, title) {
  if (!confirm(`Remove listing #${listingId} from queue?`)) return;

  try {
    const response = await fetch(`api/actions.php?action=remove_listing&id=${listingId}`, {
      method: 'POST'
    });
    const result = await response.json();

    if (result.success) {
      showToast(`Listing #${listingId} removed from queue.`, 'error');
      const item = document.getElementById(`listing-item-${listingId}`);
      if (item) {
        item.style.transition = 'all 0.3s ease';
        item.style.opacity = '0';
        setTimeout(() => item.remove(), 300);
      }
      decrementQueueBadge();
      prependLog(`Admin removed duplicate listing #${listingId}`, 'Flagged during moderation queue review');
    }
  } catch (err) {
    showToast('Error removing listing', 'error');
  }
}

// Dynamic counter updates
function updateCounters() {
  const pendingStat = document.getElementById('stat-pending-approvals');
  const navBadge = document.getElementById('nav-pending-badge');
  const boxBadge = document.getElementById('box-pending-badge');

  let current = parseInt(pendingStat ? pendingStat.textContent : '5', 10);
  if (current > 0) current--;

  if (pendingStat) pendingStat.textContent = current;
  if (navBadge) navBadge.textContent = current;
  if (boxBadge) boxBadge.textContent = `${current} Pending`;
}

function decrementQueueBadge() {
  const queueBadge = document.getElementById('queue-count-badge');
  if (queueBadge) {
    let count = parseInt(queueBadge.textContent, 10);
    if (count > 0) count--;
    queueBadge.textContent = `${count} Queue`;
  }
}

function prependLog(actionText, subtext) {
  const container = document.getElementById('admin-logs-timeline');
  if (!container) return;

  const entry = document.createElement('div');
  entry.className = 'log-timeline-entry';
  entry.innerHTML = `
    <div class="log-dot-circle"></div>
    <div class="log-content-body">
      <div class="log-header-line">
        <span class="log-action-text">${actionText}</span>
        <span class="log-timestamp">Just now</span>
      </div>
      <div class="log-subtext">${subtext}</div>
    </div>
  `;
  container.insertBefore(entry, container.firstChild);
}

// Table Filtering and Search for Provider Approvals Page
function setupApprovalsTableFilters() {
  const tableSearchInput = document.getElementById('table-search-input');
  const categorySelect = document.getElementById('category-filter-select');
  const citySelect = document.getElementById('city-filter-select');
  const tableTabs = document.querySelectorAll('.table-tab-btn');
  const tableRows = document.querySelectorAll('#approvals-table-body tr');

  let activeTab = 'pending';

  function applyFilters() {
    const query = (tableSearchInput ? tableSearchInput.value : '').toLowerCase().trim();
    const category = categorySelect ? categorySelect.value : 'all';
    const city = citySelect ? citySelect.value : 'all';

    let matchCount = 0;

    tableRows.forEach(row => {
      const status = row.getAttribute('data-status');
      const rowCategory = row.getAttribute('data-category');
      const rowCity = row.getAttribute('data-city');
      const text = row.textContent.toLowerCase();

      const matchesTab = (activeTab === 'all') || (status === activeTab);
      const matchesCategory = (category === 'all') || (rowCategory === category);
      const matchesCity = (city === 'all') || (rowCity === city);
      const matchesQuery = (!query) || text.includes(query);

      if (matchesTab && matchesCategory && matchesCity && matchesQuery) {
        row.style.display = '';
        matchCount++;
      } else {
        row.style.display = 'none';
      }
    });

    const summaryText = document.getElementById('table-showing-summary');
    if (summaryText) {
      summaryText.textContent = `Showing 1 to ${matchCount} of 50 registered providers`;
    }
  }

  if (tableSearchInput) tableSearchInput.addEventListener('input', applyFilters);
  if (categorySelect) categorySelect.addEventListener('change', applyFilters);
  if (citySelect) citySelect.addEventListener('change', applyFilters);

  tableTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tableTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      activeTab = tab.getAttribute('data-tab') || 'all';
      applyFilters();
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  setupApprovalsTableFilters();
});

// Suspend Provider Action
async function suspendProvider(providerId, providerName) {
  if (!confirm(`Are you sure you want to suspend provider account for ${providerName}?`)) return;

  try {
    const response = await fetch(`../api/actions.php?action=suspend_provider&id=${providerId}`, {
      method: 'POST'
    });
    const result = await response.json();

    if (result.success) {
      showToast(`Provider account for "${providerName}" has been suspended.`, 'error');
      const row = document.getElementById(`provider-row-${providerId}`);
      if (row) {
        const statusCell = row.querySelector('.table-status-pill');
        if (statusCell) {
          statusCell.className = 'table-status-pill pending';
          statusCell.innerHTML = '<span class="status-indicator-dot" style="background:#DC2626;"></span> Suspended';
        }
      }
    }
  } catch (err) {
    showToast('Failed to contact admin API', 'error');
  }
}

// Modal for Provider Full Credentials Inspection
function viewProviderModal(name, nic, trade, exp, phone, city, status) {
  const modal = document.getElementById('provider-detail-modal');
  if (!modal) return;

  document.getElementById('modal-provider-name').textContent = name;
  document.getElementById('modal-provider-nic').textContent = nic;
  document.getElementById('modal-provider-trade').textContent = trade;
  document.getElementById('modal-provider-exp').textContent = exp;
  document.getElementById('modal-provider-phone').textContent = phone;
  document.getElementById('modal-provider-city').textContent = city;
  document.getElementById('modal-provider-status').textContent = status;

  modal.classList.add('active');
}

// Equipment Rental Moderation Filter Setup
function setupEquipmentFilters() {
  const searchInput = document.getElementById('equipment-search-input');
  const toolSelect = document.getElementById('equipment-tool-select');
  const districtSelect = document.getElementById('equipment-district-select');
  const cards = document.querySelectorAll('.equipment-card');

  function applyEquipmentFilters() {
    const query = (searchInput ? searchInput.value : '').toLowerCase().trim();
    const tool = toolSelect ? toolSelect.value : 'all';
    const district = districtSelect ? districtSelect.value : 'all';

    cards.forEach(card => {
      const cardCategory = card.getAttribute('data-cat') || '';
      const cardDistrict = card.getAttribute('data-district') || '';
      const text = card.textContent.toLowerCase();

      const matchesTool = (tool === 'all') || (cardCategory === tool);
      const matchesDistrict = (district === 'all') || (cardDistrict === district);
      const matchesQuery = (!query) || text.includes(query);

      if (matchesTool && matchesDistrict && matchesQuery) {
        card.style.display = '';
      } else {
        card.style.display = 'none';
      }
    });
  }

  if (searchInput) searchInput.addEventListener('input', applyEquipmentFilters);
  if (toolSelect) toolSelect.addEventListener('change', applyEquipmentFilters);
  if (districtSelect) districtSelect.addEventListener('change', applyEquipmentFilters);
}

document.addEventListener('DOMContentLoaded', () => {
  setupEquipmentFilters();
});

// Equipment Actions
function approveEquipmentListing(eqId, title) {
  const card = document.getElementById(`eq-card-${eqId}`);
  if (card) {
    showToast(`Equipment "${title}" (#${eqId}) approved for peer rental.`, 'success');
    const approveBtn = card.querySelector('.btn-eq-approve');
    if (approveBtn) {
      approveBtn.textContent = '✓ Approved';
      approveBtn.style.background = '#F1F5F9';
      approveBtn.style.color = '#475569';
      approveBtn.disabled = true;
    }
    prependLog(`Admin approved rental equipment #${eqId}`, title);
  }
}

function removeEquipmentListing(eqId, title) {
  if (!confirm(`Are you sure you want to remove equipment #${eqId} (${title}) from catalog?`)) return;

  const card = document.getElementById(`eq-card-${eqId}`);
  if (card) {
    card.style.transition = 'all 0.35s ease';
    card.style.opacity = '0';
    card.style.transform = 'scale(0.96)';
    setTimeout(() => card.remove(), 350);
    showToast(`Equipment #${eqId} removed from fleet catalog.`, 'error');
    prependLog(`Admin removed rental equipment #${eqId}`, `Equipment: ${title}`);
  }
}

function dismissEquipmentFlag(eqId, title) {
  const card = document.getElementById(`eq-card-${eqId}`);
  if (card) {
    const alertBox = card.querySelector('.equipment-flag-alert');
    if (alertBox) alertBox.remove();
    card.classList.remove('flagged');
    const actionsRow = card.querySelector('.equipment-actions-row');
    if (actionsRow) {
      actionsRow.innerHTML = `
        <div class="equipment-actions-left">
          <button type="button" class="btn-eq-approve" onclick="approveEquipmentListing('${eqId}', '${title}')"><span>&check;</span> Approve Listing</button>
        </div>
        <button type="button" class="btn-eq-remove-link" onclick="removeEquipmentListing('${eqId}', '${title}')">Remove Listing</button>
      `;
    }
    showToast(`Flag dismissed for #${eqId}. Listing cleared for approval.`, 'success');
    prependLog(`Admin dismissed flag on equipment #${eqId}`, title);
  }
}

function refreshEquipmentQueue() {
  const btn = document.getElementById('btn-refresh-eq');
  if (btn) {
    btn.innerHTML = '<span>⟳</span> Refreshing...';
    setTimeout(() => {
      btn.innerHTML = '<span>⟳</span> Refresh Queue';
      showToast('Equipment moderation queue updated from Sri Lanka Fleet API.', 'success');
    }, 600);
  }
}

// Reviews & Chat Moderation Filters Setup
function setupReviewsFilters() {
  const searchInput = document.getElementById('reviews-search-input');
  const chipBtns = document.querySelectorAll('.filter-chip-btn');
  const cards = document.querySelectorAll('.review-card-item');

  let activeChip = 'all';

  function applyReviewsFilter() {
    const query = (searchInput ? searchInput.value : '').toLowerCase().trim();

    cards.forEach(card => {
      const isFlagged = card.getAttribute('data-flagged') === '1';
      const rating = parseFloat(card.getAttribute('data-rating') || '5');
      const text = card.textContent.toLowerCase();

      let matchesChip = true;
      if (activeChip === 'flagged') matchesChip = isFlagged;
      else if (activeChip === '5stars') matchesChip = (rating >= 4.9);
      else if (activeChip === 'low') matchesChip = (rating <= 2.5);

      const matchesQuery = (!query) || text.includes(query);

      if (matchesChip && matchesQuery) {
        card.style.display = 'flex';
      } else {
        card.style.display = 'none';
      }
    });
  }

  if (searchInput) searchInput.addEventListener('input', applyReviewsFilter);

  chipBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      chipBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeChip = btn.getAttribute('data-chip') || 'all';
      applyReviewsFilter();
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  setupReviewsFilters();
});

// Review Moderation Actions
function approveReviewAction(revId) {
  const card = document.getElementById(`review-card-${revId}`);
  if (card) {
    showToast(`Review #${revId} approved and verified for public display.`, 'success');
    const keepBtn = card.querySelector('.btn-eq-approve');
    if (keepBtn) {
      keepBtn.textContent = '✓ Approved';
      keepBtn.disabled = true;
      keepBtn.style.background = '#F1F5F9';
      keepBtn.style.color = '#475569';
    }
    prependLog(`Admin approved review #${revId}`, 'Rating verified and published');
  }
}

function hideReviewAction(revId) {
  if (!confirm(`Are you sure you want to hide review #${revId} from public profile?`)) return;

  const card = document.getElementById(`review-card-${revId}`);
  if (card) {
    card.style.transition = 'all 0.3s ease';
    card.style.opacity = '0';
    setTimeout(() => card.remove(), 300);
    showToast(`Review #${revId} hidden by moderator.`, 'error');
    prependLog(`Admin hidden review #${revId}`, 'Moderator privacy/compliance override');
  }
}

function openChatInvestigation(jobId, customer, provider, reason) {
  const modal = document.getElementById('chat-investigation-modal');
  if (!modal) return;

  document.getElementById('modal-chat-job-id').textContent = jobId;
  document.getElementById('modal-chat-customer').textContent = customer;
  document.getElementById('modal-chat-provider').textContent = provider;
  document.getElementById('modal-chat-reason').textContent = reason;

  modal.classList.add('active');
}

function penalizeProvider(jobId) {
  if (!confirm(`Issue formal SLA non-compliance warning and freeze pending payouts for ${jobId}?`)) return;

  showToast(`Provider on ${jobId} penalized for off-platform payment solicitation.`, 'error');
  prependLog(`Admin issued penalty for ${jobId}`, 'Off-platform payment solicitation violation');
  const modal = document.getElementById('chat-investigation-modal');
  if (modal) modal.classList.remove('active');
}



// Service Requests Moderation Filters
function setupServiceRequestsFilters() {
  const searchInput = document.getElementById('service-search-input');
  const catSelect = document.getElementById('service-cat-select');
  const statusSelect = document.getElementById('service-status-select');
  const serviceTabs = document.querySelectorAll('.service-tab-pill');
  const rows = document.querySelectorAll('#service-requests-table-body tr');

  let activeTab = 'all';

  function applyServiceFilters() {
    const query = (searchInput ? searchInput.value : '').toLowerCase().trim();
    const cat = catSelect ? catSelect.value : 'all';
    const status = statusSelect ? statusSelect.value : 'all';

    let count = 0;
    rows.forEach(row => {
      const rowStatus = row.getAttribute('data-status') || '';
      const rowCat = row.getAttribute('data-cat') || '';
      const isFlagged = row.getAttribute('data-flagged') === '1';
      const text = row.textContent.toLowerCase();

      let matchesTab = true;
      if (activeTab === 'ai') matchesTab = !isFlagged;
      else if (activeTab === 'flagged') matchesTab = isFlagged;
      else if (activeTab === 'review') matchesTab = (rowStatus === 'Open');

      const matchesCat = (cat === 'all') || (rowCat === cat);
      const matchesStatus = (status === 'all') || (rowStatus === status);
      const matchesQuery = (!query) || text.includes(query);

      if (matchesTab && matchesCat && matchesStatus && matchesQuery) {
        row.style.display = '';
        count++;
      } else {
        row.style.display = 'none';
      }
    });

    const summary = document.getElementById('service-summary-text');
    if (summary) {
      summary.textContent = `Showing 1 - ${count} of 36 customer service requests across Sri Lanka`;
    }
  }

  if (searchInput) searchInput.addEventListener('input', applyServiceFilters);
  if (catSelect) catSelect.addEventListener('change', applyServiceFilters);
  if (statusSelect) statusSelect.addEventListener('change', applyServiceFilters);

  serviceTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      serviceTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      activeTab = tab.getAttribute('data-tab') || 'all';
      applyServiceFilters();
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  setupServiceRequestsFilters();
});

// Reassign Category
function reassignRequest(reqId, currentCat) {
  const newCat = prompt(`Reassign Category for #${reqId} (Current: ${currentCat}):\nOptions: Plumbing, AC Repair, Electrical, Carpentry, Masonry`, currentCat);
  if (!newCat || newCat === currentCat) return;

  const row = document.getElementById(`service-row-${reqId}`);
  if (row) {
    const badge = row.querySelector('.ai-category-badge');
    if (badge) {
      badge.textContent = newCat;
      showToast(`Request #${reqId} reassigned to "${newCat}". Manual override logged.`, 'success');
      prependLog(`Admin reassigned request #${reqId}`, `Category changed from ${currentCat} to ${newCat}`);
    }
  }
}

// Delete / Trash Request
function deleteRequestRow(reqId) {
  if (!confirm(`Are you sure you want to remove request #${reqId} from active queue?`)) return;

  const row = document.getElementById(`service-row-${reqId}`);
  if (row) {
    row.style.transition = 'all 0.3s ease';
    row.style.opacity = '0';
    setTimeout(() => row.remove(), 300);
    showToast(`Request #${reqId} deleted from moderation queue.`, 'error');
    prependLog(`Admin deleted request #${reqId}`, 'Manual moderation purge');
  }
}

// Inspect Request Modal
function inspectRequestModal(reqId, title, customer, category, confidence, urgency) {
  const modal = document.getElementById('request-detail-modal');
  if (!modal) return;

  document.getElementById('modal-req-id').textContent = reqId;
  document.getElementById('modal-req-title').textContent = title;
  document.getElementById('modal-req-customer').textContent = customer;
  document.getElementById('modal-req-category').textContent = category;
  document.getElementById('modal-req-confidence').textContent = confidence;
  document.getElementById('modal-req-urgency').textContent = urgency;

  modal.classList.add('active');
}

// Equipment Rental Moderation Filter Setup
function setupEquipmentFilters() {
  const searchInput = document.getElementById('equipment-search-input');
  const toolSelect = document.getElementById('equipment-tool-select');
  const districtSelect = document.getElementById('equipment-district-select');
  const cards = document.querySelectorAll('.equipment-card');

  function applyEquipmentFilters() {
    const query = (searchInput ? searchInput.value : '').toLowerCase().trim();
    const tool = toolSelect ? toolSelect.value : 'all';
    const district = districtSelect ? districtSelect.value : 'all';

    cards.forEach(card => {
      const cardCategory = card.getAttribute('data-cat') || '';
      const cardDistrict = card.getAttribute('data-district') || '';
      const text = card.textContent.toLowerCase();

      const matchesTool = (tool === 'all') || (cardCategory === tool);
      const matchesDistrict = (district === 'all') || (cardDistrict === district);
      const matchesQuery = (!query) || text.includes(query);

      if (matchesTool && matchesDistrict && matchesQuery) {
        card.style.display = '';
      } else {
        card.style.display = 'none';
      }
    });
  }

  if (searchInput) searchInput.addEventListener('input', applyEquipmentFilters);
  if (toolSelect) toolSelect.addEventListener('change', applyEquipmentFilters);
  if (districtSelect) districtSelect.addEventListener('change', applyEquipmentFilters);
}

document.addEventListener('DOMContentLoaded', () => {
  setupEquipmentFilters();
});

// Equipment Actions
function approveEquipmentListing(eqId, title) {
  const card = document.getElementById(`eq-card-${eqId}`);
  if (card) {
    showToast(`Equipment "${title}" (#${eqId}) approved for peer rental.`, 'success');
    const approveBtn = card.querySelector('.btn-eq-approve');
    if (approveBtn) {
      approveBtn.textContent = '✓ Approved';
      approveBtn.style.background = '#F1F5F9';
      approveBtn.style.color = '#475569';
      approveBtn.disabled = true;
    }
    prependLog(`Admin approved rental equipment #${eqId}`, title);
  }
}

function removeEquipmentListing(eqId, title) {
  if (!confirm(`Are you sure you want to remove equipment #${eqId} (${title}) from catalog?`)) return;

  const card = document.getElementById(`eq-card-${eqId}`);
  if (card) {
    card.style.transition = 'all 0.35s ease';
    card.style.opacity = '0';
    card.style.transform = 'scale(0.96)';
    setTimeout(() => card.remove(), 350);
    showToast(`Equipment #${eqId} removed from fleet catalog.`, 'error');
    prependLog(`Admin removed rental equipment #${eqId}`, `Equipment: ${title}`);
  }
}

function dismissEquipmentFlag(eqId, title) {
  const card = document.getElementById(`eq-card-${eqId}`);
  if (card) {
    const alertBox = card.querySelector('.equipment-flag-alert');
    if (alertBox) alertBox.remove();
    card.classList.remove('flagged');
    const actionsRow = card.querySelector('.equipment-actions-row');
    if (actionsRow) {
      actionsRow.innerHTML = `
        <div class="equipment-actions-left">
          <button type="button" class="btn-eq-approve" onclick="approveEquipmentListing('${eqId}', '${title}')"><span>&check;</span> Approve Listing</button>
        </div>
        <button type="button" class="btn-eq-remove-link" onclick="removeEquipmentListing('${eqId}', '${title}')">Remove Listing</button>
      `;
    }
    showToast(`Flag dismissed for #${eqId}. Listing cleared for approval.`, 'success');
    prependLog(`Admin dismissed flag on equipment #${eqId}`, title);
  }
}

function refreshEquipmentQueue() {
  const btn = document.getElementById('btn-refresh-eq');
  if (btn) {
    btn.innerHTML = '<span>⟳</span> Refreshing...';
    setTimeout(() => {
      btn.innerHTML = '<span>⟳</span> Refresh Queue';
      showToast('Equipment moderation queue updated from Sri Lanka Fleet API.', 'success');
    }, 600);
  }
}

// Reviews & Chat Moderation Filters Setup
function setupReviewsFilters() {
  const searchInput = document.getElementById('reviews-search-input');
  const chipBtns = document.querySelectorAll('.filter-chip-btn');
  const cards = document.querySelectorAll('.review-card-item');

  let activeChip = 'all';

  function applyReviewsFilter() {
    const query = (searchInput ? searchInput.value : '').toLowerCase().trim();

    cards.forEach(card => {
      const isFlagged = card.getAttribute('data-flagged') === '1';
      const rating = parseFloat(card.getAttribute('data-rating') || '5');
      const text = card.textContent.toLowerCase();

      let matchesChip = true;
      if (activeChip === 'flagged') matchesChip = isFlagged;
      else if (activeChip === '5stars') matchesChip = (rating >= 4.9);
      else if (activeChip === 'low') matchesChip = (rating <= 2.5);

      const matchesQuery = (!query) || text.includes(query);

      if (matchesChip && matchesQuery) {
        card.style.display = 'flex';
      } else {
        card.style.display = 'none';
      }
    });
  }

  if (searchInput) searchInput.addEventListener('input', applyReviewsFilter);

  chipBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      chipBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeChip = btn.getAttribute('data-chip') || 'all';
      applyReviewsFilter();
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  setupReviewsFilters();
});

// Review Moderation Actions
function approveReviewAction(revId) {
  const card = document.getElementById(`review-card-${revId}`);
  if (card) {
    showToast(`Review #${revId} approved and verified for public display.`, 'success');
    const keepBtn = card.querySelector('.btn-eq-approve');
    if (keepBtn) {
      keepBtn.textContent = '✓ Approved';
      keepBtn.disabled = true;
      keepBtn.style.background = '#F1F5F9';
      keepBtn.style.color = '#475569';
    }
    prependLog(`Admin approved review #${revId}`, 'Rating verified and published');
  }
}

function hideReviewAction(revId) {
  if (!confirm(`Are you sure you want to hide review #${revId} from public profile?`)) return;

  const card = document.getElementById(`review-card-${revId}`);
  if (card) {
    card.style.transition = 'all 0.3s ease';
    card.style.opacity = '0';
    setTimeout(() => card.remove(), 300);
    showToast(`Review #${revId} hidden by moderator.`, 'error');
    prependLog(`Admin hidden review #${revId}`, 'Moderator privacy/compliance override');
  }
}

function openChatInvestigation(jobId, customer, provider, reason) {
  const modal = document.getElementById('chat-investigation-modal');
  if (!modal) return;

  document.getElementById('modal-chat-job-id').textContent = jobId;
  document.getElementById('modal-chat-customer').textContent = customer;
  document.getElementById('modal-chat-provider').textContent = provider;
  document.getElementById('modal-chat-reason').textContent = reason;

  modal.classList.add('active');
}

function penalizeProvider(jobId) {
  if (!confirm(`Issue formal SLA non-compliance warning and freeze pending payouts for ${jobId}?`)) return;

  showToast(`Provider on ${jobId} penalized for off-platform payment solicitation.`, 'error');
  prependLog(`Admin issued penalty for ${jobId}`, 'Off-platform payment solicitation violation');
  const modal = document.getElementById('chat-investigation-modal');
  if (modal) modal.classList.remove('active');
}

// ============================================================================
// Admin Activity Logs & Audit Trail Filtering & Pagination
// ============================================================================
function setupAuditLogsControls() {
  const table = document.getElementById('audit-trail-table');
  if (!table) return;

  const searchInput = document.getElementById('audit-search-input');
  const topbarSearch = document.getElementById('topbar-audit-search');
  const dateSelect = document.getElementById('audit-date-filter');
  const adminSelect = document.getElementById('audit-admin-filter');
  const typePills = document.querySelectorAll('.audit-type-pill');
  const rows = Array.from(document.querySelectorAll('.audit-log-row'));
  const emptyState = document.getElementById('audit-empty-state');
  const showingText = document.getElementById('audit-showing-text');
  const prevBtn = document.getElementById('audit-prev-btn');
  const nextBtn = document.getElementById('audit-next-btn');
  const pageNumBtns = document.querySelectorAll('.audit-page-num[data-page="1"], .audit-page-num[data-page="2"]');

  const pageSize = 7;
  let activeCategory = 'all';
  let currentPage = 1;

  function applyAuditFilters(resetPage = true) {
    if (resetPage) currentPage = 1;

    const query = ((searchInput ? searchInput.value : '') || (topbarSearch ? topbarSearch.value : '')).toLowerCase().trim();
    const selectedDate = dateSelect ? dateSelect.value : '7d';
    const selectedAdmin = adminSelect ? adminSelect.value : 'all';

    const matchedRows = rows.filter(row => {
      const cat = row.getAttribute('data-category') || '';
      const admin = row.getAttribute('data-admin') || '';
      const range = row.getAttribute('data-range') || '7d';
      const text = row.textContent.toLowerCase();

      const matchesCat = activeCategory === 'all' || cat === activeCategory;
      const matchesAdmin = selectedAdmin === 'all' || admin === selectedAdmin;

      let matchesDate = true;
      if (selectedDate === 'today') {
        matchesDate = range === 'today';
      } else if (selectedDate === '7d') {
        matchesDate = range === 'today' || range === '7d';
      }

      const matchesQuery = !query || text.includes(query);

      return matchesCat && matchesAdmin && matchesDate && matchesQuery;
    });

    const totalMatched = matchedRows.length;
    const totalPages = Math.max(1, Math.ceil(totalMatched / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;

    const startIdx = (currentPage - 1) * pageSize;
    const endIdx = startIdx + pageSize;

    rows.forEach(row => {
      row.style.display = 'none';
    });

    matchedRows.slice(startIdx, endIdx).forEach(row => {
      row.style.display = 'table-row';
    });

    if (emptyState) {
      emptyState.style.display = totalMatched === 0 ? 'block' : 'none';
    }

    if (showingText) {
      if (totalMatched === 0) {
        showingText.innerHTML = 'Showing <strong>0</strong> log records';
      } else {
        const displayTotal = (activeCategory === 'all' && selectedAdmin === 'all' && selectedDate === '7d' && !query)
          ? 128
          : totalMatched;
        const from = startIdx + 1;
        const to = Math.min(endIdx, totalMatched);
        showingText.innerHTML = `Showing <strong>${from}</strong> to <strong>${to}</strong> of <strong>${displayTotal}</strong> log records`;
      }
    }

    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages;

    pageNumBtns.forEach(btn => {
      const p = parseInt(btn.getAttribute('data-page') || '1', 10);
      btn.classList.toggle('active', p === currentPage);
      btn.disabled = p > totalPages;
    });
  }

  typePills.forEach(pill => {
    pill.addEventListener('click', () => {
      typePills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      activeCategory = pill.getAttribute('data-category') || 'all';
      applyAuditFilters(true);
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      if (topbarSearch) topbarSearch.value = searchInput.value;
      applyAuditFilters(true);
    });
  }

  if (topbarSearch) {
    topbarSearch.addEventListener('input', () => {
      if (searchInput) searchInput.value = topbarSearch.value;
      applyAuditFilters(true);
    });
  }

  if (dateSelect) dateSelect.addEventListener('change', () => applyAuditFilters(true));
  if (adminSelect) adminSelect.addEventListener('change', () => applyAuditFilters(true));

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage--;
        applyAuditFilters(false);
      }
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      currentPage++;
      applyAuditFilters(false);
    });
  }

  pageNumBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const p = parseInt(btn.getAttribute('data-page') || '1', 10);
      currentPage = p;
      applyAuditFilters(false);
    });
  });

  applyAuditFilters(true);
}

document.addEventListener('DOMContentLoaded', () => {
  setupAuditLogsControls();
});

// ============================================================================
// Clean Printable PDF Report & Real CSV Export
// ============================================================================
function collectDashboardReportData() {
  const metrics = [];
  document.querySelectorAll('.metric-card').forEach(card => {
    const title = card.querySelector('.metric-title')?.textContent?.trim() || '';
    const value = card.querySelector('.metric-value')?.textContent?.trim() || '0';
    if (title) metrics.push({ title, value });
  });

  const provinces = [];
  document.querySelectorAll('.provincial-stat-box').forEach(box => {
    const name = box.querySelector('.provincial-name')?.textContent?.trim() || '';
    const count = box.querySelector('.provincial-count')?.textContent?.trim() || '0';
    if (name) provinces.push({ name, count });
  });

  const pendingProviders = [];
  document.querySelectorAll('.provider-item-card').forEach(card => {
    const name = card.querySelector('.provider-name')?.textContent?.trim() || '';
    const meta = card.querySelector('.provider-meta-row')?.textContent?.trim() || '';
    const details = Array.from(card.querySelectorAll('.detail-val')).map(el => el.textContent.trim());
    if (name) {
      pendingProviders.push({
        name,
        meta,
        phone: details[0] || '—',
        experience: details[1] || '—',
        nicStatus: details[2] || '—'
      });
    }
  });

  const recentLogs = [];
  document.querySelectorAll('.log-timeline-entry').forEach(entry => {
    const action = entry.querySelector('.log-action-text')?.textContent?.trim() || '';
    const time = entry.querySelector('.log-timestamp')?.textContent?.trim() || '';
    const detail = entry.querySelector('.log-subtext')?.textContent?.trim() || '';
    if (action) recentLogs.push({ action, time, detail });
  });

  return { metrics, provinces, pendingProviders, recentLogs };
}

function downloadDashboardCSV() {
  const data = collectDashboardReportData();
  const rows = [
    ['WedaLink Admin Dashboard Report'],
    ['Generated At', new Date().toLocaleString()],
    ['Generated By', 'A.K.N.M. Alahakoon'],
    [],
    ['SUMMARY METRICS'],
    ['Metric', 'Count']
  ];

  data.metrics.forEach(m => rows.push([m.title, m.value]));
  rows.push([], ['PROVIDERS BY PROVINCE'], ['Province', 'Count']);
  data.provinces.forEach(p => rows.push([p.name, p.count]));

  rows.push([], ['PENDING PROVIDER APPLICATIONS'], ['Name', 'Trade & Location', 'Phone', 'Experience', 'NIC Status']);
  data.pendingProviders.forEach(p => rows.push([p.name, p.meta, p.phone, p.experience, p.nicStatus]));

  rows.push([], ['RECENT ACTIVITY LOGS'], ['Action', 'Time', 'Details']);
  data.recentLogs.forEach(l => rows.push([l.action, l.time, l.detail]));

  const csvContent = rows
    .map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `WedaLink_Dashboard_Report_${dateStr}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function generateDashboardReport() {
  const data = collectDashboardReportData();
  const generatedAt = new Date().toLocaleString();

  const reportWin = window.open('', '_blank', 'width=900,height=750');
  if (!reportWin) {
    showToast('Please allow pop-ups to open the printable report.', 'error');
    return;
  }

  const metricsHtml = data.metrics.map(m => `
    <div class="kpi-box">
      <div class="kpi-val">${m.value}</div>
      <div class="kpi-lbl">${m.title}</div>
    </div>
  `).join('');

  const providersHtml = data.pendingProviders.length
    ? data.pendingProviders.map(p => `
        <tr>
          <td><strong>${p.name}</strong><br><small>${p.meta}</small></td>
          <td>${p.phone}</td>
          <td>${p.experience}</td>
          <td>${p.nicStatus}</td>
        </tr>
      `).join('')
    : '<tr><td colspan="4" style="text-align:center;color:#64748B;">No pending provider applications.</td></tr>';

  const logsHtml = data.recentLogs.length
    ? data.recentLogs.map(l => `
        <tr>
          <td>${l.action}</td>
          <td>${l.detail || '—'}</td>
          <td>${l.time}</td>
        </tr>
      `).join('')
    : '<tr><td colspan="3" style="text-align:center;color:#64748B;">No recent activity logs.</td></tr>';

  reportWin.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>WedaLink Admin Report - ${new Date().toISOString().slice(0, 10)}</title>
      <style>
        body { font-family: 'Segoe UI', Arial, sans-serif; color: #0F172A; margin: 32px; background: #fff; }
        .no-print { display: flex; gap: 10px; justify-content: flex-end; margin-bottom: 20px; padding-bottom: 14px; border-bottom: 1px solid #E2E8F0; }
        .btn { padding: 9px 16px; border-radius: 6px; font-size: 13px; font-weight: 600; cursor: pointer; border: 1px solid #CBD5E1; background: #F8FAFC; color: #0F172A; }
        .btn-primary { background: #1D4ED8; color: #fff; border-color: #1D4ED8; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0F172A; padding-bottom: 14px; margin-bottom: 24px; }
        .header h1 { margin: 0 0 4px 0; font-size: 22px; }
        .header p { margin: 0; font-size: 12px; color: #475569; }
        .meta { text-align: right; font-size: 12px; color: #475569; }
        .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 26px; }
        .kpi-box { border: 1px solid #CBD5E1; border-radius: 8px; padding: 14px; }
        .kpi-val { font-size: 24px; font-weight: 700; color: #0F172A; }
        .kpi-lbl { font-size: 12px; color: #475569; margin-top: 4px; }
        h2 { font-size: 15px; margin: 22px 0 10px 0; color: #1E293B; border-bottom: 1px solid #E2E8F0; padding-bottom: 6px; }
        table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-bottom: 18px; }
        th, td { border: 1px solid #E2E8F0; padding: 9px 10px; text-align: left; }
        th { background: #F8FAFC; font-weight: 600; color: #334155; }
        @media print { .no-print { display: none !important; } body { margin: 12mm; } }
      </style>
    </head>
    <body>
      <div class="no-print">
        <button class="btn" onclick="window.opener.downloadDashboardCSV()">Download CSV</button>
        <button class="btn btn-primary" onclick="window.print()">Print / Save as PDF</button>
      </div>

      <div class="header">
        <div>
          <h1>WedaLink Operations Summary Report</h1>
          <p>Admin Control Center &bull; Sri Lanka</p>
        </div>
        <div class="meta">
          <div><strong>Generated:</strong> ${generatedAt}</div>
          <div><strong>Admin:</strong> A.K.N.M. Alahakoon</div>
        </div>
      </div>

      <div class="kpi-grid">${metricsHtml}</div>

      <h2>Pending Provider Applications</h2>
      <table>
        <thead>
          <tr>
            <th>Provider</th>
            <th>Phone</th>
            <th>Experience</th>
            <th>NIC Status</th>
          </tr>
        </thead>
        <tbody>${providersHtml}</tbody>
      </table>

      <h2>Recent Admin Activity</h2>
      <table>
        <thead>
          <tr>
            <th>Action</th>
            <th>Details</th>
            <th>Time</th>
          </tr>
        </thead>
        <tbody>${logsHtml}</tbody>
      </table>
    </body>
    </html>
  `);
  reportWin.document.close();
}

// ============================================================================
// Export Service Listings Table to Real CSV
// ============================================================================
function exportServiceListingsCSV() {
  const rows = [
    ['Request ID', 'Posted', 'Customer', 'Location', 'Job Request', 'Category', 'Urgency', 'Status']
  ];

  const tableRows = document.querySelectorAll('#service-requests-table-body tr');
  tableRows.forEach(tr => {
    if (tr.style.display === 'none') return;
    const cells = tr.querySelectorAll('td');
    if (cells.length < 7) return;

    const reqId = tr.querySelector('.req-id-code')?.textContent?.trim() || '';
    const posted = tr.querySelector('.req-time-ago')?.textContent?.trim() || '';
    const customer = tr.querySelector('.table-provider-name')?.textContent?.trim() || '';
    const location = cells[4]?.textContent?.replace(/\s+/g, ' ').trim() || '';
    const jobTitle = tr.querySelector('.job-title-line')?.textContent?.trim() || '';
    const category = tr.querySelector('.ai-category-badge')?.textContent?.trim() || '';
    const urgency = cells[5]?.textContent?.trim() || '';
    const status = cells[6]?.textContent?.trim() || '';

    rows.push([reqId, posted, customer, location, jobTitle, category, urgency, status]);
  });

  if (rows.length <= 1) {
    showToast('No service requests available to export.', 'error');
    return;
  }

  const csvContent = rows
    .map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `WedaLink_Service_Listings_${dateStr}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  showToast('Service listings CSV downloaded.', 'success');
}

function exportEquipmentCSV() {
  const rows = [
    ['Equipment ID', 'Title', 'Model', 'Category', 'Daily Rate', 'Owner', 'Location', 'Status']
  ];

  document.querySelectorAll('.equipment-card').forEach(card => {
    if (card.style.display === 'none') return;
    const id = card.id.replace('eq-card-', '');
    const title = card.querySelector('.equipment-title')?.textContent?.trim() || '';
    const model = card.querySelector('.equipment-model-sub')?.textContent?.trim() || '—';
    const category = card.getAttribute('data-cat') || '';
    const price = card.querySelector('.equipment-price-badge')?.textContent?.replace(/\s+/g, ' ').trim() || '';
    const metaVals = Array.from(card.querySelectorAll('.equipment-meta-val')).map(el => el.textContent.trim());

    rows.push([id, title, model, category, price, metaVals[0] || '', metaVals[1] || '', metaVals[2] || '']);
  });

  if (rows.length <= 1) {
    showToast('No equipment items available to export.', 'error');
    return;
  }

  const csvContent = rows
    .map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `WedaLink_Equipment_Rentals_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  showToast('Equipment rentals CSV downloaded.', 'success');
}







