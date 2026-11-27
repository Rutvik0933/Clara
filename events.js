// ===== PURE CLARA – BULK & EVENTS PAGE =====
(function () {
  'use strict';

  let data = getClaraData();
  const $ = (id) => document.getElementById(id);

  // ── NAVBAR ───────────────────────────────────────────────────────
  const navbar = $('navbar');
  const onScroll = () => navbar && navbar.classList.toggle('scrolled', window.scrollY > 40);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  const hamburger = $('hamburger');
  const mobileMenu = $('mobile-menu');
  if (hamburger && mobileMenu) {
    hamburger.addEventListener('click', () => mobileMenu.classList.toggle('open'));
    mobileMenu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => mobileMenu.classList.remove('open')));
  }

  // ── REVEAL ON SCROLL ─────────────────────────────────────────────
  const revealObs = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('visible');
      revealObs.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });
  document.querySelectorAll('.occasion-grid, .step-track').forEach(grid => {
    Array.from(grid.children).forEach((child, i) => { child.style.transitionDelay = (i * 0.08) + 's'; });
  });
  document.querySelectorAll('.reveal-up, .reveal-left, .reveal-right, .reveal-scale').forEach(el => revealObs.observe(el));

  // ── CONTACT DETAILS (from the published website content) ─────────
  function whatsappNumber() {
    return String((data.contact && data.contact.whatsapp) || '919662550051').replace(/[^0-9]/g, '');
  }
  function waLink(text) {
    return `https://wa.me/${whatsappNumber()}?text=${encodeURIComponent(text)}`;
  }
  function applyContact() {
    const c = data.contact || {};
    const phone = c.phone || '+91 96625 50051';
    if ($('quote-phone-text')) $('quote-phone-text').textContent = phone;
    if ($('quote-phone')) $('quote-phone').href = 'tel:' + phone.replace(/[^0-9+]/g, '');
    if ($('quote-wa')) $('quote-wa').href = waLink('Hello Pure CLARA! I would like a quote for a bulk order.');
    if ($('wa-fab')) $('wa-fab').href = waLink('Hello Pure CLARA! I would like to order water for an event.');
    if ($('footer-phone')) $('footer-phone').textContent = [phone, c.phone2].filter(Boolean).join(' · ');
    if ($('footer-email') && c.email) $('footer-email').textContent = c.email;
    if ($('footer-address') && c.address) $('footer-address').textContent = c.address;
    if ($('footer-desc') && data.footer && data.footer.description) $('footer-desc').textContent = data.footer.description;
  }

  // ── QUANTITY PLANNER ─────────────────────────────────────────────
  // Rough drinking-water guide in litres per guest per hour, plus a 10% buffer.
  const RATES = { indoor: 0.12, outdoor: 0.2, summer: 0.3 };
  const SIZE_LABELS = { 200: '200 ml', 500: '500 ml', 700: '700 ml', 1000: '1 litre' };

  function priceForSize(sizeMl) {
    const pattern = sizeMl === 1000 ? /(1000\s*ml|\b1\s*l(itre|iter)?\b)/i : new RegExp('\\b' + sizeMl + '\\s*ml\\b', 'i');
    const product = (data.products || []).find(p => pattern.test(p.name || ''));
    if (!product) return null;
    const value = parseFloat(String(product.price || '').replace(/[^0-9.]/g, ''));
    return Number.isFinite(value) ? value : null;
  }

  function checkedValue(name) {
    const input = document.querySelector(`input[name="${name}"]:checked`);
    return input ? input.value : '';
  }

  function clampInt(value, min, max, fallback) {
    const n = parseInt(value, 10);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  }

  let planner = { bottles: 0, size: 200, guests: 0, hours: 0, setting: 'indoor' };

  function updatePlanner() {
    const guests = clampInt($('pl-guests').value, 1, 100000, 0);
    const hours = clampInt($('pl-hours').value, 1, 24, 0);
    const setting = checkedValue('pl-setting') || 'indoor';
    const size = Number(checkedValue('pl-size') || 200);
    const litres = guests * hours * RATES[setting] * 1.1;
    const bottles = guests && hours ? Math.ceil((litres * 1000 / size) / 10) * 10 : 0;
    planner = { bottles, size, guests, hours, setting };

    $('pl-bottles').textContent = bottles.toLocaleString('en-IN') + ' × ' + SIZE_LABELS[size];
    $('pl-detail').textContent = guests && hours
      ? `≈ ${Math.round(litres).toLocaleString('en-IN')} litres for ${guests.toLocaleString('en-IN')} guests over ${hours} hour${hours === 1 ? '' : 's'}`
      : 'Enter guests and hours';
    const price = priceForSize(size);
    $('pl-cost').textContent = price ? '₹' + Math.round(price * bottles).toLocaleString('en-IN') : 'On quote';
  }

  function bindRange(rangeId, numberId) {
    const range = $(rangeId), number = $(numberId);
    if (!range || !number) return;
    range.addEventListener('input', () => { number.value = range.value; updatePlanner(); });
    number.addEventListener('input', () => {
      const v = parseInt(number.value, 10);
      if (Number.isFinite(v)) range.value = Math.min(Number(range.max), Math.max(Number(range.min), v));
      updatePlanner();
    });
  }

  function initPlanner() {
    if (!$('planner-form')) return;
    bindRange('pl-guests-range', 'pl-guests');
    bindRange('pl-hours-range', 'pl-hours');
    document.querySelectorAll('input[name="pl-setting"], input[name="pl-size"]').forEach(r => r.addEventListener('change', updatePlanner));
    $('planner-form').addEventListener('submit', e => e.preventDefault());
    $('pl-use').addEventListener('click', () => {
      if (!planner.bottles) { $('pl-guests').focus(); return; }
      $('q-quantity').value = `${planner.bottles.toLocaleString('en-IN')} × ${SIZE_LABELS[planner.size]}`;
      const settingLabel = { indoor: 'indoor / AC', outdoor: 'outdoor', summer: 'outdoor in summer' }[planner.setting];
      const note = `Planner: ${planner.guests} guests, ${planner.hours} hours, ${settingLabel}.`;
      const message = $('q-message');
      if (message && !message.value.includes('Planner:')) message.value = (note + (message.value ? '\n' + message.value : ''));
      goToQuote();
    });
    updatePlanner();
  }

  function goToQuote() {
    $('quote').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => $('q-name') && $('q-name').focus({ preventScroll: true }), 700);
  }

  // Occasion cards pre-select the occasion and the usual bottle size.
  document.querySelectorAll('.occasion-cta').forEach(button => {
    button.addEventListener('click', () => {
      const occasion = button.dataset.occasion;
      const select = $('q-occasion');
      if (select) Array.from(select.options).forEach(o => { o.selected = o.value === occasion || o.text === occasion; });
      const radio = document.querySelector(`input[name="pl-size"][value="${button.dataset.size}"]`);
      if (radio) { radio.checked = true; updatePlanner(); }
      if (/Outdoor|Sports/.test(occasion)) {
        const outdoor = document.querySelector('input[name="pl-setting"][value="outdoor"]');
        if (outdoor) { outdoor.checked = true; updatePlanner(); }
      }
      $('planner').scrollIntoView({ behavior: 'smooth' });
    });
  });

  // ── CUSTOM LABEL PREVIEW ─────────────────────────────────────────
  const labelInput = $('label-name');
  if (labelInput) {
    labelInput.addEventListener('input', () => {
      $('label-preview-name').textContent = labelInput.value.trim() || 'Riya & Aarav';
    });
  }
  const labelCta = $('label-cta');
  if (labelCta) labelCta.addEventListener('click', () => { const box = $('q-label'); if (box) box.checked = true; });

  // ── QUOTE FORM ───────────────────────────────────────────────────
  function inquiryUrl() { return claraApiUrl('CLARA_INQUIRY_API_URL', '/api/inquiries'); }

  function showError(input, message) {
    const group = input.closest('.form-group');
    input.classList.add('error-border');
    let msg = group.querySelector('.form-error-msg');
    if (!msg) { msg = document.createElement('span'); msg.className = 'form-error-msg'; group.appendChild(msg); }
    msg.textContent = message;
  }
  function clearError(input) {
    input.classList.remove('error-border');
    const msg = input.closest('.form-group')?.querySelector('.form-error-msg');
    if (msg) msg.remove();
  }

  function buildMessage() {
    const lines = [
      `Occasion: ${$('q-occasion').value}`,
      $('q-date').value ? `Date: ${new Date($('q-date').value + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}` : '',
      $('q-quantity').value.trim() ? `Quantity: ${$('q-quantity').value.trim()}` : '',
      $('q-city').value.trim() ? `City / venue: ${$('q-city').value.trim()}` : '',
      `Custom-label bottles: ${$('q-label').checked ? 'Yes, interested' : 'No'}`,
      $('q-message').value.trim() ? '\n' + $('q-message').value.trim() : ''
    ];
    return lines.filter(Boolean).join('\n').slice(0, 2900);
  }

  function initQuoteForm() {
    const form = $('quote-form');
    if (!form) return;
    const name = $('q-name'), phone = $('q-phone'), email = $('q-email');
    [name, phone, email].forEach(input => input.addEventListener('input', () => clearError(input)));

    form.addEventListener('submit', event => {
      event.preventDefault();
      [name, phone, email].forEach(clearError);
      let ok = true;
      if (!name.value.trim()) { showError(name, 'Please enter your name.'); ok = false; }
      if (phone.value.replace(/[^0-9]/g, '').length < 10) { showError(phone, 'Please enter a valid phone number.'); ok = false; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { showError(email, 'Please enter a valid email address.'); ok = false; }
      if (!ok) { form.querySelector('.error-border')?.focus(); return; }

      const message = buildMessage();
      const success = $('q-success'), failure = $('q-failure'), button = $('q-submit');
      success.classList.remove('show'); failure.classList.remove('show');
      button.disabled = true; button.textContent = 'Sending…';

      fetch(inquiryUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: name.value.trim(), phone: phone.value.trim(), email: email.value.trim(),
          subject: 'bulk', message, website: $('q-website').value
        })
      })
        .then(response => { if (!response.ok) throw new Error('status_' + response.status); return response.json(); })
        .then(payload => {
          if (!payload || payload.ok !== true) throw new Error('invalid_response');
          success.classList.add('show');
          form.reset();
        })
        .catch(() => {
          $('q-failure-wa').href = waLink(`Hello Pure CLARA, I am ${name.value.trim()}.\nPhone: ${phone.value.trim()}\nEmail: ${email.value.trim()}\n${message}`);
          failure.classList.add('show');
        })
        .finally(() => { button.disabled = false; button.textContent = 'Request my quote'; });
    });
  }

  // ── PUBLISHED CONTENT ────────────────────────────────────────────
  // Prices and contact details follow whatever the admin panel published.
  function loadPublishedContent() {
    fetch(claraApiUrl('CLARA_CONTENT_API_URL', '/api/content'), { headers: { Accept: 'application/json' } })
      .then(response => (response.ok ? response.json() : null))
      .then(payload => {
        if (!payload || !payload.content) return;
        const cached = getClaraContentCache();
        if (cached && cached.updatedAt === payload.updatedAt) return;
        saveClaraData(payload.content, payload.updatedAt);
        data = getClaraData();
        applyContact();
        updatePlanner();
      })
      .catch(() => {});
  }

  applyContact();
  initPlanner();
  initQuoteForm();
  loadPublishedContent();

  // Earliest selectable date is today.
  const dateInput = $('q-date');
  if (dateInput) dateInput.min = new Date().toISOString().slice(0, 10);
})();
