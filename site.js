/* ==========================================================================
   Akarapong Masapunt — Shared 60fps Motion & Navigation Controller
   Zero dependencies, compositor-only transforms, respects reduced motion
   ========================================================================== */
(function () {
  'use strict';

  const root = document.documentElement;
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const PAGE_ORDER = ['index', 'skills', 'education', 'experience', 'contact'];
  const PAGE_META = {
    index: { kicker: 'PORTFOLIO', title: 'อัครพงษ์ มะสะพันธ์' },
    skills: { kicker: 'SKILLS & WORKS', title: 'ทักษะและผลงาน' },
    education: { kicker: 'EDUCATION', title: 'ประวัติการศึกษา' },
    experience: { kicker: 'EXPERIENCE', title: 'ประสบการณ์และเป้าหมาย' },
    contact: { kicker: 'CONTACT', title: 'ช่องทางการติดต่อ' }
  };
  const currentPage = document.body.dataset.page || 'index';
  const PT_KEY = 'akarapong_pt_active';

  function getPageKeyFromUrl(urlStr) {
    try {
      const p = new URL(urlStr, window.location.href).pathname;
      const file = (p.split('/').pop() || 'index.html').replace(/\.html$/i, '') || 'index';
      return PAGE_ORDER.indexOf(file) !== -1 ? file : null;
    } catch (e) {
      return null;
    }
  }

  function getPageIndexFromUrl(urlStr) {
    const key = getPageKeyFromUrl(urlStr);
    const idx = key ? PAGE_ORDER.indexOf(key) : -1;
    return idx === -1 ? 0 : idx;
  }

  // ===== 0. Cinematic 60/120fps 3D Card Portal Page Transition =====
  let ptStage = null;
  let ptKicker = null;
  let ptTitle = null;
  let ptCleanupTimer = 0;
  let isTransitioning = false;

  function ensureTransitionStage() {
    if (ptStage) return ptStage;
    const stage = document.createElement('div');
    stage.id = 'pageTransition';
    stage.className = 'pt-stage';
    stage.setAttribute('aria-hidden', 'true');
    stage.innerHTML =
      '<div class="pt-backdrop"></div>' +
      '<div class="pt-ribbon pt-ribbon-1"></div>' +
      '<div class="pt-ribbon pt-ribbon-2"></div>' +
      '<div class="pt-ring-wrap"><div class="pt-ring"></div><div class="pt-ring-inner"></div></div>' +
      '<div class="pt-deck">' +
        '<div class="pt-card-echo pt-echo-1"></div>' +
        '<div class="pt-card-echo pt-echo-2"></div>' +
        '<div class="pt-card-main">' +
          '<span class="pt-monogram">' +
            '<svg viewBox="0 0 24 24" fill="none">' +
              '<path d="M4.5 20L12 4L14.2 8.8L9 20H4.5Z" fill="#f3e8ff"/>' +
              '<path d="M12.2 12.6L14.2 8.8L19.5 20H15.2L12.2 12.6Z" fill="#a855f7"/>' +
            '</svg>' +
          '</span>' +
          '<span class="pt-kicker"></span>' +
          '<span class="pt-title"></span>' +
          '<span class="pt-line"></span>' +
        '</div>' +
        '<span class="pt-shard s1"></span>' +
        '<span class="pt-shard s2"></span>' +
        '<span class="pt-shard s3"></span>' +
      '</div>';
    document.body.appendChild(stage);
    ptStage = stage;
    ptKicker = stage.querySelector('.pt-kicker');
    ptTitle = stage.querySelector('.pt-title');
    return stage;
  }

  function clearTransitionState() {
    clearTimeout(ptCleanupTimer);
    isTransitioning = false;
    root.classList.remove('pt-boot-shield', 'pt-leaving', 'pt-reveal', 'pt-dir-forward', 'pt-dir-backward');
    if (ptStage) {
      ptStage.classList.remove('is-active', 'is-leaving', 'is-entering', 'dir-forward', 'dir-backward');
    }
  }

  function runEnterTransition() {
    let payload = null;
    try {
      const raw = sessionStorage.getItem(PT_KEY);
      if (raw) {
        sessionStorage.removeItem(PT_KEY);
        payload = JSON.parse(raw);
      }
    } catch (e) {}

    // Never collide with reduced-motion or the homepage 1-hour cinematic intro
    if (reducedMotion || root.classList.contains('intro-active') || !payload || !payload.ts || (Date.now() - payload.ts) > 5000) {
      root.classList.remove('pt-boot-shield');
      return false;
    }

    const dir = payload.dir === 'backward' ? 'backward' : 'forward';
    const meta = PAGE_META[currentPage] || PAGE_META.index;
    const stage = ensureTransitionStage();
    ptKicker.textContent = meta.kicker;
    ptTitle.textContent = meta.title;

    stage.classList.remove('is-leaving', 'dir-forward', 'dir-backward');
    stage.classList.add('is-active', 'is-entering', 'dir-' + dir);
    root.classList.add('pt-reveal', 'pt-dir-' + dir);
    // Stage is now mounted at z-index 65; drop boot shield cleanly
    root.classList.remove('pt-boot-shield');

    ptCleanupTimer = setTimeout(clearTransitionState, 480);
    return true;
  }

  const enteredWithPortal = runEnterTransition();

  // ===== 1. Animated Sliding Navigation Indicator =====
  const nav = document.querySelector('nav.site-nav');
  let navLinks = [];
  let activeNavLink = null;
  let placeIndicator = function () {};

  if (nav) {
    let indicator = nav.querySelector('.nav-indicator');
    if (!indicator) {
      indicator = document.createElement('span');
      indicator.className = 'nav-indicator';
      indicator.setAttribute('aria-hidden', 'true');
      nav.prepend(indicator);
    }

    navLinks = Array.from(nav.querySelectorAll('a[data-nav]'));
    activeNavLink = navLinks.find((a) => a.dataset.nav === currentPage) || navLinks[0];

    placeIndicator = function (target, animate) {
      if (!target) return;
      const left = target.offsetLeft;
      const width = target.offsetWidth;
      if (width <= 0) return;
      if (animate && !reducedMotion) {
        indicator.classList.add('is-animated');
      } else {
        indicator.classList.remove('is-animated');
      }
      indicator.style.width = width + 'px';
      indicator.style.transform = `translate3d(${left}px, 0, 0)`;
      indicator.classList.add('is-ready');
    };

    let prevPage = null;
    try {
      prevPage = sessionStorage.getItem('nav_prev_page');
      sessionStorage.removeItem('nav_prev_page');
    } catch (e) {}

    const prevLink = prevPage && prevPage !== currentPage
      ? navLinks.find((a) => a.dataset.nav === prevPage)
      : null;

    if (prevLink && !reducedMotion && !enteredWithPortal && !('onpagereveal' in window)) {
      placeIndicator(prevLink, false);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => placeIndicator(activeNavLink, true));
      });
    } else {
      placeIndicator(activeNavLink, false);
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!isTransitioning) placeIndicator(activeNavLink, false);
      });
    }
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!isTransitioning) placeIndicator(activeNavLink, false);
      }, 80);
    }, { passive: true });
  }

  function triggerPortalNavigation(targetUrl, targetPage, clickedNavLink) {
    if (isTransitioning) return;
    isTransitioning = true;

    const currIdx = PAGE_ORDER.indexOf(currentPage);
    const nextIdx = PAGE_ORDER.indexOf(targetPage);
    const dir = nextIdx >= currIdx ? 'forward' : 'backward';

    // Glide floating navbar pill immediately to destination tab
    const destNavLink = clickedNavLink || navLinks.find((a) => a.dataset.nav === targetPage);
    if (destNavLink && navLinks.length) {
      navLinks.forEach((a) => a.classList.remove('active'));
      destNavLink.classList.add('active');
      placeIndicator(destNavLink, true);
    }

    try {
      sessionStorage.setItem('nav_prev_page', currentPage);
      sessionStorage.setItem('nav_dir', dir);
      sessionStorage.setItem(PT_KEY, JSON.stringify({ dir, to: targetPage, from: currentPage, ts: Date.now() }));
    } catch (err) {}

    // Warm up destination HTML in browser cache during the 290ms exit sweep
    if (window.fetch) {
      fetch(targetUrl, { credentials: 'same-origin' }).catch(() => {});
    }

    const meta = PAGE_META[targetPage] || PAGE_META.index;
    const stage = ensureTransitionStage();
    ptKicker.textContent = meta.kicker;
    ptTitle.textContent = meta.title;

    stage.classList.remove('is-entering', 'dir-forward', 'dir-backward');
    stage.classList.add('is-active');
    void stage.offsetWidth;
    stage.classList.add('is-leaving', 'dir-' + dir);
    root.classList.add('pt-leaving', 'pt-dir-' + dir);

    setTimeout(() => {
      window.location.href = targetUrl;
    }, 300);
  }

  // Global delegated handler for navbar tabs and all internal page links
  document.addEventListener('click', (e) => {
    const link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!link) return;

    // Press ripple on navbar tabs
    const isNavTab = link.matches('nav.site-nav a[data-nav]');
    if (isNavTab && !reducedMotion) {
      const ripple = document.createElement('span');
      ripple.className = 'nav-ripple';
      link.appendChild(ripple);
      setTimeout(() => ripple.remove(), 460);
    }

    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if ((link.target && link.target !== '_self') || link.hasAttribute('download')) return;

    let url;
    try {
      url = new URL(link.getAttribute('href'), window.location.href);
    } catch (err) {
      return;
    }

    if (url.origin !== window.location.origin) return;
    // Allow full intro replay link (?intro=1) to navigate directly without portal overlap
    if (url.searchParams.get('intro') === '1') return;

    const targetPage = link.dataset.nav || getPageKeyFromUrl(url.href);
    if (!targetPage) return;

    // Same page link: smooth scroll to top (unless pointing to an in-page hash)
    if (targetPage === currentPage) {
      if (!url.hash || url.hash === '#top') {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      }
      return;
    }

    if (reducedMotion) return;

    e.preventDefault();
    triggerPortalNavigation(url.href, targetPage, isNavTab ? link : null);
  });

  // Always clean up if page is restored from bfcache (browser Back/Forward)
  window.addEventListener('pageshow', (e) => {
    if (e.persisted || isTransitioning) {
      clearTransitionState();
      if (navLinks.length && activeNavLink) {
        navLinks.forEach((a) => a.classList.remove('active'));
        activeNavLink.classList.add('active');
        placeIndicator(activeNavLink, false);
      }
    }
  });

  // ===== 2. Compositor-Only Top Scroll Progress Beam =====
  const progressBar = document.querySelector('.scroll-progress');
  if (progressBar && !reducedMotion) {
    let scrollRaf = 0;
    function updateScrollProgress() {
      scrollRaf = 0;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      progressBar.style.transform = `scaleX(${pct.toFixed(4)})`;
    }
    window.addEventListener('scroll', () => {
      if (!scrollRaf) scrollRaf = requestAnimationFrame(updateScrollProgress);
    }, { passive: true });
    updateScrollProgress();
  }

  // ===== 3. Compositor-Only Cursor Spotlight & Interactive Card Sheen =====
  const spotlight = document.getElementById('spotlight');
  if (finePointer && !reducedMotion) {
    let ptrX = -999, ptrY = -999, ptrRaf = 0;
    let activeCard = null;

    function flushPointer() {
      ptrRaf = 0;
      if (spotlight) {
        spotlight.style.transform = `translate3d(${(ptrX - 280).toFixed(1)}px, ${(ptrY - 280).toFixed(1)}px, 0)`;
      }
      if (activeCard) {
        const r = activeCard.getBoundingClientRect();
        activeCard.style.setProperty('--mx', (ptrX - r.left).toFixed(1) + 'px');
        activeCard.style.setProperty('--my', (ptrY - r.top).toFixed(1) + 'px');
      }
    }

    window.addEventListener('pointermove', (e) => {
      ptrX = e.clientX;
      ptrY = e.clientY;
      activeCard = e.target && e.target.closest ? e.target.closest('.panel, [data-glow]') : null;
      if (!ptrRaf) ptrRaf = requestAnimationFrame(flushPointer);
    }, { passive: true });
  }

  // ===== 4. Scroll-Triggered Staggered Reveals (Zero Layout Shift) =====
  const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
  if (revealEls.length > 0) {
    if (reducedMotion || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-visible'));
    } else {
      const revealObs = new IntersectionObserver((entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.06, rootMargin: '0px 0px -24px 0px' });

      // Reveal above-the-fold items cleanly on next frame, observe rest
      const vh = window.innerHeight || 800;
      revealEls.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.94) {
          requestAnimationFrame(() => el.classList.add('is-visible'));
        } else {
          revealObs.observe(el);
        }
      });
    }
  }

  // ===== 5. Animated Numeric Count-Ups ([data-count]) =====
  const countEls = Array.from(document.querySelectorAll('[data-count]'));
  if (countEls.length > 0) {
    function runCount(el) {
      if (el.dataset.counted) return;
      el.dataset.counted = '1';
      const target = parseFloat(el.dataset.count);
      const decimals = Number(el.dataset.decimals || 0);
      const suffix = el.dataset.suffix || '';
      const prefix = el.dataset.prefix || '';
      if (reducedMotion || isNaN(target)) {
        el.textContent = prefix + target.toFixed(decimals) + suffix;
        return;
      }
      const dur = 950;
      const t0 = performance.now();
      function step(now) {
        const p = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 4);
        el.textContent = prefix + (target * eased).toFixed(decimals) + suffix;
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = prefix + target.toFixed(decimals) + suffix;
      }
      requestAnimationFrame(step);
    }

    if ('IntersectionObserver' in window && !reducedMotion) {
      const countObs = new IntersectionObserver((entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            runCount(entry.target);
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.25 });
      countEls.forEach((el) => countObs.observe(el));
    } else {
      countEls.forEach(runCount);
    }
  }

  // ===== 6. Global Toast & Copy Helpers =====
  const toastEl = document.getElementById('toast');
  let toastTimer = 0;

  window.showToast = function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2300);
  };

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.copy;
      if (!val) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).catch(() => {});
      }
      btn.classList.add('is-copied');
      setTimeout(() => btn.classList.remove('is-copied'), 1300);
      window.showToast(`คัดลอก “${val}” เรียบร้อยแล้ว`);
    });
  });

  // ===== 7. Shared QR Modal =====
  const qrModal = document.getElementById('qrModal');
  if (qrModal) {
    const closeModal = () => qrModal.classList.remove('open');
    window.openQrModal = () => qrModal.classList.add('open');

    document.querySelectorAll('[data-open-qr]').forEach((trigger) => {
      trigger.addEventListener('click', () => qrModal.classList.add('open'));
    });

    const closeBtn = qrModal.querySelector('.modal-close');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    qrModal.addEventListener('click', (e) => {
      if (e.target === qrModal) closeModal();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && qrModal.classList.contains('open')) closeModal();
    });
  }

  root.classList.add('js-ready');
})();
