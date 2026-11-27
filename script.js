// ===== PURE CLARA – MAIN SCRIPT =====

(function () {
  'use strict';

  // ── DATA ─────────────────────────────────────────────────────────
  let data = getClaraData();
  let publishedOffers = null;

  // ── LOADER ───────────────────────────────────────────────────────
  // Hide the loader as soon as the page is usable instead of after a fixed
  // delay, and never keep it longer than 1.5 s on slow connections.
  let loaderDone = false;
  function hideLoader() {
    if (loaderDone) return;
    loaderDone = true;
    const loader = document.getElementById('loader');
    if (loader) loader.classList.add('hidden');
    setTimeout(() => {
      window.__claraPageLoaded = true;
      prepareOfferPopup();
    }, 900);
  }
  window.addEventListener('load', () => setTimeout(hideLoader, 150));
  setTimeout(hideLoader, 1500);

  // ── PARTICLES ────────────────────────────────────────────────────
  const particleContainer = document.getElementById('particles');
  if (particleContainer) {
    for (let i = 0; i < 50; i++) {
      const p = document.createElement('div');
      p.className = 'particle';
      const size = 1 + Math.random() * 4;
      p.style.cssText = `
        left: ${Math.random() * 100}%;
        --dur: ${5 + Math.random() * 12}s;
        --tx: ${(Math.random() - 0.5) * 140}px;
        animation-delay: ${Math.random() * 12}s;
        opacity: ${0.15 + Math.random() * 0.6};
        width: ${size}px;
        height: ${size}px;
        border-radius: 50%;
      `;
      particleContainer.appendChild(p);
    }
  }

  // ── NAVBAR ───────────────────────────────────────────────────────
  const navbar = document.getElementById('navbar');
  const hamburger = document.getElementById('hamburger');
  const mobileMenu = document.getElementById('mobile-menu');

  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 60);
    document.getElementById('scroll-top').classList.toggle('visible', window.scrollY > 400);
  });

  hamburger.addEventListener('click', () => {
    mobileMenu.classList.toggle('open');
  });

  document.querySelectorAll('.mobile-link').forEach(link => {
    link.addEventListener('click', () => mobileMenu.classList.remove('open'));
  });

  // Active nav on scroll
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-link');
  const navObs = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        navLinks.forEach(l => l.classList.remove('active'));
        const active = document.querySelector(`.nav-link[href="#${e.target.id}"]`);
        if (active) active.classList.add('active');
      }
    });
  }, { threshold: 0.35 });
  sections.forEach(s => navObs.observe(s));

  // ── PREMIUM ANIMATION ENGINE ──────────────────────────────────────

  // Step 1: Split section titles into word spans for word-reveal
  function splitIntoWords(selector) {
    document.querySelectorAll(selector).forEach(el => {
      if (el.dataset.split) return; // already split
      el.dataset.split = 'true';
      const words = el.textContent.trim().split(/\s+/);
      el.innerHTML = words.map(w => `<span class="word">${w}&nbsp;</span>`).join('');
      el.classList.add('word-reveal');
    });
  }

  // Add shimmer lines under section headers
  function addShimmerLines() {
    document.querySelectorAll('.section-header').forEach(header => {
      if (!header.querySelector('.shimmer-line')) {
        const line = document.createElement('div');
        line.className = 'shimmer-line';
        const tag = header.querySelector('.section-tag');
        if (tag) tag.after(line); else header.prepend(line);
      }
    });
  }

  // Step 2: Master Intersection Observer
  function createRevealObserver(threshold = 0.12) {
    return new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const el = entry.target;
          const delay = el.dataset.delay ? parseFloat(el.dataset.delay) * 1000 : 0;
          setTimeout(() => {
            el.classList.add('visible');
            // Trigger section-tag line animation
            el.querySelectorAll && el.querySelectorAll('.section-tag').forEach(t => t.classList.add('animate'));
          }, delay);
        }
      });
    }, { threshold, rootMargin: '0px 0px -60px 0px' });
  }

  const revealObs = createRevealObserver(0.1);

  // Observe all reveal types
  function observeRevealElements() {
    document.querySelectorAll(
      '.reveal-up, .reveal-left, .reveal-right, .reveal-scale, .reveal-blur, .reveal-flip, .word-reveal, .shimmer-line, .glow-on-scroll'
    ).forEach(el => {
      if (!el._observed) { el._observed = true; revealObs.observe(el); }
    });
  }

  // Step 3: Staggered card animations (Products, Benefits, Testimonials)
  function applyStaggerToGrids() {
    document.querySelectorAll('.products-grid, .testimonials-wrap, .deal-info, .footer-grid').forEach(grid => {
      if (grid.dataset.staggered) return;
      grid.dataset.staggered = 'true';
      const children = Array.from(grid.children);
      children.forEach((child, i) => {
        if (!child.classList.contains('reveal-up') && !child.classList.contains('reveal-scale')) {
          child.classList.add('reveal-up');
        }
        child.dataset.delay = (i * 0.12).toFixed(2);
        revealObs.observe(child);
      });
    });
  }

  // Step 4: Parallax on scroll
  function updateParallax() {
    const scrollY = window.scrollY;

    // Hero bottle: a slow zoom inside the arch as the page scrolls
    const bottle = document.getElementById('hero-bottle');
    if (bottle && scrollY < window.innerHeight * 1.2) {
      bottle.style.transform = `scale(${1 + scrollY * 0.00018}) translateY(${scrollY * 0.03}px)`;
    }

    updatePurityJourney();

    // Hero ripples parallax
    document.querySelectorAll('.water-ripple').forEach((ripple, i) => {
      ripple.style.transform = `scale(${1 + scrollY * 0.00015 * (i + 1)}) translateY(${scrollY * 0.03 * (i + 1)}px)`;
    });

    // About image parallax
    const aboutImg = document.querySelector('.about-img');
    if (aboutImg) {
      const rect = aboutImg.closest('section')?.getBoundingClientRect();
      if (rect && rect.top < window.innerHeight && rect.bottom > 0) {
        const offset = (window.innerHeight / 2 - rect.top) * 0.08;
        aboutImg.style.transform = `translateY(${offset}px)`;
      }
    }

    // Background text parallax (Why Clara section)
    const bgText = document.querySelector('.why-bg-text');
    if (bgText) {
      const rect = bgText.parentElement?.getBoundingClientRect();
      if (rect && rect.top < window.innerHeight && rect.bottom > 0) {
        const offset = (window.innerHeight - rect.top) * 0.06;
        bgText.style.transform = `translateY(${offset}px)`;
      }
    }
  }

  // The 7 purification stages light up one by one as the section scrolls past.
  function updatePurityJourney() {
    const steps = document.getElementById('purity-steps');
    if (!steps) return;
    const rect = steps.getBoundingClientRect();
    const vh = window.innerHeight;
    const progress = Math.min(1, Math.max(0, (vh * 0.85 - rect.top) / (rect.height + vh * 0.35)));
    const items = steps.querySelectorAll('.purity-step');
    const activeCount = Math.ceil(progress * items.length);
    items.forEach((item, i) => item.classList.toggle('active', i < activeCount));
    const fill = document.getElementById('purity-meter-fill');
    if (fill) fill.style.width = `${(progress * 100).toFixed(1)}%`;
  }

  // Step 5: Smooth eased counter animation
  function animateCounter(el) {
    const target = parseFloat(el.dataset.target || el.textContent) || 0;
    const suffix = el.dataset.suffix || '';
    const duration = 2000;
    const startTime = performance.now();

    function easeOutExpo(t) { return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); }

    function update(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = easeOutExpo(progress);
      const current = Math.round(eased * target);
      el.textContent = current + suffix;
      if (progress < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
  }

  const counterObs = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        // Store original target value before first animation
        if (!e.target.dataset.target) {
          e.target.dataset.target = e.target.textContent.replace(/[^0-9.]/g, '');
          e.target.dataset.suffix = e.target.textContent.replace(/[0-9.]/g, '').trim();
        }
        animateCounter(e.target);
        counterObs.unobserve(e.target);
      }
    });
  }, { threshold: 0.7 });
  document.querySelectorAll('.stat-num').forEach(el => {
    if (!el.dataset.target) {
      el.dataset.target = el.textContent.replace(/[^0-9.]/g, '');
      el.dataset.suffix = el.textContent.replace(/[0-9.]/g, '').trim();
    }
    counterObs.observe(el);
  });

  // Step 6: Section entrance animations (orchestrated per section)
  function addSectionAnimations() {
    // About section
    const aboutImg = document.querySelector('.about-image-wrap');
    if (aboutImg && !aboutImg.classList.contains('reveal-left')) aboutImg.classList.add('reveal-left');
    const aboutText = document.querySelector('.about-text');
    if (aboutText && !aboutText.classList.contains('reveal-right')) aboutText.classList.add('reveal-right');
    document.querySelectorAll('.feature-item').forEach((item, i) => {
      item.classList.add('reveal-up');
      item.dataset.delay = (0.2 + i * 0.12).toFixed(2);
    });

    // Contact section
    const contactInfo = document.querySelector('.contact-info');
    if (contactInfo && !contactInfo.classList.contains('reveal-left')) contactInfo.classList.add('reveal-left');
    const contactForm = document.querySelector('.contact-form-wrap');
    if (contactForm && !contactForm.classList.contains('reveal-right')) { contactForm.classList.add('reveal-right'); contactForm.dataset.delay = '0.2'; }

    // Dealership
    const dealContent = document.querySelector('.deal-content');
    if (dealContent && !dealContent.classList.contains('reveal-blur')) dealContent.classList.add('reveal-blur');

    // Hero entrance animations are handled in CSS. Section titles keep their
    // markup (the italic accent words), so they are not split into words.
  }

  // Step 7: Scroll progress indicator
  function updateScrollProgress() {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollable > 0 ? window.scrollY / scrollable : 0;
    let indicator = document.getElementById('scroll-progress');
    if (!indicator) {
      indicator = document.createElement('div');
      indicator.id = 'scroll-progress';
      Object.assign(indicator.style, {
        position: 'fixed', top: '0', left: '0', height: '3px', zIndex: '10001',
        background: 'linear-gradient(90deg, #06506a, #38bdf8)',
        transition: 'width 0.1s ease', pointerEvents: 'none'
      });
      document.body.appendChild(indicator);
    }
    indicator.style.width = (progress * 100) + '%';
  }

  // ── INIT ALL ANIMATIONS ────────────────────────────────────────────
  addSectionAnimations();
  applyStaggerToGrids();
  observeRevealElements();

  // Scroll listener for parallax + progress
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(() => {
        updateParallax();
        updateScrollProgress();
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });

  // ── SCROLL TOP ────────────────────────────────────────────────────
  const scrollTopBtn = document.getElementById('scroll-top');
  if (scrollTopBtn) {
    scrollTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }


  // ── POPULATE CONTENT ──────────────────────────────────────────────
  function populateAll() {
    data = getClaraData();
    if (publishedOffers) data.offers = publishedOffers;
    populateHero();
    populateAbout();
    populateCampaign();
    populateArBeverages();
    populateProducts();
    populateBenefits();
    populateGallery();
    populateTestimonials();
    loadGoogleReviews();
    populateContact();
    populateDealer();
    populateFooter();
    populateMap();
    if (window.__claraPageLoaded) prepareOfferPopup();
    refreshBulkCalculator();
    // Re-apply animations on dynamically generated content
    setTimeout(() => {
      applyStaggerToGrids();
      observeRevealElements();
    }, 50);
  }

  function populateHero() {
    const tagline = document.getElementById('hero-tagline');
    if (tagline) tagline.textContent = data.hero.tagline;
    const badge = document.querySelector('.hero-badge');
    if (badge) badge.textContent = data.hero.badge || 'Premium Packaged Drinking Water';
    const bottle = document.getElementById('hero-bottle');
    if (bottle && data.hero.image) bottle.src = data.hero.image;
  }

  function populateAbout() {
    const desc = document.getElementById('about-description');
    if (desc) desc.textContent = data.about.description;
    const img = document.querySelector('.about-img');
    if (img && data.about.image) img.src = data.about.image;
  }

  function populateProducts() {
    const grid = document.getElementById('products-grid');
    if (!grid) return;
    grid.innerHTML = '';
    data.products.forEach(p => {
      const card = document.createElement('div');
      card.className = 'product-card reveal-up';
      card.innerHTML = `
        <div class="product-card-img">
          <img src="${p.image}" alt="${p.name} – CLARA Pure Water" loading="lazy" />
          <div class="product-badge">${p.badge}</div>
        </div>
        <div class="product-card-body">
          <h3>${p.name}</h3>
          <p class="product-desc">${p.shortDesc}</p>
          <div class="product-specs">
            ${p.specs.slice(0, 3).map(s => `<span class="spec">${s.label}: ${s.value}</span>`).join('')}
          </div>
          <div class="product-footer">
            <span class="product-price">${p.price}</span>
            <button class="product-btn" data-product-id="${p.id}">View Details</button>
          </div>
        </div>
      `;
      grid.appendChild(card);
    });

    // Re-observe new elements
    document.querySelectorAll('.reveal-up').forEach(el => revealObs.observe(el));

    // Bind product buttons
    document.querySelectorAll('[data-product-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = +e.currentTarget.dataset.productId;
        openProductModal(id);
      });
    });
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // "Why CLARA": the first benefit becomes a photo feature card (its own photo,
  // data.why.image), the others are an elegant numbered list beside it.
  function populateBenefits() {
    const grid = document.getElementById('benefits-grid');
    if (!grid) return;
    grid.replaceChildren();
    const [first, ...rest] = data.benefits || [];
    if (!first) return;

    const feature = el('article', 'benefit-feature reveal-left');
    const photo = el('img', 'benefit-feature-img');
    photo.src = (data.why && data.why.image) || 'images/real/lineup.jpg';
    photo.alt = '';
    photo.loading = 'lazy';
    const body = el('div', 'benefit-feature-body');
    body.append(el('span', 'benefit-icon', first.icon), el('h3', '', first.title), el('p', '', first.desc));
    const facts = el('div', 'benefit-feature-facts');
    [['7', 'Stages'], ['2', 'Editions'], ['BIS', 'Certified']].forEach(([value, label]) => {
      const fact = el('div');
      fact.append(el('strong', '', value), el('span', '', label));
      facts.appendChild(fact);
    });
    body.appendChild(facts);
    feature.append(photo, body);

    const list = el('ol', 'benefit-list reveal-right');
    rest.forEach((b, i) => {
      const item = el('li', 'benefit-item');
      const text = el('div', 'benefit-item-text');
      text.append(el('h3', '', b.title), el('p', '', b.desc));
      item.append(el('span', 'benefit-num', String(i + 2).padStart(2, '0')), el('span', 'benefit-icon', b.icon), text);
      list.appendChild(item);
    });

    grid.append(feature, list);
    observeRevealElements();
  }

  // Gallery: an editorial row of photo cards (scrolls sideways on phones).
  function populateGallery() {
    const grid = document.getElementById('gallery-strip');
    if (!grid) return;
    grid.replaceChildren();
    (data.gallery || []).forEach((g, i) => {
      const card = el('figure', 'gallery-card reveal-up');
      card.dataset.delay = (i * 0.12).toFixed(2);
      const img = el('img');
      img.src = g.image;
      img.alt = `${g.title || ''} ${g.subtitle || ''} – Pure CLARA Water`.trim();
      img.loading = 'lazy';
      const caption = el('figcaption');
      caption.append(el('span', 'gallery-index', String(i + 1).padStart(2, '0')), el('strong', '', g.title || ''), el('em', '', g.subtitle || ''));
      card.append(img, caption);
      grid.appendChild(card);
    });
    observeRevealElements();
  }

  function populateTestimonials() {
    const wrap = document.getElementById('testimonials-wrap');
    if (!wrap) return;
    wrap.innerHTML = '';
    data.testimonials.forEach(t => {
      const card = document.createElement('div');
      card.className = 'testimonial-card reveal-up';
      card.innerHTML = `
        <div class="testi-stars">${'★'.repeat(t.rating)}</div>
        <p class="testi-text">"${t.text}"</p>
        <div class="testi-author">
          <div class="testi-avatar">${t.name.charAt(0)}</div>
          <div>
            <div class="testi-name">${t.name}</div>
            <div class="testi-role">${t.role}</div>
          </div>
        </div>
      `;
      wrap.appendChild(card);
    });
    document.querySelectorAll('.reveal-up').forEach(el => revealObs.observe(el));
  }

  // Google reviews are retrieved by our same-origin PHP endpoint. The endpoint
  // owns the OAuth credentials; none are exposed in the browser.
  async function loadGoogleReviews() {
    const summary = document.getElementById('google-review-summary');
    const notice = document.getElementById('google-review-notice');
    const wrap = document.getElementById('testimonials-wrap');
    if (!summary || !wrap) return;

    try {
      const response = await fetch('/api/google-reviews', {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin'
      });
      if (!response.ok) return;

      const payload = await response.json();
      if (!Array.isArray(payload.reviews) || !payload.reviews.length) return;

      const rating = Number(payload.averageRating);
      const reviewCount = Number(payload.totalReviewCount);
      if (Number.isFinite(rating) && rating > 0) {
        document.getElementById('google-review-rating').textContent = `${rating.toFixed(1)} / 5`;
        document.getElementById('google-review-count').textContent = `Google rating from ${reviewCount || payload.reviews.length} review${(reviewCount || payload.reviews.length) === 1 ? '' : 's'}`;
        summary.hidden = false;
        if (notice) notice.hidden = false;
      }

      wrap.replaceChildren();
      payload.reviews.slice(0, 6).forEach(review => wrap.appendChild(createGoogleReviewCard(review)));
      document.querySelectorAll('.testimonials-wrap .reveal-up').forEach(el => revealObs.observe(el));
      applyStaggerToGrids();
    } catch (error) {
      // Keep the existing local testimonials visible if the Google service is unavailable.
      console.warn('Google reviews could not be loaded.', error);
    }
  }

  function createGoogleReviewCard(review) {
    const rating = Math.max(1, Math.min(5, Number(review.rating) || 5));
    const author = typeof review.author === 'string' && review.author.trim() ? review.author.trim() : 'Google customer';
    const text = typeof review.text === 'string' && review.text.trim() ? review.text.trim() : 'Shared a rating on Google.';
    const date = typeof review.date === 'string' && review.date.trim() ? review.date.trim() : 'Google review';
    const card = document.createElement('article');
    card.className = 'testimonial-card reveal-up google-review-card';

    const stars = document.createElement('div');
    stars.className = 'testi-stars';
    stars.setAttribute('aria-label', `${rating} out of 5 stars`);
    stars.textContent = '★'.repeat(rating) + '☆'.repeat(5 - rating);

    const quote = document.createElement('p');
    quote.className = 'testi-text';
    quote.textContent = `“${text}”`;

    const authorRow = document.createElement('div');
    authorRow.className = 'testi-author';
    const avatar = document.createElement('div');
    avatar.className = 'testi-avatar';
    if (typeof review.authorPhotoUri === 'string' && review.authorPhotoUri.startsWith('https://')) {
      const avatarImage = document.createElement('img');
      avatarImage.src = review.authorPhotoUri;
      avatarImage.alt = '';
      avatarImage.referrerPolicy = 'no-referrer';
      avatar.appendChild(avatarImage);
    } else {
      avatar.textContent = author.charAt(0).toUpperCase();
    }
    const authorInfo = document.createElement('div');
    const authorName = document.createElement('div');
    authorName.className = 'testi-name';
    if (typeof review.authorUri === 'string' && review.authorUri.startsWith('https://')) {
      const authorLink = document.createElement('a');
      authorLink.href = review.authorUri;
      authorLink.target = '_blank';
      authorLink.rel = 'noopener noreferrer';
      authorLink.textContent = author;
      authorName.appendChild(authorLink);
    } else {
      authorName.textContent = author;
    }
    const authorMeta = document.createElement('div');
    authorMeta.className = 'testi-role';
    authorMeta.textContent = date;
    authorInfo.append(authorName, authorMeta);
    authorRow.append(avatar, authorInfo);
    if (typeof review.googleMapsUri === 'string' && review.googleMapsUri.startsWith('https://')) {
      const sourceLink = document.createElement('a');
      sourceLink.className = 'google-review-source';
      sourceLink.href = review.googleMapsUri;
      sourceLink.target = '_blank';
      sourceLink.rel = 'noopener noreferrer';
      sourceLink.textContent = 'View on Google Maps';
      card.append(stars, quote, authorRow, sourceLink);
    } else {
      card.append(stars, quote, authorRow);
    }
    if (typeof review.flagContentUri === 'string' && review.flagContentUri.startsWith('https://')) {
      const reportLink = document.createElement('a');
      reportLink.className = 'google-review-report';
      reportLink.href = review.flagContentUri;
      reportLink.target = '_blank';
      reportLink.rel = 'noopener noreferrer';
      reportLink.textContent = 'Report review';
      card.append(reportLink);
    }
    return card;
  }

  function populateContact() {
    const c = data.contact;
    const phones = [c.phone, c.phone2].filter(Boolean).join(' · ');
    setText('contact-phone', phones);
    setText('contact-email', c.email);
    setText('contact-address', c.address);
    setText('footer-phone', phones);
    setText('footer-email', c.email);
    setText('footer-address', c.address);
    const wabtn = document.getElementById('social-wa-btn');
    if (wabtn) wabtn.href = `https://wa.me/${c.whatsapp}`;
    const waFab = document.getElementById('wa-fab');
    if (waFab && c.whatsapp) {
      waFab.href = `https://wa.me/${String(c.whatsapp).replace(/[^0-9]/g, '')}?text=${encodeURIComponent('Hello Pure CLARA! I would like to order drinking water.')}`;
    }
    const instabtn = document.getElementById('social-insta-btn');
    if (instabtn) instabtn.href = `https://instagram.com/${c.instagram.replace('@', '')}`;
    const googleReviewLink = document.getElementById('google-review-link');
    if (googleReviewLink && c.googleReviewUrl) googleReviewLink.href = c.googleReviewUrl;
  }

  function populateDealer() {
    const d = data.dealer;
    setText('dealer-text', d.text);
    const phoneLink = document.getElementById('dealer-phone-link');
    if (phoneLink) { phoneLink.textContent = d.phone; phoneLink.href = `tel:${d.phone}`; }
    const emailLink = document.getElementById('dealer-email-link');
    if (emailLink) { emailLink.textContent = d.email; emailLink.href = `mailto:${d.email}`; }
  }

  function populateFooter() {
    const f = data.footer;
    setText('footer-desc', f.description);
    setText('footer-copyright', f.copyright);
    const finsta = document.getElementById('footer-instagram');
    if (finsta) {
      finsta.textContent = data.contact.instagram;
      finsta.href = `https://instagram.com/${data.contact.instagram.replace('@', '')}`;
    }
  }

  function populateCampaign() {
    const c = data.campaign;
    if (!c) return;
    setText('campaign-badge', c.badge || 'Brand Initiative');
    setText('campaign-desc', c.description);
    setText('poster-title-text', c.videoTitle || 'Pure CLARA - Feel The Purity');
    
    const titleEl = document.getElementById('campaign-title');
    if (titleEl && c.title) {
      const words = c.title.split(' ');
      if (words.length > 2) {
        const mainPart = words.slice(0, -2).join(' ');
        const scriptPart = words.slice(-2).join(' ');
        titleEl.innerHTML = `${mainPart} <span class="script-font">${scriptPart}</span>`;
      } else {
        titleEl.textContent = c.title;
      }
    }
  }

  function populateArBeverages() {
    const a = data.arBeverages;
    if (!a) return;
    setText('ar-badge', a.badge || 'Parent Venture');
    setText('ar-slogan-text', a.slogan || 'Believe In Purity');
    setText('ar-desc-text', a.description);
    
    const titleEl = document.getElementById('ar-title');
    if (titleEl && a.title) {
      const words = a.title.split(' ');
      if (words.length > 1) {
        const mainPart = words.slice(0, -1).join(' ');
        const scriptPart = words.slice(-1).join(' ');
        titleEl.innerHTML = `${mainPart} <span class="script-font">${scriptPart}</span>`;
      } else {
        titleEl.textContent = a.title;
      }
    }
  }

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  // ── ADMIN-CONTROLLED OFFER POPUP ──────────────────────────────────
  let activeOffer = null;

  function getOfferApiUrl() {
    const configured = typeof window.CLARA_OFFER_API_URL === 'string'
      ? window.CLARA_OFFER_API_URL.trim()
      : '';
    return /^https:\/\//i.test(configured) ? configured : '/api/offer';
  }

  function safeOfferLink(link) {
    const value = typeof link === 'string' ? link.trim() : '';
    return /^(https?:\/\/|\/|#)/i.test(value) ? value : '#products';
  }

  function offerSessionKey(offer) {
    return `claraOfferDismissed:${offer.id || 'active'}:${offer.updatedAt || ''}`;
  }

  function closeOfferPopup() {
    const popup = document.getElementById('offer-popup');
    if (!popup) return;
    popup.classList.remove('open');
    popup.setAttribute('aria-hidden', 'true');
    if (activeOffer) sessionStorage.setItem(offerSessionKey(activeOffer), '1');
  }

  function prepareOfferPopup() {
    const popup = document.getElementById('offer-popup');
    const offers = Array.isArray(data.offers) ? data.offers : [];
    const offer = offers.find(item => item && item.enabled && String(item.title || '').trim());
    if (!popup || !offer) {
      if (popup) { popup.classList.remove('open'); popup.setAttribute('aria-hidden', 'true'); }
      return;
    }

    activeOffer = offer;
    const title = document.getElementById('offer-popup-title');
    const description = document.getElementById('offer-popup-description');
    const action = document.getElementById('offer-popup-action');
    const imageWrap = document.getElementById('offer-popup-image-wrap');
    const image = document.getElementById('offer-popup-image');
    if (title) title.textContent = offer.title;
    if (description) description.textContent = offer.description || '';
    if (action) { action.textContent = offer.buttonText || 'Explore Products'; action.href = safeOfferLink(offer.buttonLink); }
    if (imageWrap && image) {
      const hasImage = typeof offer.image === 'string' && offer.image.trim();
      imageWrap.hidden = !hasImage;
      if (hasImage) { image.src = offer.image; image.alt = offer.title || 'Pure CLARA offer'; }
    }
    if (sessionStorage.getItem(offerSessionKey(offer))) return;
    requestAnimationFrame(() => {
      popup.classList.add('open');
      popup.setAttribute('aria-hidden', 'false');
      const close = document.getElementById('offer-popup-close');
      if (close) close.focus();
    });
  }

  async function loadPublishedOffer() {
    try {
      const response = await fetch(getOfferApiUrl(), {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin'
      });
      if (!response.ok) return;

      const payload = await response.json();
      if (!payload || !Object.prototype.hasOwnProperty.call(payload, 'offer')) return;
      publishedOffers = payload.offer ? [payload.offer] : [];
      data.offers = publishedOffers;
      if (window.__claraPageLoaded) prepareOfferPopup();
    } catch (_) {
      // Keep the offers from the published content as a fallback.
    }
  }

  // Loads the content published from the admin panel. The cached copy is
  // shown first; the page only re-renders when a newer version exists.
  async function loadPublishedContent() {
    try {
      const response = await fetch(claraApiUrl('CLARA_CONTENT_API_URL', '/api/content'), {
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) return;
      const payload = await response.json();
      if (!payload || !Object.prototype.hasOwnProperty.call(payload, 'content')) return;

      const cached = getClaraContentCache();
      if (!payload.content) {
        if (cached) {
          localStorage.removeItem('claraContentCache');
          populateAll();
        }
        return;
      }
      if (cached && cached.updatedAt === payload.updatedAt) return;
      saveClaraData(payload.content, payload.updatedAt);
      populateAll();
    } catch (_) {
      // Keep showing the cached or default content.
    }
  }

  const offerClose = document.getElementById('offer-popup-close');
  if (offerClose) offerClose.addEventListener('click', closeOfferPopup);
  document.querySelectorAll('[data-offer-close]').forEach(element => element.addEventListener('click', closeOfferPopup));
  const offerAction = document.getElementById('offer-popup-action');
  if (offerAction) offerAction.addEventListener('click', closeOfferPopup);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && document.getElementById('offer-popup')?.classList.contains('open')) closeOfferPopup();
  });

  // ── BULK ORDER CALCULATOR ─────────────────────────────────────────
  let calcSelected = 0;
  let calcBound = false;

  function calcProducts() {
    return (Array.isArray(data.products) ? data.products : []).filter(p => p && p.available !== false && p.name);
  }

  function calcPrice(product) {
    const value = parseFloat(String(product.price || '').replace(/[^0-9.]/g, ''));
    return Number.isFinite(value) ? value : 0;
  }

  function calcUnit(product, quantity) {
    const jar = /jar|20\s*l/i.test(product.name);
    return (jar ? 'jar' : 'bottle') + (quantity === 1 ? '' : 's');
  }

  function calcShortName(product) {
    return product.name.replace(/^pure\s*clara\s*/i, '').trim() || product.name;
  }

  function formatRupees(value) {
    return '₹' + Math.round(value).toLocaleString('en-IN');
  }

  function calcQuantity() {
    const input = document.getElementById('calc-qty');
    const value = parseInt(input ? input.value : '', 10);
    return Number.isFinite(value) && value > 0 ? Math.min(value, 100000) : 0;
  }

  function calcMessage() {
    const products = calcProducts();
    const product = products[calcSelected];
    if (!product) return '';
    const quantity = calcQuantity();
    const occasion = document.getElementById('calc-occasion')?.value || 'Other';
    return [
      'Hello Pure CLARA! I would like a quote:',
      `• Product: ${product.name}`,
      `• Quantity: ${quantity.toLocaleString('en-IN')} ${calcUnit(product, quantity)}`,
      `• Occasion: ${occasion}`,
      `• Estimated total: ${formatRupees(calcPrice(product) * quantity)}`,
      'Please confirm the final price and delivery.'
    ].join('\n');
  }

  function updateBulkCalculator() {
    const products = calcProducts();
    const sizes = document.getElementById('calc-sizes');
    if (!sizes || !products.length) return;
    calcSelected = Math.min(calcSelected, products.length - 1);
    sizes.querySelectorAll('.calc-size').forEach((button, i) => {
      button.setAttribute('aria-checked', String(i === calcSelected));
      button.tabIndex = i === calcSelected ? 0 : -1;
    });

    const product = products[calcSelected];
    const quantity = calcQuantity();
    const total = calcPrice(product) * quantity;
    const totalEl = document.getElementById('calc-total');
    const detailEl = document.getElementById('calc-detail');
    if (totalEl) totalEl.textContent = formatRupees(total);
    if (detailEl) {
      detailEl.textContent = quantity
        ? `${quantity.toLocaleString('en-IN')} ${calcUnit(product, quantity)} of ${calcShortName(product)} at ${product.price} each`
        : 'Enter a quantity';
    }
    document.querySelectorAll('.calc-presets [data-qty]').forEach(button => {
      button.classList.toggle('active', Number(button.dataset.qty) === quantity);
    });

    const wa = document.getElementById('calc-whatsapp');
    const number = String((data.contact && data.contact.whatsapp) || '').replace(/[^0-9]/g, '');
    if (wa && number) wa.href = `https://wa.me/${number}?text=${encodeURIComponent(calcMessage())}`;
  }

  function refreshBulkCalculator() {
    const sizes = document.getElementById('calc-sizes');
    if (!sizes) return;
    sizes.replaceChildren();
    calcProducts().forEach((product, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'calc-size';
      button.setAttribute('role', 'radio');
      const name = document.createElement('strong');
      name.textContent = calcShortName(product);
      const price = document.createElement('span');
      price.textContent = `${product.price} / ${calcUnit(product, 1)}`;
      button.append(name, price);
      button.addEventListener('click', () => { calcSelected = index; updateBulkCalculator(); });
      sizes.appendChild(button);
    });

    if (!calcBound) {
      calcBound = true;
      // Events usually order the small bottle, so start there when it exists.
      const small = calcProducts().findIndex(p => /\b200\s*ml\b/i.test(p.name));
      if (small >= 0) calcSelected = small;
      const qty = document.getElementById('calc-qty');
      if (qty) qty.addEventListener('input', updateBulkCalculator);
      document.querySelectorAll('[data-qty-step]').forEach(button => {
        button.addEventListener('click', () => {
          const next = Math.max(1, calcQuantity() + Number(button.dataset.qtyStep));
          if (qty) qty.value = String(next);
          updateBulkCalculator();
        });
      });
      document.querySelectorAll('.calc-presets [data-qty]').forEach(button => {
        button.addEventListener('click', () => {
          if (qty) qty.value = button.dataset.qty;
          updateBulkCalculator();
        });
      });
      document.getElementById('calc-occasion')?.addEventListener('change', updateBulkCalculator);
      sizes.addEventListener('keydown', event => {
        if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.key)) return;
        event.preventDefault();
        const count = calcProducts().length;
        calcSelected = (calcSelected + (event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1) + count) % count;
        updateBulkCalculator();
        sizes.querySelectorAll('.calc-size')[calcSelected]?.focus();
      });
      document.getElementById('bulk-calc')?.addEventListener('submit', event => event.preventDefault());
      document.getElementById('calc-whatsapp')?.addEventListener('click', event => {
        if (!calcQuantity()) { event.preventDefault(); qty?.focus(); }
      });
      document.getElementById('calc-inquiry')?.addEventListener('click', () => {
        if (!calcQuantity()) { qty?.focus(); return; }
        const subject = document.getElementById('form-inquiry');
        const message = document.getElementById('form-message');
        if (subject) { subject.value = 'bulk'; subject.dispatchEvent(new Event('change')); }
        if (message) message.value = calcMessage();
        document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
        setTimeout(() => document.getElementById('form-name')?.focus({ preventScroll: true }), 700);
      });
    }
    updateBulkCalculator();
  }

  // ── PRODUCT MODAL ─────────────────────────────────────────────────
  const overlay = document.getElementById('modal-overlay');
  const modalClose = document.getElementById('modal-close');
  const modalContent = document.getElementById('modal-content');

  function openProductModal(id) {
    const product = data.products.find(p => p.id === id);
    if (!product) return;
    modalContent.innerHTML = `
      <img src="${product.image}" alt="${product.name}" class="modal-img" />
      <div class="modal-body">
        <span class="modal-badge">${product.badge}</span>
        <h2>${product.name}</h2>
        <p>${product.description}</p>
        <div class="modal-specs">
          ${product.specs.map(s => `
            <div class="modal-spec-item">
              <strong>${s.label}</strong>
              <span>${s.value}</span>
            </div>
          `).join('')}
        </div>
        <div class="modal-price-row">
          <span class="modal-price">${product.price}</span>
          <a href="#contact" class="btn-primary" onclick="closeModal()">Order Now</a>
        </div>
      </div>
    `;
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  window.closeModal = function () {
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  };

  modalClose.addEventListener('click', window.closeModal);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) window.closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.closeModal(); });

  // ── CONTACT FORM ──────────────────────────────────────────────────
  const contactForm = document.getElementById('contact-form');
  if (contactForm) {
    const nameEl = contactForm.querySelector('#form-name');
    const phoneEl = contactForm.querySelector('#form-phone');
    const emailEl = contactForm.querySelector('#form-email');
    const inquiryEl = contactForm.querySelector('#form-inquiry');
    const messageEl = contactForm.querySelector('#form-message');

    function showInputError(inputEl, message) {
      if (!inputEl) return;
      const parent = inputEl.closest('.form-group');
      if (!parent) return;
      inputEl.classList.add('error-border');
      let errorMsg = parent.querySelector('.form-error-msg');
      if (!errorMsg) {
        errorMsg = document.createElement('span');
        errorMsg.className = 'form-error-msg';
        parent.appendChild(errorMsg);
      }
      errorMsg.textContent = message;
    }

    function clearInputError(inputEl) {
      if (!inputEl) return;
      inputEl.classList.remove('error-border');
      const parent = inputEl.closest('.form-group');
      if (parent) {
        const errorMsg = parent.querySelector('.form-error-msg');
        if (errorMsg) {
          errorMsg.remove();
        }
      }
    }

    if (nameEl) nameEl.addEventListener('input', () => clearInputError(nameEl));
    if (phoneEl) phoneEl.addEventListener('input', () => clearInputError(phoneEl));
    if (emailEl) emailEl.addEventListener('input', () => clearInputError(emailEl));
    if (inquiryEl) inquiryEl.addEventListener('change', () => clearInputError(inquiryEl));

    contactForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const btn = document.getElementById('form-submit');
      
      // Clear all existing errors first
      clearInputError(nameEl);
      clearInputError(phoneEl);
      clearInputError(emailEl);
      clearInputError(inquiryEl);

      let hasError = false;

      const name = (nameEl?.value || "").trim();
      const email = (emailEl?.value || "").trim();
      const phone = (phoneEl?.value || "").trim();
      const subject = (inquiryEl?.value || "").trim();
      const message = (messageEl?.value || "").trim();

      // Form validation
      if (!name) {
        showInputError(nameEl, 'Please enter your name.');
        hasError = true;
      }
      if (!phone) {
        showInputError(phoneEl, 'Please enter your phone number.');
        hasError = true;
      } else {
        const numericPhone = phone.replace(/[\s-+()]/g, '');
        if (numericPhone.length < 10) {
          showInputError(phoneEl, 'Please enter a valid phone number (minimum 10 digits).');
          hasError = true;
        }
      }
      if (!email) {
        showInputError(emailEl, 'Please enter your email address.');
        hasError = true;
      } else {
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailPattern.test(email)) {
          showInputError(emailEl, 'Please enter a valid email address.');
          hasError = true;
        }
      }
      if (!subject) {
        showInputError(inquiryEl, 'Please select an Inquiry Type.');
        hasError = true;
      }

      if (hasError) {
        return;
      }

      const websiteEl = contactForm.querySelector('#form-website');
      const inquiry = {
        name: name,
        email: email,
        phone: phone,
        subject: subject,
        message: message,
        website: (websiteEl?.value || '').trim()
      };

      const successEl = document.getElementById('form-success');
      const failureEl = document.getElementById('form-failure');
      if (successEl) successEl.classList.remove('show');
      if (failureEl) failureEl.classList.remove('show');
      btn.textContent = 'Sending...';
      btn.disabled = true;

      submitInquiry(inquiry)
        .then(() => {
          if (successEl) {
            successEl.classList.add('show');
            setTimeout(() => successEl.classList.remove('show'), 6000);
          }
          contactForm.reset();
          clearInputError(nameEl);
          clearInputError(phoneEl);
          clearInputError(emailEl);
          clearInputError(inquiryEl);
        })
        .catch(err => {
          console.error('Inquiry could not be sent:', err);
          showInquiryFallback(inquiry);
        })
        .finally(() => {
          btn.textContent = 'Send Message';
          btn.disabled = false;
        });
    });
  }

  function getInquiryApiUrl() {
    const configured = typeof window.CLARA_INQUIRY_API_URL === 'string'
      ? window.CLARA_INQUIRY_API_URL.trim()
      : '';
    return /^https:\/\//i.test(configured) ? configured : '/api/inquiries';
  }

  async function submitInquiry(inquiry) {
    const response = await fetch(getInquiryApiUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(inquiry)
    });
    if (!response.ok) throw new Error(`status_${response.status}`);
    const payload = await response.json();
    if (!payload || payload.ok !== true) throw new Error('invalid_response');
  }

  // If the inquiry service is unreachable, never pretend the message was sent:
  // offer WhatsApp with the visitor's message already filled in.
  function showInquiryFallback(inquiry) {
    const failureEl = document.getElementById('form-failure');
    if (!failureEl) {
      alert('Your message could not be sent. Please call or WhatsApp us.');
      return;
    }
    const contact = data.contact || {};
    const whatsapp = String(contact.whatsapp || '').replace(/[^0-9]/g, '');
    const waLink = document.getElementById('form-failure-whatsapp');
    if (waLink && whatsapp) {
      const text = [
        `Hello Pure CLARA, I am ${inquiry.name}.`,
        `Inquiry: ${inquiry.subject}`,
        `Phone: ${inquiry.phone}`,
        `Email: ${inquiry.email}`,
        inquiry.message
      ].filter(Boolean).join('\n');
      waLink.href = `https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`;
    }
    const phoneLink = document.getElementById('form-failure-phone');
    if (phoneLink && contact.phone) {
      phoneLink.textContent = contact.phone;
      phoneLink.href = `tel:${contact.phone.replace(/[^0-9+]/g, '')}`;
    }
    failureEl.classList.add('show');
  }

  // ── CAMPAIGN VIDEO PLAYER ─────────────────────────────────────────
  function initCampaignVideoPlayer() {
    const canvas = document.getElementById('campaign-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    const playerContainer = document.getElementById('campaign-player');
    const poster = document.getElementById('player-poster');
    const centerPlayBtn = document.getElementById('center-play-btn');
    const playPauseBtn = document.getElementById('play-pause-btn');
    const muteBtn = document.getElementById('mute-btn');
    const seekBar = document.getElementById('seek-bar');
    const seekProgress = document.getElementById('seek-progress');
    const volumeSlider = document.getElementById('volume-slider');
    const timeDisplay = document.getElementById('time-display');
    const fullscreenBtn = document.getElementById('fullscreen-btn');
    
    const playIcon = playPauseBtn.querySelector('.play-icon');
    const pauseIcon = playPauseBtn.querySelector('.pause-icon');
    const volumeUpIcon = muteBtn.querySelector('.volume-up-icon');
    const volumeMuteIcon = muteBtn.querySelector('.volume-mute-icon');

    // State variables
    let isPlaying = false;
    let isMuted = false;
    let currentVolume = 0.8;
    let currentTime = 0;
    const duration = 24; // 24 seconds total
    let lastTime = 0;
    let animFrameId = null;
    
    // Particle arrays
    let waterParticles = [];
    let splashParticles = [];
    let ripples = [];

    // Faucet path drawing details
    const faucetSpoutX = 350;
    const faucetSpoutY = 125;

    // Web Audio State
    let audioCtx = null;
    let droneOsc1 = null;
    let droneOsc2 = null;
    let droneGain = null;
    let bubbleInterval = null;

    function startAudio() {
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        
        if (!audioCtx) {
          audioCtx = new AudioContextClass();
          
          droneGain = audioCtx.createGain();
          droneGain.gain.setValueAtTime(0, audioCtx.currentTime);
          
          const filter = audioCtx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(350, audioCtx.currentTime);
          
          droneOsc1 = audioCtx.createOscillator();
          droneOsc1.type = 'triangle';
          droneOsc1.frequency.setValueAtTime(110, audioCtx.currentTime); // A2 (110Hz)
          
          droneOsc2 = audioCtx.createOscillator();
          droneOsc2.type = 'sine';
          droneOsc2.frequency.setValueAtTime(165, audioCtx.currentTime); // E3 (165Hz)
          
          droneOsc1.connect(droneGain);
          droneOsc2.connect(droneGain);
          droneGain.connect(filter);
          filter.connect(audioCtx.destination);
          
          droneOsc1.start();
          droneOsc2.start();
          
          // Bubbling droplet sound interval
          bubbleInterval = setInterval(() => {
            if (isPlaying && !isMuted) {
              playBubbleSound();
            }
          }, 140);
        }
        
        if (audioCtx.state === 'suspended') {
          audioCtx.resume();
        }
        
        updateAudioVolume();
      } catch (err) {
        console.warn("Web Audio failed to start:", err);
      }
    }

    function stopAudio() {
      if (droneGain && audioCtx) {
        droneGain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.4);
      }
    }

    function updateAudioVolume() {
      if (!audioCtx || !droneGain) return;
      const targetGain = (isPlaying && !isMuted) ? currentVolume * 0.12 : 0;
      droneGain.gain.linearRampToValueAtTime(targetGain, audioCtx.currentTime + 0.2);
    }

    function playBubbleSound() {
      if (!audioCtx || audioCtx.state === 'suspended') return;
      
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      osc.type = 'sine';
      // High frequency pure drop sound
      const baseFreq = 750 + Math.random() * 800;
      osc.frequency.setValueAtTime(baseFreq, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.5, audioCtx.currentTime + 0.1);
      
      gain.gain.setValueAtTime(currentVolume * 0.03 * (0.4 + Math.random() * 0.6), audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      osc.start();
      osc.stop(audioCtx.currentTime + 0.15);
    }

    // Canvas drawing helper function: draws one single frame of animation
    function drawFrame(t) {
      // 1. Clear with gradient
      const bgGrad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      bgGrad.addColorStop(0, '#040712');
      bgGrad.addColorStop(0.5, '#080d22');
      bgGrad.addColorStop(1, '#0c1b3e');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Draw grid overlay
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.02)';
      ctx.lineWidth = 1;
      const gridSize = 60;
      for (let x = 0; x < canvas.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      // 2. Draw animated Spotlights
      drawSpotlight(150, 0, 180, 'rgba(14, 116, 144, 0.2)', Math.sin(t * 0.8) * 0.12);
      drawSpotlight(640, 0, 260, 'rgba(34, 211, 238, 0.15)', Math.cos(t * 0.5) * 0.15);
      drawSpotlight(1100, 0, 200, 'rgba(168, 85, 247, 0.18)', Math.sin(t * 0.6) * 0.1);

      // 3. Draw Water ripples at the bottom
      drawRipples();

      // 4. Draw Water particles & splash particles
      drawParticles();

      // 5. Draw Faucet silhouette
      drawFaucet();

      // 6. Draw Text slide
      drawTextSlide(t);
    }

    function drawSpotlight(x, y, radius, color, rotationOffset) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotationOffset);
      
      const grad = ctx.createRadialGradient(0, 0, 10, 0, 400, radius);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'transparent');
      
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-radius, 720);
      ctx.lineTo(radius, 720);
      ctx.closePath();
      ctx.fill();
      
      ctx.restore();
    }

    function drawFaucet() {
      ctx.save();
      ctx.shadowBlur = 15;
      ctx.shadowColor = 'rgba(34, 211, 238, 0.4)';
      ctx.fillStyle = '#ffffff';
      
      // Vertical pipe going down from ceiling
      ctx.fillRect(180, 0, 30, 60);
      
      // Elbow joint
      ctx.beginPath();
      ctx.arc(195, 60, 15, 0, Math.PI);
      ctx.fill();
      
      // Horizontal pipe extending right
      ctx.fillRect(195, 45, 150, 30);
      
      // Valve housing (thick middle cylinder)
      ctx.fillRect(260, 35, 25, 50);
      
      // T-handle on top
      ctx.fillRect(270, 15, 5, 20); // neck
      ctx.fillRect(250, 10, 45, 8); // bar
      ctx.beginPath();
      ctx.arc(250, 14, 4, 0, Math.PI * 2);
      ctx.arc(295, 14, 4, 0, Math.PI * 2);
      ctx.fill();
      
      // Spout nozzle bend downwards
      ctx.beginPath();
      ctx.moveTo(330, 45);
      ctx.lineTo(360, 45);
      ctx.arcTo(360, 90, 340, 90, 15);
      ctx.lineTo(340, 90);
      ctx.arcTo(335, 90, 335, 75, 15);
      ctx.closePath();
      ctx.fill();
      
      // Nozzle flange
      ctx.fillRect(330, 75, 30, 10);
      
      ctx.restore();
    }

    function drawParticles() {
      ctx.save();
      ctx.shadowBlur = 10;
      ctx.shadowColor = 'rgba(34, 211, 238, 0.5)';
      
      // Draw falling water stream drops
      waterParticles.forEach(p => {
        ctx.fillStyle = `rgba(226, 242, 254, ${p.opacity})`;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.radius * 0.7, p.radius * 1.5, p.angle || 0, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw splash particles
      ctx.shadowColor = 'rgba(255, 255, 255, 0.7)';
      splashParticles.forEach(p => {
        ctx.fillStyle = `rgba(34, 211, 238, ${p.opacity})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      });
      
      ctx.restore();
    }

    function drawRipples() {
      ctx.save();
      ctx.lineWidth = 1.5;
      ripples.forEach(r => {
        ctx.strokeStyle = `rgba(34, 211, 238, ${r.opacity})`;
        ctx.shadowBlur = 12;
        ctx.shadowColor = 'rgba(34, 211, 238, 0.3)';
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.rx, r.ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();
    }

    function drawTextSlide(t) {
      const campaignData = data.campaign;
      if (!campaignData || !campaignData.slides) return;
      
      // Find current active slide
      let currentSlide = null;
      for (let i = campaignData.slides.length - 1; i >= 0; i--) {
        if (t >= campaignData.slides[i].time) {
          currentSlide = campaignData.slides[i];
          break;
        }
      }
      
      if (!currentSlide) return;

      const slideIndex = campaignData.slides.indexOf(currentSlide);
      const nextSlide = campaignData.slides[slideIndex + 1];
      const endTime = nextSlide ? nextSlide.time : duration;
      
      let opacity = 1.0;
      const transitionTime = 0.8;
      const timeInSlide = t - currentSlide.time;
      const timeLeftInSlide = endTime - t;
      
      if (timeInSlide < transitionTime) {
        opacity = timeInSlide / transitionTime;
      } else if (timeLeftInSlide < transitionTime) {
        opacity = timeLeftInSlide / transitionTime;
      }
      
      if (opacity <= 0) return;
      
      ctx.save();
      ctx.globalAlpha = opacity;
      
      const textX = 520;
      const textY = 280;
      
      // 1. Draw Section Tag (cyan uppercase)
      ctx.fillStyle = '#22d3ee';
      ctx.font = '600 13px "Inter", sans-serif';
      ctx.letterSpacing = '3px';
      ctx.fillText((campaignData.subtitle || "").toUpperCase(), textX, textY - 40);
      
      // 2. Draw Title Text (white elegant Playfair serif)
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 36px "Playfair Display", serif';
      ctx.shadowBlur = 10;
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      
      wrapText(ctx, currentSlide.text, textX, textY, 650, 46);
      
      // 3. Draw Subtitle / Description Text (silver Inter sans-serif)
      ctx.fillStyle = '#8ba8c0';
      ctx.font = '400 16px "Inter", sans-serif';
      ctx.shadowBlur = 0;
      
      const titleRowsCount = getWrappedRowsCount(ctx, currentSlide.text, 650);
      const subtextY = textY + (titleRowsCount * 46) + 12;
      wrapText(ctx, currentSlide.subtext, textX, subtextY, 600, 26);
      
      ctx.restore();
    }

    function wrapText(context, text, x, y, maxWidth, lineHeight) {
      const words = text.split(' ');
      let line = '';
      let currentY = y;
      
      for (let n = 0; n < words.length; n++) {
        const testLine = line + words[n] + ' ';
        const metrics = context.measureText(testLine);
        const testWidth = metrics.width;
        if (testWidth > maxWidth && n > 0) {
          context.fillText(line, x, currentY);
          line = words[n] + ' ';
          currentY += lineHeight;
        } else {
          line = testLine;
        }
      }
      context.fillText(line, x, currentY);
    }
    
    function getWrappedRowsCount(context, text, maxWidth) {
      const words = text.split(' ');
      let line = '';
      let count = 1;
      for (let n = 0; n < words.length; n++) {
        const testLine = line + words[n] + ' ';
        const metrics = context.measureText(testLine);
        if (metrics.width > maxWidth && n > 0) {
          line = words[n] + ' ';
          count++;
        } else {
          line = testLine;
        }
      }
      return count;
    }

    // Physics Update Logic
    function updatePhysics(dt) {
      // 1. Generate new falling water droplets
      if (currentTime > 0.8 && currentTime < 23.5) {
        const spawnCount = 2;
        for (let i = 0; i < spawnCount; i++) {
          waterParticles.push({
            x: faucetSpoutX - 4 + Math.random() * 8,
            y: faucetSpoutY,
            vx: -0.3 + Math.random() * 0.6,
            vy: 1 + Math.random() * 2,
            radius: 2.0 + Math.random() * 1.5,
            opacity: 0.6 + Math.random() * 0.4
          });
        }
      }

      // 2. Update falling water droplets
      const gravity = 0.22;
      const targetY = canvas.height * 0.82; // ripple splash line
      
      waterParticles = waterParticles.filter(p => {
        p.vy += gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.angle = Math.atan2(p.vy, p.vx) - Math.PI / 2;
        
        if (p.y >= targetY) {
          const splashCount = 1 + Math.floor(Math.random() * 2);
          for (let j = 0; j < splashCount; j++) {
            splashParticles.push({
              x: p.x,
              y: targetY - 2,
              vx: -1.5 + Math.random() * 3,
              vy: -2.0 - Math.random() * 2.5,
              radius: p.radius * 0.4 + 0.4,
              opacity: 0.8 + Math.random() * 0.2,
              life: 1.0,
              decay: 0.05 + Math.random() * 0.05
            });
          }
          
          if (Math.random() < 0.20) {
            ripples.push({
              x: p.x,
              y: targetY,
              rx: 2,
              ry: 0.5,
              opacity: 0.7,
              expansion: 1.2 + Math.random() * 1.5
            });
          }
          return false;
        }
        return p.y < canvas.height;
      });

      // 3. Update splash particles
      splashParticles = splashParticles.filter(p => {
        p.vy += gravity * 0.8;
        p.x += p.vx;
        p.y += p.vy;
        p.opacity -= p.decay;
        return p.opacity > 0 && p.y < canvas.height;
      });

      // 4. Update ripples expansion
      ripples = ripples.filter(r => {
        r.rx += r.expansion;
        r.ry = r.rx * 0.25;
        r.opacity -= 0.02;
        return r.opacity > 0;
      });
    }

    // Main Loop
    function animLoop(timestamp) {
      if (!isPlaying) return;

      if (!lastTime) lastTime = timestamp;
      const dt = (timestamp - lastTime) / 1000;
      lastTime = timestamp;
      
      const cappedDt = Math.min(dt, 0.1);
      currentTime += cappedDt;
      
      if (currentTime >= duration) {
        handleVideoEnded();
        return;
      }

      seekBar.value = currentTime;
      updateProgressBar();
      updateTimeDisplay();

      updatePhysics(cappedDt);
      drawFrame(currentTime);

      animFrameId = requestAnimationFrame(animLoop);
    }

    function updateProgressBar() {
      const pct = (currentTime / duration) * 100;
      seekProgress.style.width = pct + '%';
    }

    function updateTimeDisplay() {
      const formatTime = (seconds) => {
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return `${m}:${s < 10 ? '0' : ''}${s}`;
      };
      timeDisplay.textContent = `${formatTime(currentTime)} / ${formatTime(duration)}`;
    }

    function playVideo() {
      isPlaying = true;
      poster.classList.add('hidden');
      playIcon.classList.add('hidden');
      pauseIcon.classList.remove('hidden');
      playPauseBtn.setAttribute('aria-label', 'Pause');
      
      startAudio();
      
      lastTime = 0;
      animFrameId = requestAnimationFrame(animLoop);
    }

    function pauseVideo() {
      isPlaying = false;
      playIcon.classList.remove('hidden');
      pauseIcon.classList.add('hidden');
      playPauseBtn.setAttribute('aria-label', 'Play');
      
      stopAudio();
      
      if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
      drawFrame(currentTime);
    }

    function togglePlay() {
      if (isPlaying) {
        pauseVideo();
      } else {
        playVideo();
      }
    }

    function handleVideoEnded() {
      isPlaying = false;
      currentTime = 0;
      seekBar.value = 0;
      updateProgressBar();
      updateTimeDisplay();
      
      waterParticles = [];
      splashParticles = [];
      ripples = [];
      
      poster.classList.remove('hidden');
      playIcon.classList.remove('hidden');
      pauseIcon.classList.add('hidden');
      playPauseBtn.setAttribute('aria-label', 'Play');
      
      stopAudio();
      
      if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
      drawFrame(0);
    }

    // Event Bindings
    centerPlayBtn.addEventListener('click', playVideo);
    playPauseBtn.addEventListener('click', togglePlay);
    canvas.addEventListener('click', togglePlay);

    seekBar.addEventListener('input', (e) => {
      currentTime = parseFloat(e.target.value);
      updateProgressBar();
      updateTimeDisplay();
      waterParticles = [];
      splashParticles = [];
      drawFrame(currentTime);
    });

    muteBtn.addEventListener('click', () => {
      isMuted = !isMuted;
      if (isMuted) {
        volumeUpIcon.classList.add('hidden');
        volumeMuteIcon.classList.remove('hidden');
        muteBtn.setAttribute('aria-label', 'Unmute');
        volumeSlider.value = 0;
      } else {
        volumeUpIcon.classList.remove('hidden');
        volumeMuteIcon.classList.add('hidden');
        muteBtn.setAttribute('aria-label', 'Mute');
        volumeSlider.value = currentVolume;
      }
      updateAudioVolume();
    });

    volumeSlider.addEventListener('input', (e) => {
      currentVolume = parseFloat(e.target.value);
      if (currentVolume === 0) {
        isMuted = true;
        volumeUpIcon.classList.add('hidden');
        volumeMuteIcon.classList.remove('hidden');
        muteBtn.setAttribute('aria-label', 'Unmute');
      } else {
        isMuted = false;
        volumeUpIcon.classList.remove('hidden');
        volumeMuteIcon.classList.add('hidden');
        muteBtn.setAttribute('aria-label', 'Mute');
      }
      updateAudioVolume();
    });

    fullscreenBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        playerContainer.requestFullscreen().catch(err => {
          console.warn("Fullscreen request failed:", err);
        });
      } else {
        document.exitFullscreen();
      }
    });

    // Custom cursor hover states for player elements
    const cursor = document.getElementById('water-cursor');
    if (window.innerWidth > 768 && cursor) {
      playerContainer.querySelectorAll('button, input[type="range"]').forEach(el => {
        el.addEventListener('mouseenter', () => cursor.classList.add('hover'));
        el.addEventListener('mouseleave', () => cursor.classList.remove('hover'));
      });
    }

    // Initial render
    drawFrame(0);
  }

  // ── DYNAMIC MAP INTEGRATION ─────────────────────────────────────────
  const googleMapStyles = [
    { elementType: "geometry", stylers: [{ color: "#0b0f19" }] },
    { elementType: "labels.text.stroke", stylers: [{ color: "#0b0f19" }] },
    { elementType: "labels.text.fill", stylers: [{ color: "#74828f" }] },
    {
      featureType: "administrative.locality",
      elementType: "labels.text.fill",
      stylers: [{ color: "#38bdf8" }],
    },
    {
      featureType: "poi",
      elementType: "labels.text.fill",
      stylers: [{ color: "#74828f" }],
    },
    {
      featureType: "poi.park",
      elementType: "geometry",
      stylers: [{ color: "#0d1b2a" }],
    },
    {
      featureType: "poi.park",
      elementType: "labels.text.fill",
      stylers: [{ color: "#588157" }],
    },
    {
      featureType: "road",
      elementType: "geometry",
      stylers: [{ color: "#1e293b" }],
    },
    {
      featureType: "road",
      elementType: "geometry.stroke",
      stylers: [{ color: "#334155" }],
    },
    {
      featureType: "road",
      elementType: "labels.text.fill",
      stylers: [{ color: "#64748b" }],
    },
    {
      featureType: "road.highway",
      elementType: "geometry",
      stylers: [{ color: "#0f172a" }],
    },
    {
      featureType: "road.highway",
      elementType: "geometry.stroke",
      stylers: [{ color: "#1e293b" }],
    },
    {
      featureType: "road.highway",
      elementType: "labels.text.fill",
      stylers: [{ color: "#f8fafc" }],
    },
    {
      featureType: "water",
      elementType: "geometry",
      stylers: [{ color: "#071c35" }],
    },
    {
      featureType: "water",
      elementType: "labels.text.fill",
      stylers: [{ color: "#0ea5e9" }],
    },
    {
      featureType: "water",
      elementType: "labels.text.stroke",
      stylers: [{ color: "#071c35" }],
    },
  ];

  const waterDropSvg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="38" height="38" fill="none">
      <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" fill="url(#drop-grad)" stroke="#22d3ee" stroke-width="1.5"/>
      <circle cx="12" cy="14" r="3" fill="#ffffff" opacity="0.3"/>
      <defs>
        <linearGradient id="drop-grad" x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#0ea5e9"/>
          <stop offset="100%" stop-color="#0284c7"/>
        </linearGradient>
      </defs>
    </svg>
  `;

  function loadGoogleMaps(apiKey, callback) {
    if (window.google && window.google.maps) {
      callback();
      return;
    }
    if (document.getElementById('google-maps-api-script')) {
      const checkInterval = setInterval(() => {
        if (window.google && window.google.maps) {
          clearInterval(checkInterval);
          callback();
        }
      }, 100);
      return;
    }
    const script = document.createElement('script');
    script.id = 'google-maps-api-script';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&callback=initGoogleMap`;
    script.async = true;
    script.defer = true;
    window.initGoogleMap = () => {
      delete window.initGoogleMap;
      callback();
    };
    document.head.appendChild(script);
  }

  function loadLeaflet(callback) {
    if (window.L) {
      callback();
      return;
    }
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.onload = () => callback();
    document.head.appendChild(script);
  }

  function populateMap() {
    const m = data.map || {
      apiKey: "",
      latitude: 23.073171,
      longitude: 72.731736,
      zoom: 8,
      factoryName: "Huka Gam, Huka, Gujarat 382330",
      address: "Huka Gam, Huka, Gujarat 382330",
      phone: "+91 96625 50051",
      email: "info@pureclarawater.com",
      timings: "Mon - Sat: 9:00 AM - 6:00 PM"
    };

    // Update details card info
    setText('map-pane-title', m.factoryName);
    setText('map-pane-address', m.address);
    setText('map-pane-phone', m.phone);
    setText('map-pane-email', m.email);
    setText('map-pane-timings', m.timings);

    const dirBtn = document.getElementById('map-pane-directions-btn');
    if (dirBtn) {
      dirBtn.href = `https://www.google.com/maps/dir/23.0424576,72.5090304/${m.latitude},${m.longitude}`;
    }

    // Reset container to clear map instances cleanly
    const wrapper = document.querySelector('.map-view-pane');
    let container = document.getElementById('map-container');
    if (wrapper && container) {
      const newContainer = document.createElement('div');
      newContainer.id = 'map-container';
      newContainer.className = 'map-container';
      container.remove();
      wrapper.prepend(newContainer);
    }

    const hasKey = m.apiKey && m.apiKey.trim() !== "" && m.apiKey.indexOf("YOUR_") === -1;
    if (hasKey) {
      loadGoogleMaps(m.apiKey.trim(), () => {
        renderGoogleMap(m);
      });
    } else {
      // A normal Google Maps embed does not need a Maps JavaScript API key.
      // It keeps the location usable until a billing-enabled browser key is
      // deliberately configured for the richer, custom JavaScript map.
      renderGoogleMapsEmbed(m);
    }
  }

  function renderGoogleMapsEmbed(m) {
    const latitude = Number.parseFloat(m.latitude);
    const longitude = Number.parseFloat(m.longitude);
    const mapContainer = document.getElementById('map-container');
    if (!mapContainer || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    const zoom = Math.min(20, Math.max(1, Number.parseInt(m.zoom, 10) || 15));
    const iframe = document.createElement('iframe');
    iframe.title = `${m.factoryName || 'Pure CLARA Factory'} location map`;
    iframe.loading = 'lazy';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'no-referrer-when-downgrade';
    iframe.src = `https://www.google.com/maps?q=${encodeURIComponent(`${latitude},${longitude}`)}&z=${zoom}&output=embed`;

    mapContainer.replaceChildren(iframe);
  }

  function renderGoogleMap(m) {
    const coords = { lat: parseFloat(m.latitude), lng: parseFloat(m.longitude) };
    const mapContainer = document.getElementById('map-container');
    if (!mapContainer) return;
    const map = new google.maps.Map(mapContainer, {
      center: coords,
      zoom: parseInt(m.zoom) || 15,
      styles: [], // Set to empty to use Google's standard light theme
      disableDefaultUI: false,
      zoomControl: true,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false
    });

    const markerIconUrl = 'data:image/svg+xml;utf-8,' + encodeURIComponent(waterDropSvg);

    const marker = new google.maps.Marker({
      position: coords,
      map: map,
      title: m.factoryName,
      icon: {
        url: markerIconUrl,
        scaledSize: new google.maps.Size(38, 38),
        origin: new google.maps.Point(0, 0),
        anchor: new google.maps.Point(19, 38)
      }
    });

    const infoWindow = new google.maps.InfoWindow({
      content: `<div style="color:#0f172a;font-family:sans-serif;padding:5px;max-width:200px;">
        <strong style="display:block;margin-bottom:3px;">${m.factoryName}</strong>
        <span style="font-size:12px;color:#475569;">${m.address}</span>
      </div>`
    });

    marker.addListener('click', () => {
      infoWindow.open(map, marker);
    });
  }

  function renderLeafletMap(m) {
    const coords = [parseFloat(m.latitude), parseFloat(m.longitude)];
    const mapContainer = document.getElementById('map-container');
    if (!mapContainer) return;
    const map = L.map(mapContainer, {
      center: coords,
      zoom: parseInt(m.zoom) || 15,
      zoomControl: true
    });

    // Use the key-free OpenStreetMap layer until a Google Maps browser key is set.
    // This avoids the Carto "API KEY REQUIRED" tile error seen on the public site.
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
    }).addTo(map);

    const customIcon = L.divIcon({
      html: `<div class="custom-map-marker">${waterDropSvg}</div>`,
      className: 'custom-map-marker-container',
      iconSize: [38, 38],
      iconAnchor: [19, 38],
      popupAnchor: [0, -38]
    });

    const marker = L.marker(coords, { icon: customIcon }).addTo(map);
    marker.bindPopup(`<div style="font-family:sans-serif;padding:2px;">
      <strong style="display:block;margin-bottom:3px;color:#fff;">${m.factoryName}</strong>
      <span style="font-size:12px;color:#94a3b8;">${m.address}</span>
    </div>`).openPopup();
  }

  // ── INIT ──────────────────────────────────────────────────────────
  populateAll();
  loadPublishedContent();
  loadPublishedOffer();
  initCampaignVideoPlayer();

  // Re-render when the admin panel publishes in another tab of this browser.
  window.addEventListener('storage', (e) => {
    if (e.key === 'claraContentCache') populateAll();
  });

})();
