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

  // Daily Audit PDF Modal / Action
  const auditBtn = document.querySelector('#btn-daily-audit');
  const auditModal = document.querySelector('#audit-modal');
  const closeModalBtn = document.querySelector('.modal-close-btn');

  if (auditBtn && auditModal) {
    auditBtn.addEventListener('click', () => {
      auditModal.classList.add('active');
    });
  }

  if (closeModalBtn && auditModal) {
    closeModalBtn.addEventListener('click', () => {
      auditModal.classList.remove('active');
    });
  }

  window.addEventListener('click', (e) => {
    if (e.target === auditModal) {
      auditModal.classList.remove('active');
    }
  });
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




