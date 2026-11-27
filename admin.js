// ===== PURE CLARA – ADMIN PANEL =====
// Functions used by onclick attributes in admin.html are global on purpose.
//
// Everything edited here is published to the clara-offers-api Cloudflare
// Worker, so every visitor sees it:
//   /api/content    website text, prices, photos (one JSON document)
//   /api/images     uploaded photos
//   /api/offer      the live offer popup
//   /api/inquiries  contact-form requests
// The admin password is the Worker's OFFER_ADMIN_TOKEN secret.

'use strict';

// ── STATE ─────────────────────────────────────────────────────────
var _adminData       = null;
var _editingIndex    = null;
var _uploadedImages  = {};
var _uploadsInFlight = 0;
var _cloudInquiries  = [];
var _inquiries       = [];
var _inquiriesLoaded = false;
var _inquiriesLoading = false;
var _currentFilter   = 'all';
var _contentUpdatedAt = null;
var _publishing      = false;
var _publishQueued   = false;
var _publishFailed   = false;

var OFFER_SYNC_TOKEN_KEY = 'claraOfferSyncToken';
var LEGACY_HANDLED_KEY = 'claraLegacyHandled';

var STATUS_LABELS = { new: 'New', contacted: 'Contacted', quoted: 'Quote sent', won: 'Won', lost: 'Lost' };
var SUBJECT_LABELS = { dealership: 'Dealership', bulk: 'Bulk order', general: 'General' };
var TAB_TITLES = {
  dashboard: 'Dashboard', inquiries: 'Customer Requests', hero: 'Hero', products: 'Products & Prices',
  offers: 'Offer Popup', about: 'Our Story', benefits: 'Why CLARA', gallery: 'Gallery',
  testimonials: 'Reviews', contact: 'Contact & Social', dealer: 'Dealership', map: 'Factory Location',
  'ar-beverages': 'AR Beverages', footer: 'Footer', settings: 'Settings'
};

// ── HELPERS ───────────────────────────────────────────────────────
function _el(id)        { return document.getElementById(id); }
function _val(id)       { var el = _el(id); return el ? (el.value || '').trim() : ''; }
function _setVal(id, v) { var el = _el(id); if (el) el.value = (v === undefined || v === null) ? '' : v; }
function _setText(id, t){ var el = _el(id); if (el) el.textContent = (t === undefined || t === null) ? '' : t; }
function _clone(value)  { return JSON.parse(JSON.stringify(value)); }

function _escapeHtml(value) {
  return String(value === undefined || value === null ? '' : value).replace(/[&<>'"]/g, function(c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c];
  });
}
var e = _escapeHtml;

function _safeImageSrc(src) {
  var value = String(src || '');
  return /^(https?:\/\/|images\/|\/|data:image\/(png|jpe?g|webp|gif);base64,)/i.test(value) ? value : 'images/real/green-500ml.jpg';
}

function _showToast(msg, type) {
  var toast = _el('toast'); if (!toast) return;
  toast.textContent = msg;
  toast.className = 'toast show ' + (type || 'success');
  clearTimeout(_showToast._t);
  _showToast._t = setTimeout(function() { toast.classList.remove('show'); }, 3200);
}

function _timeAgo(ms) {
  if (!ms) return '';
  var seconds = Math.round((Date.now() - ms) / 1000);
  if (seconds < 45) return 'just now';
  var minutes = Math.round(seconds / 60);
  if (minutes < 60) return minutes + ' min ago';
  var hours = Math.round(minutes / 60);
  if (hours < 24) return hours + ' h ago';
  var days = Math.round(hours / 24);
  if (days < 7) return days + ' day' + (days === 1 ? '' : 's') + ' ago';
  return new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function _getData() { if (!_adminData) _adminData = getClaraData(); return _adminData; }
function _getOfferSyncToken() { try { return sessionStorage.getItem(OFFER_SYNC_TOKEN_KEY) || ''; } catch (err) { return ''; } }

function _api(name) {
  var paths = {
    offer: ['CLARA_OFFER_API_URL', '/api/offer'],
    inquiries: ['CLARA_INQUIRY_API_URL', '/api/inquiries'],
    content: ['CLARA_CONTENT_API_URL', '/api/content'],
    images: ['CLARA_IMAGES_API_URL', '/api/images']
  }[name];
  return claraApiUrl(paths[0], paths[1]);
}

// fetch() with the admin password. A 401 means the password was changed in
// Cloudflare, so the admin is sent back to the login screen.
function _authFetch(url, options) {
  var token = _getOfferSyncToken();
  if (!token) { _showLogin('Please log in again.'); return Promise.reject(new Error('no_token')); }
  options = options || {};
  options.headers = Object.assign({ 'Accept': 'application/json', 'Authorization': 'Bearer ' + token }, options.headers || {});
  return fetch(url, options).then(function(response) {
    if (response.status === 401) {
      _showLogin('The admin password was changed. Log in with the new password.');
      throw new Error('status_401');
    }
    if (!response.ok) throw new Error('status_' + response.status);
    return response.json();
  });
}

function _openModal()  { var m = _el('admin-modal'); if (m) { m.classList.add('open'); document.body.style.overflow = 'hidden'; } }
function closeAdminModal() { var m = _el('admin-modal'); if (m) { m.classList.remove('open'); document.body.style.overflow = ''; _editingIndex = null; } }

// ── AUTH ──────────────────────────────────────────────────────────
function _showLogin(message) {
  try { sessionStorage.removeItem(OFFER_SYNC_TOKEN_KEY); sessionStorage.removeItem('claraAdminLoggedIn'); } catch (err) {}
  var app = _el('admin-app'), screen = _el('login-screen');
  if (app) app.classList.add('hidden');
  if (screen) screen.classList.remove('hidden');
  _setVal('admin-pass', '');
  var errEl = _el('login-error');
  if (errEl) {
    if (message) { errEl.textContent = message; errEl.classList.add('show'); }
    else errEl.classList.remove('show');
  }
}

function _initAuth() {
  var loginForm = _el('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', function(event) {
      event.preventDefault();
      var token = _el('admin-pass') ? _el('admin-pass').value : '';
      var errEl = _el('login-error');
      var btn = _el('login-btn');
      function fail(message) {
        if (errEl) { errEl.textContent = message; errEl.classList.add('show'); }
        if (btn) { btn.textContent = 'Log in'; btn.disabled = false; }
      }
      if (!token) { fail('Enter the admin password.'); return; }
      if (btn) { btn.textContent = 'Checking…'; btn.disabled = true; }

      fetch(_api('inquiries'), { headers: { 'Accept': 'application/json', 'Authorization': 'Bearer ' + token } })
        .then(function(response) {
          if (response.status === 200) {
            sessionStorage.setItem(OFFER_SYNC_TOKEN_KEY, token);
            sessionStorage.setItem('claraAdminLoggedIn', '1');
            if (errEl) errEl.classList.remove('show');
            if (btn) { btn.textContent = 'Log in'; btn.disabled = false; }
            _showApp();
          } else if (response.status === 401) {
            fail('Wrong password. Try again.');
          } else if (response.status === 404) {
            fail('The Cloudflare Worker is out of date. Deploy worker/offer-sync-worker.js to clara-offers-api first.');
          } else {
            fail('The Cloudflare Worker returned an error (' + response.status + '). Check its deployment and KV binding.');
          }
        })
        .catch(function() { fail('Could not reach the Cloudflare Worker. Check your internet connection.'); });
    });
  }

  var logoutBtn = _el('logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', function() { _showLogin(); });

  if (sessionStorage.getItem('claraAdminLoggedIn') === '1' && _getOfferSyncToken()) _showApp();
}

function _showApp() {
  var screen = _el('login-screen'), app = _el('admin-app');
  if (screen) screen.classList.add('hidden');
  if (app) app.classList.remove('hidden');
  _adminData = getClaraData();
  var cached = getClaraContentCache();
  _contentUpdatedAt = cached ? cached.updatedAt : null;
  _loadAllTabs();
  _renderDashboard();
  _openTabFromHash();
  _loadCloudContent();
  refreshInquiries();
}

// ── CLOUD CONTENT ─────────────────────────────────────────────────
function _loadCloudContent() {
  _setPublishStatus('checking', 'Checking…');
  return fetch(_api('content'), { headers: { 'Accept': 'application/json' } })
    .then(function(response) {
      if (!response.ok) throw new Error('status_' + response.status);
      return response.json();
    })
    .then(function(payload) {
      var base = _clone(defaultClaraData);
      if (payload && payload.content) {
        _adminData = deepMerge(base, payload.content);
        _contentUpdatedAt = payload.updatedAt;
        saveClaraData(payload.content, payload.updatedAt);
      } else {
        _adminData = base;
        _contentUpdatedAt = null;
      }
      _setPublishStatus('ok');
      _loadAllTabs();
      _renderDashboard();
      _checkLegacyDraft();
    })
    .catch(function(err) {
      _setPublishStatus('error', err && err.message === 'status_404'
        ? 'Worker out of date'
        : 'Offline — showing saved copy');
    });
}

function _setPublishStatus(state, text) {
  var pill = _el('publish-status'); if (!pill) return;
  pill.className = 'publish-pill is-' + state;
  var label = text;
  if (!label) {
    label = _contentUpdatedAt ? 'Live · published ' + _timeAgo(_contentUpdatedAt) : 'Live · default content';
  }
  pill.querySelector('.pill-text').textContent = label;
  pill.title = state === 'error' ? 'Click to try publishing again' : 'Website publishing status';
  _setText('dash-published', _contentUpdatedAt ? _timeAgo(_contentUpdatedAt) : 'Never (showing defaults)');
}

// Photos chosen in the old admin panel were stored inside the content as
// base64 text. The Worker only accepts image links, so upload those first.
function _uploadInlineImages(content) {
  var jobs = [];
  function visit(holder, key) {
    if (holder && typeof holder[key] === 'string' && holder[key].indexOf('data:image/') === 0) {
      jobs.push(_dataUrlToBlob(holder[key]).then(_uploadImageBlob).then(function(url) { holder[key] = url; }));
    }
  }
  visit(content.hero, 'image');
  visit(content.about, 'image');
  (content.products || []).forEach(function(p) { visit(p, 'image'); });
  (content.gallery || []).forEach(function(g) { visit(g, 'image'); });
  (content.offers || []).forEach(function(o) { visit(o, 'image'); });
  return Promise.all(jobs).then(function() { return content; });
}

function _dataUrlToBlob(dataUrl) {
  return fetch(dataUrl).then(function(response) { return response.blob(); });
}

function _uploadImageBlob(blob) {
  return _authFetch(_api('images'), { method: 'POST', headers: { 'Content-Type': blob.type || 'image/jpeg' }, body: blob })
    .then(function(payload) {
      if (!payload || !payload.url) throw new Error('invalid_response');
      return payload.url;
    });
}

function publishContent() {
  if (_publishing) { _publishQueued = true; return Promise.resolve(false); }
  if (_uploadsInFlight > 0) {
    _showToast('⏳ Wait for the photo upload to finish, then save again.', 'error');
    return Promise.resolve(false);
  }
  _publishing = true;
  _setPublishStatus('saving', 'Publishing…');

  var content = _clone(_getData());
  if (content.map) delete content.map.apiKey;

  return _uploadInlineImages(content)
    .then(function(prepared) {
      // Keep the uploaded links in the admin copy too.
      _adminData = deepMerge(_clone(defaultClaraData), prepared);
      return _authFetch(_api('content'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: prepared })
      }).then(function(payload) {
        _contentUpdatedAt = payload.updatedAt || Date.now();
        saveClaraData(prepared, _contentUpdatedAt);
        _publishFailed = false;
        _setPublishStatus('ok');
        return true;
      });
    })
    .catch(function(err) {
      if (err && err.message === 'status_401') return false;
      _publishFailed = true;
      var reason = err && err.message === 'status_413' ? 'Too much content' : 'Not published — click to retry';
      _setPublishStatus('error', reason);
      _showToast('❌ Could not publish. Your change is kept here — click the red status to retry.', 'error');
      return false;
    })
    .then(function(ok) {
      _publishing = false;
      _renderDashboard();
      if (_publishQueued) { _publishQueued = false; return publishContent(); }
      return ok;
    });
}

function _saveAndNotify(msg) {
  return publishContent().then(function(ok) {
    if (ok) _showToast('✅ ' + (msg || 'Saved') + ' — live on the website');
    return ok;
  });
}

function _checkLegacyDraft() {
  var banner = _el('legacy-banner'); if (!banner) return;
  var legacy = getLegacyClaraDraft();
  var handled = false;
  try { handled = localStorage.getItem(LEGACY_HANDLED_KEY) === '1'; } catch (err) {}
  banner.classList.toggle('hidden', !legacy || handled);
}

function _publishLegacyDraft() {
  var legacy = getLegacyClaraDraft(); if (!legacy) return;
  if (!confirm('Publish the OLD edits from this computer?\n\nThis replaces the products, prices and photos currently on your live website.')) return;
  if (legacy.map && (legacy.map.latitude === 22.3072 || legacy.map.latitude === '22.3072')) delete legacy.map;
  if (legacy.map) delete legacy.map.apiKey;
  _adminData = deepMerge(_clone(defaultClaraData), legacy);
  _saveAndNotify('Your earlier edits were published').then(function(ok) {
    if (!ok) return;
    try { localStorage.setItem(LEGACY_HANDLED_KEY, '1'); localStorage.removeItem('claraData'); } catch (err) {}
    _checkLegacyDraft();
    _loadAllTabs();
  });
}

function _discardLegacyDraft() {
  try { localStorage.setItem(LEGACY_HANDLED_KEY, '1'); localStorage.removeItem('claraData'); } catch (err) {}
  _checkLegacyDraft();
}

// ── NAVIGATION ────────────────────────────────────────────────────
function _openTab(tab, options) {
  if (!_el('tab-' + tab)) tab = 'dashboard';
  document.querySelectorAll('.sidebar-link').forEach(function(link) { link.classList.toggle('active', link.dataset.tab === tab); });
  document.querySelectorAll('.tab-content').forEach(function(section) { section.classList.toggle('active', section.id === 'tab-' + tab); });
  _setText('topbar-title', TAB_TITLES[tab] || 'Dashboard');
  document.body.classList.remove('sidebar-open');
  if (!options || !options.keepHash) history.replaceState(null, '', '#' + tab);
  if (tab === 'inquiries') {
    if (options && options.filter) setInquiryFilter(options.filter);
    refreshInquiries();
  }
  if (tab === 'dashboard') _renderDashboard();
  var main = _el('admin-main'); if (main) main.scrollTop = 0;
  window.scrollTo(0, 0);
}

function _openTabFromHash() {
  var tab = (location.hash || '').replace('#', '');
  _openTab(TAB_TITLES[tab] ? tab : 'dashboard', { keepHash: true });
}

function _initNavigation() {
  document.querySelectorAll('.sidebar-link').forEach(function(link) {
    link.addEventListener('click', function(event) { event.preventDefault(); _openTab(this.dataset.tab); });
  });
  document.addEventListener('click', function(event) {
    var goto = event.target.closest('[data-goto]');
    if (goto) _openTab(goto.dataset.goto, { filter: goto.dataset.filter });

    var resultsDiv = _el('map-search-results');
    if (resultsDiv && !event.target.closest('.search-wrap')) resultsDiv.classList.add('hidden');
  });
  var menu = _el('menu-btn');
  if (menu) menu.addEventListener('click', function() { document.body.classList.toggle('sidebar-open'); });
  var scrim = _el('sidebar-scrim');
  if (scrim) scrim.addEventListener('click', function() { document.body.classList.remove('sidebar-open'); });

  var modal = _el('admin-modal');
  if (modal) modal.addEventListener('click', function(event) { if (event.target === this) closeAdminModal(); });
  document.addEventListener('keydown', function(event) { if (event.key === 'Escape') closeAdminModal(); });

  var pill = _el('publish-status');
  if (pill) pill.addEventListener('click', function() { if (_publishFailed) _saveAndNotify('Published'); });

  var legacyPublish = _el('legacy-publish');
  if (legacyPublish) legacyPublish.addEventListener('click', _publishLegacyDraft);
  var legacyDismiss = _el('legacy-dismiss');
  if (legacyDismiss) legacyDismiss.addEventListener('click', _discardLegacyDraft);

  document.querySelectorAll('#inquiry-filters .filter-btn').forEach(function(btn) {
    btn.addEventListener('click', function() { setInquiryFilter(this.dataset.status); });
  });

  window.addEventListener('beforeunload', function(event) {
    if (_publishFailed || _uploadsInFlight > 0) { event.preventDefault(); event.returnValue = ''; }
  });
}

// ── LOAD ALL TABS ─────────────────────────────────────────────────
function _loadAllTabs() {
  _loadHeroTab();
  _loadOffersTab();
  _loadAboutTab();
  _loadProductsTab();
  _loadBenefitsTab();
  _loadGalleryTab();
  _loadTestimonialsTab();
  _loadContactTab();
  _loadDealerTab();
  _loadFooterTab();
  _loadArBeveragesTab();
  _loadMapTab();
}

// ── DASHBOARD ─────────────────────────────────────────────────────
function _renderDashboard() {
  var d = _getData();
  var now = new Date();
  var hour = now.getHours();
  _setText('dash-greeting', hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening');
  _setText('dash-date', now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }));

  var active = (d.offers || []).find(function(o) { return o && o.enabled; });
  _setText('dash-offer', active ? active.title : 'Off');
  _setText('d-products-count', (d.products || []).length);
  _setText('d-gallery-count', (d.gallery || []).length);
  _setText('dash-phone', d.contact && d.contact.phone);
  _setText('dash-published', _contentUpdatedAt ? _timeAgo(_contentUpdatedAt) : 'Never (showing defaults)');

  var list = _inquiries;
  var weekAgo = Date.now() - 7 * 86400000;
  var twoWeeksAgo = Date.now() - 14 * 86400000;
  var count = function(fn) { return list.filter(fn).length; };
  var thisWeek = count(function(i) { return i.createdAt && i.createdAt >= weekAgo; });
  var lastWeek = count(function(i) { return i.createdAt && i.createdAt >= twoWeeksAgo && i.createdAt < weekAgo; });

  if (_inquiriesLoaded) {
    _setText('kpi-new', count(function(i) { return i.status === 'new'; }));
    _setText('kpi-week', thisWeek);
    _setText('kpi-quoted', count(function(i) { return i.status === 'quoted'; }));
    _setText('kpi-won', count(function(i) { return i.status === 'won'; }));
    var diff = thisWeek - lastWeek;
    _setText('kpi-week-foot', diff === 0 ? 'Same as the week before' : (diff > 0 ? '▲ ' + diff : '▼ ' + Math.abs(diff)) + ' vs the week before');
  }

  // Bar chart: requests per day for the last 14 days.
  var chart = _el('dash-chart');
  if (chart) {
    var days = [];
    for (var i = 13; i >= 0; i--) {
      var day = new Date(); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() - i);
      days.push({ start: day.getTime(), label: day, count: 0 });
    }
    list.forEach(function(inq) {
      if (!inq.createdAt) return;
      for (var j = days.length - 1; j >= 0; j--) {
        if (inq.createdAt >= days[j].start) { if (j === days.length - 1 || inq.createdAt < days[j + 1].start) days[j].count++; break; }
      }
    });
    var max = Math.max.apply(null, days.map(function(x) { return x.count; }).concat([1]));
    var total = days.reduce(function(sum, x) { return sum + x.count; }, 0);
    _setText('dash-chart-total', total + ' total');
    chart.innerHTML = days.map(function(x, index) {
      var label = x.label.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      var isToday = index === days.length - 1;
      return '<div class="bar' + (isToday ? ' today' : '') + '" title="' + e(label + ': ' + x.count) + '">' +
        '<span class="bar-count">' + (x.count || '') + '</span>' +
        '<span class="bar-fill" style="height:' + Math.max(4, Math.round(x.count / max * 100)) + '%"></span>' +
        '<span class="bar-label">' + (isToday ? 'Today' : x.label.getDate()) + '</span></div>';
    }).join('');
  }

  // Requests by type.
  var types = _el('dash-types');
  if (types) {
    var totals = { bulk: 0, dealership: 0, general: 0 };
    list.forEach(function(inq) { var key = totals.hasOwnProperty(inq.subject) ? inq.subject : 'general'; totals[key]++; });
    var all = Math.max(1, list.length);
    types.innerHTML = Object.keys(totals).map(function(key) {
      var pct = Math.round(totals[key] / all * 100);
      return '<div class="type-row"><div class="type-top"><span>' + e(SUBJECT_LABELS[key]) + '</span><strong>' + totals[key] + '</strong></div>' +
        '<div class="type-track"><span class="type-fill type-' + key + '" style="width:' + (list.length ? pct : 0) + '%"></span></div></div>';
    }).join('') + (list.length ? '' : '<p class="muted small">No requests yet.</p>');
  }

  // Latest five requests.
  var recent = _el('dash-recent');
  if (recent) {
    if (!_inquiriesLoaded) { recent.innerHTML = '<p class="muted small">Loading…</p>'; }
    else if (!list.length) { recent.innerHTML = '<div class="empty-mini">No requests yet. They appear here as soon as someone uses the website form.</div>'; }
    else {
      recent.innerHTML = list.slice(0, 5).map(function(inq) {
        return '<button class="recent-row" data-goto="inquiries" data-filter="all">' +
          '<span class="avatar">' + e((inq.name || '?').charAt(0).toUpperCase()) + '</span>' +
          '<span class="recent-main"><strong>' + e(inq.name || 'Anonymous') + '</strong><span>' + e(SUBJECT_LABELS[inq.subject] || 'General') + ' · ' + e(_timeAgo(inq.createdAt) || inq.date || '') + '</span></span>' +
          '<span class="status-chip s-' + e(inq.status) + '">' + e(STATUS_LABELS[inq.status] || 'New') + '</span></button>';
      }).join('');
    }
  }
}

function _updateInquiryBadge() {
  var badge = _el('inquiry-count-badge'); if (!badge) return;
  var newCount = _inquiries.filter(function(i) { return i.status === 'new'; }).length;
  badge.textContent = newCount;
  badge.style.display = newCount > 0 ? 'inline-flex' : 'none';
}

// ── IMAGE UPLOADER ────────────────────────────────────────────────
function _imageUploaderHTML(key, currentSrc, label) {
  return '<div class="img-uploader" id="uploader-' + e(key) + '">' +
    '<label class="img-preview-wrap" for="file-' + e(key) + '">' +
      '<img class="img-preview" id="preview-' + e(key) + '" src="' + e(_safeImageSrc(currentSrc)) + '" alt="" />' +
      '<span class="img-overlay">Change photo</span>' +
    '</label>' +
    '<div class="img-uploader-info">' +
      '<span class="img-label">' + e(label || 'Photo') + '</span>' +
      '<label class="btn-secondary btn-sm" for="file-' + e(key) + '">Choose photo</label>' +
      '<input type="file" id="file-' + e(key) + '" class="file-input" accept="image/jpeg,image/png,image/webp" />' +
      '<span class="img-status" id="status-' + e(key) + '">JPG, PNG or WebP. Large photos are resized automatically.</span>' +
    '</div></div>';
}

// Resizes a photo in the browser (max 1800 px) before uploading it.
function _prepareImage(file) {
  return new Promise(function(resolve, reject) {
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function() {
      var max = 1800;
      var scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      if (scale === 1 && file.size < 900 * 1024) { URL.revokeObjectURL(url); resolve(file); return; }
      var canvas = document.createElement('canvas');
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      var type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      canvas.toBlob(function(blob) { blob ? resolve(blob) : reject(new Error('resize_failed')); }, type, 0.86);
    };
    img.onerror = function() { URL.revokeObjectURL(url); reject(new Error('not_an_image')); };
    img.src = url;
  });
}

function _bindImageUpload(key) {
  var input = _el('file-' + key), preview = _el('preview-' + key), status = _el('status-' + key);
  if (!input) return;
  input.addEventListener('change', function() {
    var file = this.files[0]; if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { status.textContent = '⚠️ Please choose a JPG, PNG or WebP photo.'; status.className = 'img-status bad'; return; }
    if (file.size > 20 * 1024 * 1024) { status.textContent = '⚠️ This photo is larger than 20 MB.'; status.className = 'img-status bad'; return; }
    if (preview) preview.src = URL.createObjectURL(file);
    status.textContent = '⏳ Uploading…'; status.className = 'img-status';
    _uploadsInFlight++;
    _prepareImage(file)
      .then(function(blob) {
        if (blob.size > 4 * 1024 * 1024) throw new Error('too_large');
        return _uploadImageBlob(blob);
      })
      .then(function(url) {
        _uploadedImages[key] = url;
        status.textContent = '✅ Uploaded. Press Save to publish it.'; status.className = 'img-status ok';
      })
      .catch(function(err) {
        status.textContent = err && err.message === 'too_large' ? '❌ Photo is still too large after resizing.' : '❌ Upload failed. Check the Worker and try again.';
        status.className = 'img-status bad';
      })
      .then(function() { _uploadsInFlight--; });
  });
}

// ── HERO ──────────────────────────────────────────────────────────
function _loadHeroTab() {
  var d = _getData();
  _setVal('hero-tagline', d.hero.tagline);
  _setVal('hero-badge', d.hero.badge);
  var wrap = _el('hero-img-uploader');
  if (wrap) { wrap.innerHTML = _imageUploaderHTML('hero-bottle', d.hero.image, 'Hero bottle photo (portrait works best)'); _bindImageUpload('hero-bottle'); }
}
function saveHero() {
  var d = _getData();
  if (_uploadedImages['hero-bottle']) d.hero.image = _uploadedImages['hero-bottle'];
  d.hero.tagline = _val('hero-tagline');
  d.hero.badge = _val('hero-badge');
  _saveAndNotify('Hero saved');
}

// ── OFFERS ────────────────────────────────────────────────────────
function _isSafeOfferLink(value) { return !value || /^(https?:\/\/|\/|#)/i.test(value); }

function _setOfferSyncStatus(message, type) {
  var status = _el('offer-sync-status'); if (!status) return;
  status.textContent = message;
  status.className = 'sync-status' + (type ? ' ' + type : '');
}

function _activeOfferForPublishing() {
  return (_getData().offers || []).find(function(offer) { return offer && offer.enabled; }) || null;
}

function publishOfferToAllDevices() {
  _setOfferSyncStatus('Publishing the offer popup…');
  return _authFetch(_api('offer'), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ offer: _activeOfferForPublishing() })
  })
    .then(function(payload) {
      _setOfferSyncStatus(payload.offer ? '✅ "' + payload.offer.title + '" is live on every device.' : '✅ The offer popup is turned off for every visitor.', 'success');
      return true;
    })
    .catch(function(err) {
      if (err && err.message === 'status_401') return false;
      _setOfferSyncStatus('❌ Could not publish the offer. Check the Worker, then press "Publish the live offer again".', 'error');
      return false;
    });
}

function _loadOffersTab() {
  var d = _getData();
  if (!Array.isArray(d.offers)) d.offers = [];
  var list = _el('offers-list'); if (!list) return;
  if (!d.offers.length) {
    list.innerHTML = '<div class="empty-state"><strong>No offers yet</strong><p>Create an offer, then switch it on when you want visitors to see it.</p></div>';
    return;
  }
  list.innerHTML = d.offers.map(function(offer, index) {
    var thumb = offer.image ? '<img class="item-thumb" src="' + e(_safeImageSrc(offer.image)) + '" alt="" />' : '<div class="item-icon">%</div>';
    return '<div class="item-row' + (offer.enabled ? ' is-live' : '') + '">' + thumb +
      '<div class="item-info"><strong>' + e(offer.title || 'Untitled offer') + '</strong><span>' + e(offer.description || 'No description') + '</span></div>' +
      '<label class="switch" title="' + (offer.enabled ? 'Turn off' : 'Turn on') + '"><input type="checkbox"' + (offer.enabled ? ' checked' : '') + ' onchange="toggleOffer(' + index + ')" /><span></span><em>' + (offer.enabled ? 'Live' : 'Off') + '</em></label>' +
      '<div class="item-actions">' +
        '<button class="icon-btn" onclick="editOffer(' + index + ')" aria-label="Edit">✎</button>' +
        '<button class="icon-btn danger" onclick="deleteOffer(' + index + ')" aria-label="Delete">🗑</button>' +
      '</div></div>';
  }).join('');
}

function openAddOffer() { _editingIndex = null; _openOfferModal(null); }
function editOffer(index) { _editingIndex = index; _openOfferModal(_getData().offers[index]); }

function _openOfferModal(offer) {
  var content = _el('modal-form-content'); if (!content) return;
  content.innerHTML =
    '<h2 class="modal-title">' + (offer ? 'Edit offer' : 'New offer') + '</h2>' +
    '<div class="form-group"><label for="mo-title">Title</label><input type="text" id="mo-title" class="form-input" placeholder="e.g. Diwali 10% off on bulk orders" value="' + e(offer ? offer.title : '') + '" /></div>' +
    '<div class="form-group"><label for="mo-description">Description</label><textarea id="mo-description" class="form-input form-textarea" rows="3">' + e(offer ? offer.description : '') + '</textarea></div>' +
    '<div class="form-row">' +
      '<div class="form-group"><label for="mo-button-text">Button text</label><input type="text" id="mo-button-text" class="form-input" value="' + e(offer ? offer.buttonText : 'Plan an order') + '" /></div>' +
      '<div class="form-group"><label for="mo-button-link">Button link</label><input type="text" id="mo-button-link" class="form-input" placeholder="#bulk-order" value="' + e(offer ? offer.buttonLink : '#bulk-order') + '" /></div>' +
    '</div>' +
    '<div class="form-group"><label for="mo-image">Image link (optional)</label><input type="text" id="mo-image" class="form-input" placeholder="https://… or images/…" value="' + e(offer ? offer.image : '') + '" /></div>' +
    '<label class="check-row"><input type="checkbox" id="mo-enabled"' + (offer && offer.enabled ? ' checked' : '') + ' /> Show this offer on the website now</label>' +
    '<p class="modal-help">Only one offer can be live. Turning this on turns the others off.</p>' +
    '<div class="modal-actions"><button class="btn-quiet" onclick="closeAdminModal()">Cancel</button><button class="btn-primary" onclick="saveOffer()">Save offer</button></div>';
  _openModal();
}

function _afterOfferChange(message) {
  _saveAndNotify(message);
  publishOfferToAllDevices();
  _loadOffersTab();
  _renderDashboard();
}

function saveOffer() {
  var d = _getData();
  if (!Array.isArray(d.offers)) d.offers = [];
  var title = _val('mo-title');
  var buttonLink = _val('mo-button-link');
  var image = _val('mo-image');
  if (!title) { _showToast('❌ Add a title', 'error'); return; }
  if (!_isSafeOfferLink(buttonLink)) { _showToast('❌ Button link must start with https://, / or #', 'error'); return; }
  if (image && !/^(https?:\/\/|images\/|\/)/i.test(image)) { _showToast('❌ Image link must start with https://, / or images/', 'error'); return; }
  var enabled = !!(_el('mo-enabled') && _el('mo-enabled').checked);
  if (enabled) d.offers.forEach(function(existing, index) { if (index !== _editingIndex) existing.enabled = false; });
  var prior = _editingIndex !== null ? d.offers[_editingIndex] : null;
  var offer = {
    id: prior ? prior.id : Date.now(),
    title: title,
    description: _val('mo-description'),
    buttonText: _val('mo-button-text') || 'Explore Products',
    buttonLink: buttonLink || '#products',
    image: image,
    enabled: enabled,
    updatedAt: Date.now()
  };
  if (_editingIndex !== null) d.offers[_editingIndex] = offer; else d.offers.push(offer);
  closeAdminModal();
  _afterOfferChange(enabled ? 'Offer saved and live' : 'Offer saved (off)');
}

function toggleOffer(index) {
  var d = _getData();
  if (!Array.isArray(d.offers) || !d.offers[index]) return;
  var offer = d.offers[index];
  var enabling = !offer.enabled;
  if (enabling) d.offers.forEach(function(item, i) { item.enabled = i === index; });
  else offer.enabled = false;
  offer.updatedAt = Date.now();
  _afterOfferChange(enabling ? 'Offer is live' : 'Offer turned off');
}

function deleteOffer(index) {
  var d = _getData();
  if (!Array.isArray(d.offers) || !d.offers[index]) return;
  if (!confirm('Delete the offer "' + (d.offers[index].title || 'Untitled') + '"?')) return;
  d.offers.splice(index, 1);
  _afterOfferChange('Offer deleted');
}

// ── ABOUT ─────────────────────────────────────────────────────────
function _loadAboutTab() {
  var d = _getData();
  _setVal('about-desc-input', d.about.description);
  var wrap = _el('about-img-uploader');
  if (wrap) { wrap.innerHTML = _imageUploaderHTML('about-img', d.about.image, 'Story photo'); _bindImageUpload('about-img'); }
}
function saveAbout() {
  var d = _getData();
  if (_uploadedImages['about-img']) d.about.image = _uploadedImages['about-img'];
  d.about.description = _val('about-desc-input');
  _saveAndNotify('Story saved');
}

// ── REORDER (shared) ──────────────────────────────────────────────
function moveItem(listName, index, delta) {
  var list = _getData()[listName];
  var target = index + delta;
  if (!list || target < 0 || target >= list.length) return;
  var item = list.splice(index, 1)[0];
  list.splice(target, 0, item);
  _loadAllTabs();
  _saveAndNotify('Order updated');
}

function _moveButtons(listName, index, length) {
  return '<button class="icon-btn" onclick="moveItem(\'' + listName + '\',' + index + ',-1)" aria-label="Move up"' + (index === 0 ? ' disabled' : '') + '>↑</button>' +
    '<button class="icon-btn" onclick="moveItem(\'' + listName + '\',' + index + ',1)" aria-label="Move down"' + (index === length - 1 ? ' disabled' : '') + '>↓</button>';
}

// ── PRODUCTS ──────────────────────────────────────────────────────
function _loadProductsTab() {
  var d = _getData();
  var list = _el('products-list'); if (!list) return;
  if (!d.products.length) { list.innerHTML = '<div class="empty-state"><strong>No products</strong><p>Add your first product.</p></div>'; return; }
  list.innerHTML = d.products.map(function(p, i) {
    return '<article class="media-card">' +
      '<div class="media-img"><img src="' + e(_safeImageSrc(p.image)) + '" alt="" loading="lazy" />' + (p.badge ? '<span class="media-badge">' + e(p.badge) + '</span>' : '') + '</div>' +
      '<div class="media-body"><strong>' + e(p.name) + '</strong><span>' + e(p.shortDesc) + '</span>' +
        '<div class="media-foot"><span class="price">' + e(p.price) + '</span>' +
        '<div class="item-actions">' + _moveButtons('products', i, d.products.length) +
          '<button class="icon-btn" onclick="editProduct(' + i + ')" aria-label="Edit">✎</button>' +
          '<button class="icon-btn danger" onclick="deleteProduct(' + i + ')" aria-label="Delete">🗑</button></div></div>' +
      '</div></article>';
  }).join('');
}

function openAddProduct() { _editingIndex = null; _openProductModal(null); }
function editProduct(i)   { _editingIndex = i; _openProductModal(_getData().products[i]); }
function deleteProduct(i) {
  var p = _getData().products[i];
  if (!confirm('Delete "' + p.name + '" from the website?')) return;
  _getData().products.splice(i, 1);
  _loadProductsTab();
  _saveAndNotify('Product deleted');
}

function _openProductModal(p) {
  var imgKey = 'product-img-' + (p ? p.id : 'new');
  delete _uploadedImages[imgKey];
  var specsText = p ? p.specs.map(function(s) { return s.label + ': ' + s.value; }).join('\n')
    : 'Volume: 500 ml\nEdition: Green Haven\nSource: Narmada foothills\nType: Non-Carbonated\nCertification: BIS Certified\nPackaging: PET Bottle';
  var content = _el('modal-form-content'); if (!content) return;
  content.innerHTML =
    '<h2 class="modal-title">' + (p ? 'Edit product' : 'New product') + '</h2>' +
    _imageUploaderHTML(imgKey, p ? p.image : null, 'Product photo') +
    '<div class="form-row mt-1">' +
      '<div class="form-group"><label for="mp-name">Name</label><input type="text" id="mp-name" class="form-input" placeholder="Green Haven 500ml" value="' + e(p ? p.name : '') + '" /></div>' +
      '<div class="form-group"><label for="mp-price">Price</label><input type="text" id="mp-price" class="form-input" placeholder="₹15" value="' + e(p ? p.price : '₹') + '" /></div>' +
    '</div>' +
    '<div class="form-row">' +
      '<div class="form-group"><label for="mp-badge">Badge</label><input type="text" id="mp-badge" class="form-input" placeholder="Bestseller" value="' + e(p ? p.badge : '') + '" /></div>' +
      '<div class="form-group"><label for="mp-short">Short line</label><input type="text" id="mp-short" class="form-input" value="' + e(p ? p.shortDesc : '') + '" /></div>' +
    '</div>' +
    '<div class="form-group"><label for="mp-desc">Full description</label><textarea id="mp-desc" class="form-input form-textarea" rows="3">' + e(p ? p.description : '') + '</textarea></div>' +
    '<div class="form-group"><label for="mp-specs">Specs (one per line, "Label: Value")</label><textarea id="mp-specs" class="form-input form-textarea mono" rows="5">' + e(specsText) + '</textarea></div>' +
    '<input type="hidden" id="mp-imgkey" value="' + e(imgKey) + '" />' +
    '<div class="modal-actions"><button class="btn-quiet" onclick="closeAdminModal()">Cancel</button><button class="btn-primary" onclick="saveProduct()">Save &amp; publish</button></div>';
  _bindImageUpload(imgKey);
  _openModal();
}

function saveProduct() {
  var d = _getData();
  var imgKey = _val('mp-imgkey');
  var name = _val('mp-name');
  if (!name) { _showToast('❌ Add a product name', 'error'); return; }
  var price = _val('mp-price');
  if (!/\d/.test(price)) { _showToast('❌ Add a price, e.g. ₹20', 'error'); return; }
  var specs = _val('mp-specs').split('\n').filter(function(l) { return l.indexOf(':') > 0; }).map(function(l) {
    var idx = l.indexOf(':'); return { label: l.slice(0, idx).trim(), value: l.slice(idx + 1).trim() };
  });
  var prior = _editingIndex !== null ? d.products[_editingIndex] : null;
  var product = {
    id: prior ? prior.id : Date.now(),
    image: _uploadedImages[imgKey] || (prior ? prior.image : 'images/real/green-500ml.jpg'),
    badge: _val('mp-badge'), name: name,
    shortDesc: _val('mp-short'), description: _val('mp-desc'),
    specs: specs, price: price, available: true
  };
  if (prior) d.products[_editingIndex] = product; else d.products.push(product);
  closeAdminModal();
  _loadProductsTab();
  _saveAndNotify('Product saved');
}

// ── BENEFITS ──────────────────────────────────────────────────────
function saveWhyImage() {
  if (!_uploadedImages['why-img']) { _showToast('❌ Choose a photo first', 'error'); return; }
  var d = _getData();
  d.why = Object.assign({}, d.why, { image: _uploadedImages['why-img'] });
  _saveAndNotify('Why CLARA photo saved');
}

function _loadBenefitsTab() {
  var d = _getData();
  var whyWrap = _el('why-img-uploader');
  if (whyWrap) { whyWrap.innerHTML = _imageUploaderHTML('why-img', d.why && d.why.image, 'Large "Why CLARA" card (portrait works best)'); _bindImageUpload('why-img'); }
  var list = _el('benefits-list'); if (!list) return;
  list.innerHTML = d.benefits.map(function(b, i) {
    return '<div class="item-row"><div class="item-icon">' + e(b.icon) + '</div>' +
      '<div class="item-info"><strong>' + e(b.title) + (i === 0 ? ' <span class="tag">Large card</span>' : '') + '</strong><span>' + e(b.desc) + '</span></div>' +
      '<div class="item-actions">' + _moveButtons('benefits', i, d.benefits.length) +
        '<button class="icon-btn" onclick="editBenefit(' + i + ')" aria-label="Edit">✎</button>' +
        '<button class="icon-btn danger" onclick="deleteBenefit(' + i + ')" aria-label="Delete">🗑</button></div></div>';
  }).join('') || '<div class="empty-state"><strong>No benefits</strong></div>';
}
function openAddBenefit() { _editingIndex = null; _openBenefitModal(null); }
function editBenefit(i)   { _editingIndex = i; _openBenefitModal(_getData().benefits[i]); }
function deleteBenefit(i) { if (!confirm('Delete this benefit?')) return; _getData().benefits.splice(i, 1); _loadBenefitsTab(); _saveAndNotify('Benefit deleted'); }
function _openBenefitModal(b) {
  var content = _el('modal-form-content'); if (!content) return;
  content.innerHTML =
    '<h2 class="modal-title">' + (b ? 'Edit benefit' : 'New benefit') + '</h2>' +
    '<div class="form-row">' +
      '<div class="form-group narrow-field"><label for="mb-icon">Emoji</label><input type="text" id="mb-icon" class="form-input" value="' + e(b ? b.icon : '💧') + '" /></div>' +
      '<div class="form-group"><label for="mb-title">Title</label><input type="text" id="mb-title" class="form-input" value="' + e(b ? b.title : '') + '" /></div>' +
    '</div>' +
    '<div class="form-group"><label for="mb-desc">Description</label><textarea id="mb-desc" class="form-input form-textarea" rows="3">' + e(b ? b.desc : '') + '</textarea></div>' +
    '<div class="modal-actions"><button class="btn-quiet" onclick="closeAdminModal()">Cancel</button><button class="btn-primary" onclick="saveBenefit()">Save &amp; publish</button></div>';
  _openModal();
}
function saveBenefit() {
  var title = _val('mb-title'); if (!title) { _showToast('❌ Add a title', 'error'); return; }
  var b = { icon: _val('mb-icon') || '💧', title: title, desc: _val('mb-desc') };
  if (_editingIndex !== null) _getData().benefits[_editingIndex] = b; else _getData().benefits.push(b);
  closeAdminModal(); _loadBenefitsTab(); _saveAndNotify('Benefit saved');
}

// ── GALLERY ───────────────────────────────────────────────────────
function _loadGalleryTab() {
  var d = _getData();
  var list = _el('gallery-list'); if (!list) return;
  list.innerHTML = d.gallery.map(function(g, i) {
    return '<article class="media-card wide">' +
      '<div class="media-img"><img src="' + e(_safeImageSrc(g.image)) + '" alt="" loading="lazy" /></div>' +
      '<div class="media-body"><strong>' + e(g.title) + '</strong><span>' + e(g.subtitle) + '</span>' +
        '<div class="media-foot"><span class="muted small">Slide ' + (i + 1) + '</span><div class="item-actions">' + _moveButtons('gallery', i, d.gallery.length) +
          '<button class="icon-btn" onclick="editGallery(' + i + ')" aria-label="Edit">✎</button>' +
          '<button class="icon-btn danger" onclick="deleteGallery(' + i + ')" aria-label="Delete">🗑</button></div></div>' +
      '</div></article>';
  }).join('') || '<div class="empty-state"><strong>No slides</strong></div>';
}
function openAddGallery() { _editingIndex = null; _openGalleryModal(null); }
function editGallery(i)   { _editingIndex = i; _openGalleryModal(_getData().gallery[i]); }
function deleteGallery(i) { if (!confirm('Delete this slide?')) return; _getData().gallery.splice(i, 1); _loadGalleryTab(); _saveAndNotify('Slide deleted'); }
function _openGalleryModal(g) {
  var imgKey = 'gallery-img-' + (_editingIndex !== null ? _editingIndex : 'new');
  delete _uploadedImages[imgKey];
  var content = _el('modal-form-content'); if (!content) return;
  content.innerHTML =
    '<h2 class="modal-title">' + (g ? 'Edit slide' : 'New slide') + '</h2>' +
    _imageUploaderHTML(imgKey, g ? g.image : null, 'Slide photo (landscape)') +
    '<div class="form-row mt-1">' +
      '<div class="form-group"><label for="mg-title">Title</label><input type="text" id="mg-title" class="form-input" value="' + e(g ? g.title : '') + '" /></div>' +
      '<div class="form-group"><label for="mg-subtitle">Second line (italic)</label><input type="text" id="mg-subtitle" class="form-input" value="' + e(g ? g.subtitle : '') + '" /></div>' +
    '</div>' +
    '<input type="hidden" id="mg-imgkey" value="' + e(imgKey) + '" />' +
    '<div class="modal-actions"><button class="btn-quiet" onclick="closeAdminModal()">Cancel</button><button class="btn-primary" onclick="saveGallery()">Save &amp; publish</button></div>';
  _bindImageUpload(imgKey); _openModal();
}
function saveGallery() {
  var imgKey = _val('mg-imgkey');
  var prior = _editingIndex !== null ? _getData().gallery[_editingIndex] : null;
  if (!prior && !_uploadedImages[imgKey]) { _showToast('❌ Choose a photo for the new slide', 'error'); return; }
  var slide = { image: _uploadedImages[imgKey] || prior.image, title: _val('mg-title'), subtitle: _val('mg-subtitle') };
  if (prior) _getData().gallery[_editingIndex] = slide; else _getData().gallery.push(slide);
  closeAdminModal(); _loadGalleryTab(); _saveAndNotify('Slide saved');
}

// ── TESTIMONIALS ──────────────────────────────────────────────────
function _loadTestimonialsTab() {
  var d = _getData();
  var list = _el('testimonials-list'); if (!list) return;
  list.innerHTML = d.testimonials.map(function(t, i) {
    return '<div class="item-row"><div class="item-icon avatar">' + e((t.name || '?').charAt(0)) + '</div>' +
      '<div class="item-info"><strong>' + e(t.name) + ' <span class="stars">' + '★'.repeat(Math.max(1, Math.min(5, t.rating || 5))) + '</span></strong><span>' + e(t.role) + ' — “' + e(t.text) + '”</span></div>' +
      '<div class="item-actions">' + _moveButtons('testimonials', i, d.testimonials.length) +
        '<button class="icon-btn" onclick="editTestimonial(' + i + ')" aria-label="Edit">✎</button>' +
        '<button class="icon-btn danger" onclick="deleteTestimonial(' + i + ')" aria-label="Delete">🗑</button></div></div>';
  }).join('') || '<div class="empty-state"><strong>No reviews</strong><p>Google reviews are shown automatically when available.</p></div>';
}
function openAddTestimonial() { _editingIndex = null; _openTestimonialModal(null); }
function editTestimonial(i)   { _editingIndex = i; _openTestimonialModal(_getData().testimonials[i]); }
function deleteTestimonial(i) { if (!confirm('Delete this review?')) return; _getData().testimonials.splice(i, 1); _loadTestimonialsTab(); _saveAndNotify('Review deleted'); }
function _openTestimonialModal(t) {
  var content = _el('modal-form-content'); if (!content) return;
  content.innerHTML =
    '<h2 class="modal-title">' + (t ? 'Edit review' : 'New review') + '</h2>' +
    '<div class="form-row">' +
      '<div class="form-group"><label for="mt-name">Customer name</label><input type="text" id="mt-name" class="form-input" value="' + e(t ? t.name : '') + '" /></div>' +
      '<div class="form-group"><label for="mt-role">Role / city</label><input type="text" id="mt-role" class="form-input" value="' + e(t ? t.role : '') + '" /></div>' +
    '</div>' +
    '<div class="form-group narrow-field"><label for="mt-rating">Rating (1–5)</label><input type="number" id="mt-rating" class="form-input" min="1" max="5" value="' + e(t ? t.rating : 5) + '" /></div>' +
    '<div class="form-group"><label for="mt-text">Review</label><textarea id="mt-text" class="form-input form-textarea" rows="4">' + e(t ? t.text : '') + '</textarea></div>' +
    '<div class="modal-actions"><button class="btn-quiet" onclick="closeAdminModal()">Cancel</button><button class="btn-primary" onclick="saveTestimonial()">Save &amp; publish</button></div>';
  _openModal();
}
function saveTestimonial() {
  var name = _val('mt-name'); if (!name) { _showToast('❌ Add the customer name', 'error'); return; }
  var t = { name: name, role: _val('mt-role'), rating: Math.min(5, Math.max(1, parseInt(_val('mt-rating'), 10) || 5)), text: _val('mt-text') };
  if (_editingIndex !== null) _getData().testimonials[_editingIndex] = t; else _getData().testimonials.push(t);
  closeAdminModal(); _loadTestimonialsTab(); _saveAndNotify('Review saved');
}

// ── CONTACT / DEALER / FOOTER / AR ────────────────────────────────
function _loadContactTab() {
  var c = _getData().contact;
  _setVal('c-phone', c.phone); _setVal('c-phone2', c.phone2); _setVal('c-email', c.email); _setVal('c-address', c.address);
  _setVal('c-instagram', c.instagram); _setVal('c-whatsapp', c.whatsapp); _setVal('c-review', c.googleReviewUrl);
}
function saveContact() {
  var c = _getData().contact;
  var whatsapp = _val('c-whatsapp').replace(/[^0-9]/g, '');
  if (whatsapp.length === 10) whatsapp = '91' + whatsapp;
  var review = _val('c-review');
  if (review && !/^https:\/\//i.test(review)) { _showToast('❌ The Google review link must start with https://', 'error'); return; }
  c.phone = _val('c-phone'); c.phone2 = _val('c-phone2'); c.email = _val('c-email'); c.address = _val('c-address');
  c.instagram = _val('c-instagram'); c.whatsapp = whatsapp; c.googleReviewUrl = review;
  _setVal('c-whatsapp', whatsapp);
  _saveAndNotify('Contact details saved');
}

function _loadDealerTab() { var d = _getData().dealer; _setVal('d-text', d.text); _setVal('d-phone', d.phone); _setVal('d-email', d.email); }
function saveDealer() { var d = _getData().dealer; d.text = _val('d-text'); d.phone = _val('d-phone'); d.email = _val('d-email'); _saveAndNotify('Dealership saved'); }

function _loadFooterTab() { var f = _getData().footer; _setVal('f-desc', f.description); _setVal('f-copyright', f.copyright); }
function saveFooter() { var f = _getData().footer; f.description = _val('f-desc'); f.copyright = _val('f-copyright'); _saveAndNotify('Footer saved'); }

function _loadArBeveragesTab() {
  var ar = _getData().arBeverages || {};
  _setVal('ar-badge-input', ar.badge); _setVal('ar-title-input', ar.title);
  _setVal('ar-slogan-input', ar.slogan); _setVal('ar-desc-input', ar.description);
}
function saveArBeverages() {
  _getData().arBeverages = { badge: _val('ar-badge-input'), title: _val('ar-title-input'), slogan: _val('ar-slogan-input'), description: _val('ar-desc-input') };
  _saveAndNotify('AR Beverages saved');
}

// ── MAP ───────────────────────────────────────────────────────────
var _mapSearchBound = false;
var _mapSearchResults = [];

function _loadMapTab() {
  var m = _getData().map || {};
  _setVal('map-lat', m.latitude); _setVal('map-lng', m.longitude); _setVal('map-zoom', m.zoom);
  _setVal('map-factory-name', m.factoryName); _setVal('map-address', m.address);
  _setVal('map-phone', m.phone); _setVal('map-email', m.email); _setVal('map-timings', m.timings);
  _setVal('map-search-input', '');
  if (_mapSearchBound) return;
  var input = _el('map-search-input'); if (!input) return;
  _mapSearchBound = true;
  var timer = null;
  input.addEventListener('input', function() {
    clearTimeout(timer);
    var query = input.value.trim();
    if (query.length < 3) { _el('map-search-results').classList.add('hidden'); return; }
    timer = setTimeout(function() { _searchPlaces(query); }, 600);
  });
  input.addEventListener('keydown', function(event) {
    if (event.key === 'Enter') { event.preventDefault(); clearTimeout(timer); if (input.value.trim().length >= 2) _searchPlaces(input.value.trim()); }
  });
  _el('map-search-results').addEventListener('click', function(event) {
    var item = event.target.closest('[data-result]');
    if (item) _selectPlace(_mapSearchResults[Number(item.dataset.result)]);
  });
}

function _searchPlaces(query) {
  var results = _el('map-search-results'); if (!results) return;
  results.innerHTML = '<div class="search-note">Searching…</div>';
  results.classList.remove('hidden');
  fetch('https://nominatim.openstreetmap.org/search?format=json&limit=5&q=' + encodeURIComponent(query))
    .then(function(res) { return res.json(); })
    .then(function(list) {
      _mapSearchResults = Array.isArray(list) ? list : [];
      results.innerHTML = _mapSearchResults.length
        ? _mapSearchResults.map(function(item, i) { return '<button type="button" class="search-result-item" data-result="' + i + '">' + e(item.display_name) + '</button>'; }).join('')
        : '<div class="search-note">No places found. Try different words.</div>';
    })
    .catch(function() { results.innerHTML = '<div class="search-note bad">Search failed. Check your connection.</div>'; });
}

function _selectPlace(place) {
  if (!place) return;
  _setVal('map-lat', Number(place.lat).toFixed(6));
  _setVal('map-lng', Number(place.lon).toFixed(6));
  _setVal('map-address', place.display_name);
  _setVal('map-factory-name', String(place.display_name).split(',')[0].trim());
  _setVal('map-search-input', place.display_name);
  _el('map-search-results').classList.add('hidden');
  _showToast('📍 Location selected — press Save to publish');
}

function saveMapSettings() {
  var lat = parseFloat(_val('map-lat')), lng = parseFloat(_val('map-lng')), zoom = parseInt(_val('map-zoom'), 10);
  if (isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) { _showToast('❌ Latitude and longitude must be valid numbers', 'error'); return; }
  if (isNaN(zoom) || zoom < 1 || zoom > 20) { _showToast('❌ Zoom must be between 1 and 20', 'error'); return; }
  var d = _getData();
  d.map = Object.assign({}, d.map, {
    latitude: lat, longitude: lng, zoom: zoom,
    factoryName: _val('map-factory-name') || 'Pure CLARA Factory',
    address: _val('map-address') || 'Gujarat, India',
    phone: _val('map-phone'), email: _val('map-email'), timings: _val('map-timings')
  });
  _saveAndNotify('Location saved');
}

// ── SETTINGS ──────────────────────────────────────────────────────
function resetData() {
  if (!confirm('Reset every text, price and photo on the LIVE website to the original defaults?\n\nThis cannot be undone.')) return;
  var offers = (_getData().offers || []).slice();
  _adminData = _clone(defaultClaraData);
  _adminData.offers = offers;
  _uploadedImages = {};
  _loadAllTabs();
  _saveAndNotify('Website reset to defaults');
}

// ── CUSTOMER REQUESTS ─────────────────────────────────────────────
function _setInquiryStatus(message, type) {
  var status = _el('inquiry-sync-status'); if (!status) return;
  status.textContent = message;
  status.className = 'sync-status' + (type ? ' ' + type : '');
}

function _normalizeStatus(status) {
  if (status === 'read') return 'contacted';
  return STATUS_LABELS[status] ? status : 'new';
}

// Inquiries saved by the first website version in this browser only.
function _localInquiries() {
  var stored;
  try { stored = JSON.parse(localStorage.getItem('claraInquiries') || '[]'); } catch (err) { stored = []; }
  if (!Array.isArray(stored)) return [];
  return stored.map(function(inq) {
    return {
      id: 'local-' + String(inq.id), localId: inq.id, source: 'local',
      name: inq.name, email: inq.email, phone: inq.phone, subject: inq.subject, message: inq.message,
      note: inq.note || '', createdAt: Number(inq.id) || null, date: inq.date || '',
      status: _normalizeStatus(inq.status)
    };
  });
}

function _mergeInquiries() {
  var cloud = _cloudInquiries.map(function(inq) {
    return {
      id: String(inq.id), source: 'cloud',
      name: inq.name, email: inq.email, phone: inq.phone, subject: inq.subject, message: inq.message,
      note: inq.note || '', createdAt: inq.createdAt || null,
      date: inq.createdAt ? new Date(inq.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '',
      status: _normalizeStatus(inq.status)
    };
  });
  _inquiries = cloud.concat(_localInquiries()).sort(function(a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
}

function refreshInquiries() {
  _mergeInquiries();
  renderInquiries();
  _updateInquiryBadge();
  if (_inquiriesLoading) return Promise.resolve(false);
  _inquiriesLoading = true;
  _setInquiryStatus('Loading requests…');
  return _authFetch(_api('inquiries'))
    .then(function(payload) {
      _cloudInquiries = Array.isArray(payload && payload.inquiries) ? payload.inquiries : [];
      _inquiriesLoaded = true;
      _mergeInquiries();
      renderInquiries();
      _updateInquiryBadge();
      _renderDashboard();
      _setInquiryStatus('Updated ' + new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) + (payload.truncated ? ' · showing the newest 200' : ''), 'success');
      return true;
    })
    .catch(function(err) {
      if (err && err.message !== 'status_401') _setInquiryStatus('❌ Could not load requests. Check the Worker deployment and KV binding.', 'error');
      return false;
    })
    .then(function(result) { _inquiriesLoading = false; return result; });
}

function setInquiryFilter(status) {
  _currentFilter = STATUS_LABELS[status] || status === 'all' ? status : 'all';
  document.querySelectorAll('#inquiry-filters .filter-btn').forEach(function(btn) {
    btn.classList.toggle('active', btn.dataset.status === _currentFilter);
  });
  renderInquiries();
}
function filterInquiries() { renderInquiries(); }

function _filteredInquiries() {
  var query = (_val('inquiry-search') || '').toLowerCase();
  return _inquiries.filter(function(i) {
    if (_currentFilter !== 'all' && i.status !== _currentFilter) return false;
    if (!query) return true;
    return [i.name, i.email, i.phone, i.message, i.note].some(function(v) { return String(v || '').toLowerCase().indexOf(query) !== -1; });
  });
}

function renderInquiries() {
  document.querySelectorAll('#inquiry-filters .filter-btn').forEach(function(btn) {
    var s = btn.dataset.status;
    var n = s === 'all' ? _inquiries.length : _inquiries.filter(function(i) { return i.status === s; }).length;
    var span = btn.querySelector('span'); if (span) span.textContent = n;
  });

  var list = _el('inquiries-list'); if (!list) return;
  var filtered = _filteredInquiries();
  if (!filtered.length) {
    list.innerHTML = '<div class="empty-state"><strong>' + (_inquiries.length ? 'No matching requests' : 'No requests yet') + '</strong><p>' +
      (_inquiries.length ? 'Try another filter or search.' : 'Requests from the website form appear here, and you get a Telegram alert if it is set up.') + '</p></div>';
    return;
  }

  list.innerHTML = filtered.map(function(inq) {
    var phoneDigits = String(inq.phone || '').replace(/[^0-9+]/g, '');
    var waDigits = String(inq.phone || '').replace(/[^0-9]/g, '');
    if (waDigits.length === 10) waDigits = '91' + waDigits;
    var statusOptions = Object.keys(STATUS_LABELS).map(function(s) {
      return '<option value="' + s + '"' + (inq.status === s ? ' selected' : '') + '>' + STATUS_LABELS[s] + '</option>';
    }).join('');
    return '<article class="inquiry-card s-' + e(inq.status) + '" data-id="' + e(inq.id) + '">' +
      '<header class="inquiry-head">' +
        '<span class="avatar">' + e((inq.name || '?').charAt(0).toUpperCase()) + '</span>' +
        '<div class="inquiry-who"><strong>' + e(inq.name || 'Anonymous') + '</strong>' +
          '<span>' + e(SUBJECT_LABELS[inq.subject] || 'General') + ' · ' + e(inq.date || 'Unknown date') + (inq.source === 'local' ? ' · <em title="Saved by the old website in this browser only">this browser</em>' : '') + '</span></div>' +
        '<select class="status-select s-' + e(inq.status) + '" data-action="status" aria-label="Status">' + statusOptions + '</select>' +
      '</header>' +
      '<div class="inquiry-contact">' +
        (inq.phone ? '<a href="tel:' + e(phoneDigits) + '">☏ ' + e(inq.phone) + '</a>' : '') +
        (inq.email ? '<a href="mailto:' + e(inq.email) + '">✉ ' + e(inq.email) + '</a>' : '') +
      '</div>' +
      '<p class="inquiry-message">' + e(inq.message || '(No message)') + '</p>' +
      '<div class="inquiry-note">' +
        '<textarea class="form-input note-input" rows="2" placeholder="Private note, e.g. called on Monday, quoted ₹9 per bottle">' + e(inq.note) + '</textarea>' +
        '<button class="btn-quiet btn-sm" data-action="note">Save note</button>' +
      '</div>' +
      '<footer class="inquiry-actions">' +
        (waDigits ? '<a class="btn-wa btn-sm" href="https://wa.me/' + e(waDigits) + '?text=' + encodeURIComponent('Hello ' + (inq.name || '') + ', thank you for contacting Pure CLARA.') + '" target="_blank" rel="noopener noreferrer">WhatsApp</a>' : '') +
        (phoneDigits ? '<a class="btn-secondary btn-sm" href="tel:' + e(phoneDigits) + '">Call</a>' : '') +
        '<button class="icon-btn danger" data-action="delete" aria-label="Delete request">🗑</button>' +
      '</footer>' +
    '</article>';
  }).join('');
}

function _findInquiry(id) { return _inquiries.find(function(i) { return i.id === id; }) || null; }

function _updateLocalInquiry(localId, changes) {
  var stored;
  try { stored = JSON.parse(localStorage.getItem('claraInquiries') || '[]'); } catch (err) { stored = []; }
  stored = (Array.isArray(stored) ? stored : []).map(function(item) { return item.id === localId ? Object.assign(item, changes) : item; });
  localStorage.setItem('claraInquiries', JSON.stringify(stored));
}

function _updateInquiry(id, changes, successMessage) {
  var inq = _findInquiry(id); if (!inq) return;
  if (inq.source === 'local') {
    _updateLocalInquiry(inq.localId, changes);
    _mergeInquiries(); renderInquiries(); _updateInquiryBadge(); _renderDashboard();
    _showToast(successMessage);
    return;
  }
  _authFetch(_api('inquiries') + '/' + encodeURIComponent(id), {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(changes)
  })
    .then(function(payload) {
      _cloudInquiries = _cloudInquiries.map(function(item) { return String(item.id) === id ? (payload.inquiry || Object.assign(item, changes)) : item; });
      _mergeInquiries(); renderInquiries(); _updateInquiryBadge(); _renderDashboard();
      _showToast(successMessage);
    })
    .catch(function(err) { if (!err || err.message !== 'status_401') { _showToast('❌ Could not save. Try again.', 'error'); renderInquiries(); } });
}

function deleteInquiry(id) {
  var inq = _findInquiry(id); if (!inq) return;
  if (!confirm('Permanently delete the request from ' + (inq.name || 'this customer') + '? This cannot be undone.')) return;
  if (inq.source === 'local') {
    var stored = [];
    try { stored = JSON.parse(localStorage.getItem('claraInquiries') || '[]'); } catch (err) {}
    localStorage.setItem('claraInquiries', JSON.stringify(stored.filter(function(item) { return item.id !== inq.localId; })));
    _mergeInquiries(); renderInquiries(); _updateInquiryBadge(); _renderDashboard();
    _showToast('🗑 Request deleted');
    return;
  }
  _authFetch(_api('inquiries') + '/' + encodeURIComponent(id), { method: 'DELETE' })
    .then(function() {
      _cloudInquiries = _cloudInquiries.filter(function(item) { return String(item.id) !== id; });
      _mergeInquiries(); renderInquiries(); _updateInquiryBadge(); _renderDashboard();
      _showToast('🗑 Request deleted');
    })
    .catch(function(err) { if (!err || err.message !== 'status_401') _showToast('❌ Could not delete. Try again.', 'error'); });
}

function _initInquiryActions() {
  var list = _el('inquiries-list'); if (!list) return;
  list.addEventListener('change', function(event) {
    var select = event.target.closest('[data-action="status"]'); if (!select) return;
    var id = select.closest('.inquiry-card').dataset.id;
    _updateInquiry(id, { status: select.value }, 'Marked as ' + STATUS_LABELS[select.value]);
  });
  list.addEventListener('click', function(event) {
    var button = event.target.closest('button[data-action]'); if (!button) return;
    var card = button.closest('.inquiry-card'); var id = card.dataset.id;
    if (button.dataset.action === 'delete') deleteInquiry(id);
    if (button.dataset.action === 'note') _updateInquiry(id, { note: card.querySelector('.note-input').value.trim().slice(0, 2000) }, '📝 Note saved');
  });
}

function exportInquiriesCsv() {
  var rows = _filteredInquiries();
  if (!rows.length) { _showToast('Nothing to export', 'error'); return; }
  var header = ['Date', 'Name', 'Phone', 'Email', 'Type', 'Status', 'Message', 'Note'];
  function cell(value) {
    var text = String(value === undefined || value === null ? '' : value);
    if (/^[=+\-@]/.test(text)) text = "'" + text; // stop spreadsheet formulas
    return '"' + text.replace(/"/g, '""') + '"';
  }
  var csv = [header.map(cell).join(',')].concat(rows.map(function(i) {
    return [i.date, i.name, i.phone, i.email, SUBJECT_LABELS[i.subject] || i.subject, STATUS_LABELS[i.status], i.message, i.note].map(cell).join(',');
  })).join('\r\n');
  var blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
  var link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'pure-clara-requests-' + new Date().toISOString().slice(0, 10) + '.csv';
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(function() { URL.revokeObjectURL(link.href); }, 1000);
}

// ── STARTUP ───────────────────────────────────────────────────────
// Remove the browser-only password saved by the first admin panel.
try { localStorage.removeItem('claraAdmin'); } catch (err) {}

(function _init() {
  function start() {
    _initNavigation();
    _initInquiryActions();
    _initAuth();
    // Keep "published 5 min ago" and new-request counts fresh.
    setInterval(function() {
      if (_el('admin-app').classList.contains('hidden')) return;
      if (!_publishing && !_publishFailed) _setPublishStatus('ok');
    }, 60000);
    setInterval(function() {
      if (_el('admin-app').classList.contains('hidden') || document.hidden) return;
      refreshInquiries();
    }, 120000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
