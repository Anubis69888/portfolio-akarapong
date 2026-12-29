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
  const currentPage = document.body.dataset.page || 'index';

  // Directional cross-document View Transition types (Modern Web Guidance)
  function getPageIndexFromUrl(urlStr) {
    try {
      const p = new URL(urlStr, window.location.href).pathname;
      const file = (p.split('/').pop() || 'index.html').replace(/\.html$/i, '') || 'index';
      const idx = PAGE_ORDER.indexOf(file);
      return idx === -1 ? 0 : idx;
    } catch (e) {
      return 0;
    }
  }

  if ('onpagereveal' in window && !reducedMotion) {
    window.addEventListener('pagereveal', (e) => {
      if (!e.viewTransition) return;
      let dir = '';
      if (window.navigation && window.navigation.activation && window.navigation.activation.from) {
        const fromIdx = getPageIndexFromUrl(window.navigation.activation.from.url);
        const toIdx = getPageIndexFromUrl(window.navigation.activation.entry.url);
        if (toIdx !== fromIdx) dir = toIdx > fromIdx ? 'forward' : 'backward';
      } else {
        try { dir = sessionStorage.getItem('nav_dir') || ''; } catch (err) {}
      }
      if (dir) e.viewTransition.types.add(dir);
    });
  }

  // ===== 1. Animated Sliding Navigation Indicator =====
  const nav = document.querySelector('nav.site-nav');
  if (nav) {
    let indicator = nav.querySelector('.nav-indicator');
    if (!indicator) {
      indicator = document.createElement('span');
      indicator.className = 'nav-indicator';
      indicator.setAttribute('aria-hidden', 'true');
      nav.prepend(indicator);
    }

    const links = Array.from(nav.querySelectorAll('a[data-nav]'));
    const activeLink = links.find((a) => a.dataset.nav === currentPage) || links[0];

    function placeIndicator(target, animate) {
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
    }

    // Check if arriving from another tab so we glide the pill smoothly on arrival
    let prevPage = null;
    try {
      prevPage = sessionStorage.getItem('nav_prev_page');
      sessionStorage.removeItem('nav_prev_page');
    } catch (e) {}

    const prevLink = prevPage && prevPage !== currentPage
      ? links.find((a) => a.dataset.nav === prevPage)
      : null;

    if (prevLink && !reducedMotion && !('onpagereveal' in window)) {
      placeIndicator(prevLink, false);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => placeIndicator(activeLink, true));
      });
    } else {
      placeIndicator(activeLink, false);
    }

    // Reposition accurately after custom web fonts load & on viewport resize
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => placeIndicator(activeLink, false));
    }
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => placeIndicator(activeLink, false), 80);
    }, { passive: true });

    // Immediate tactile feedback & glide on click
    links.forEach((link) => {
      link.addEventListener('click', (e) => {
        const targetPage = link.dataset.nav;
        const currIdx = PAGE_ORDER.indexOf(currentPage);
        const nextIdx = PAGE_ORDER.indexOf(targetPage);

        // Press ripple inside clicked tab
        if (!reducedMotion) {
          const ripple = document.createElement('span');
          ripple.className = 'nav-ripple';
          link.appendChild(ripple);
          setTimeout(() => ripple.remove(), 460);
        }

        if (targetPage === currentPage) {
          e.preventDefault();
          window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
          return;
        }

        // Slide indicator immediately on press for instant tactile response
        links.forEach((a) => a.classList.remove('active'));
        link.classList.add('active');
        placeIndicator(link, true);

        try {
          sessionStorage.setItem('nav_prev_page', currentPage);
          sessionStorage.setItem('nav_dir', nextIdx >= currIdx ? 'forward' : 'backward');
        } catch (err) {}
      });
    });
  }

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
