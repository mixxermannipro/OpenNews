/* Progressive Enhancement for the OpenNews landing pages (/ and /en/).
   Everything remains readable and usable without JS or with reduced motion.
   Strict CSP compliance: zero innerHTML writes, zero inline style attributes, zero network calls. */
import './landing.css';

(function initLanding() {
  'use strict';

  try {
    const htmlEl = document.documentElement;
    const isEnglish = htmlEl.lang === 'en';
    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* 1. Theme toggle (data-theme attribute, persisted under opennews-theme) */
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
      themeToggle.addEventListener('click', () => {
        const isDark = htmlEl.dataset.theme !== 'dark';
        htmlEl.dataset.theme = isDark ? 'dark' : 'light';
        try {
          localStorage.setItem('opennews-theme', isDark ? 'dark' : 'light');
        } catch {
          /* localStorage may be blocked */
        }
      });
    }

    /* 2. Native <details> mobile navigation auto-close on click / Escape */
    const mobileMenu = document.getElementById('mobile-menu-details') as HTMLDetailsElement | null;
    if (mobileMenu) {
      document.querySelectorAll('.mobile-nav-link').forEach((link) => {
        link.addEventListener('click', () => {
          mobileMenu.open = false;
        });
      });
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && mobileMenu.open) {
          mobileMenu.open = false;
        }
      });
    }

    /* 3. Scroll-story Product Tour (#einblick): scroll-sync + click/keyboard tabs */
    const tourChapters = Array.from(document.querySelectorAll<HTMLElement>('[data-tour-chapter]'));
    const tourTabs = Array.from(document.querySelectorAll<HTMLElement>('[data-tour-tab]'));
    const tourPanels = Array.from(document.querySelectorAll<HTMLElement>('[data-tour-panel]'));
    const tourSelects = Array.from(document.querySelectorAll<HTMLElement>('[data-tour-select]'));
    const tourCounter = document.getElementById('tour-step-counter');
    let activeStep = 0;

    function activateTourStep(stepIndex: number) {
      if (stepIndex < 0 || stepIndex >= tourPanels.length) return;
      activeStep = stepIndex;
      tourChapters.forEach((chapter, idx) => {
        chapter.classList.toggle('is-active', idx === stepIndex);
      });
      tourTabs.forEach((tab, idx) => {
        tab.setAttribute('aria-selected', String(idx === stepIndex));
      });
      tourPanels.forEach((panel, idx) => {
        panel.classList.toggle('is-active', idx === stepIndex);
      });
      if (tourCounter) {
        const total = String(tourPanels.length).padStart(2, '0');
        const current = String(stepIndex + 1).padStart(2, '0');
        tourCounter.textContent = `${current} / ${total}`;
      }
    }

    tourTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const idx = Number.parseInt(tab.dataset.tourTab ?? '0', 10);
        activateTourStep(idx);
      });
      tab.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
        event.preventDefault();
        const delta = event.key === 'ArrowRight' ? 1 : -1;
        const nextIdx = (activeStep + delta + tourTabs.length) % tourTabs.length;
        activateTourStep(nextIdx);
        tourTabs[nextIdx]?.focus();
      });
    });

    tourSelects.forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number.parseInt(btn.dataset.tourSelect ?? '0', 10);
        activateTourStep(idx);
      });
    });

    if (tourChapters.length > 0 && 'IntersectionObserver' in window) {
      const tourObserver = new IntersectionObserver(
        (entries) => {
          let bestIdx: number | null = null;
          let bestRatio = 0;
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const idx = Number.parseInt((entry.target as HTMLElement).dataset.tourChapter ?? '', 10);
            if (!Number.isNaN(idx) && entry.intersectionRatio >= bestRatio) {
              bestRatio = entry.intersectionRatio;
              bestIdx = idx;
            }
          }
          if (bestIdx !== null && bestIdx !== activeStep) {
            activateTourStep(bestIdx);
          }
        },
        { threshold: [0.35, 0.65], rootMargin: '-22% 0px -38% 0px' },
      );
      tourChapters.forEach((chapter) => tourObserver.observe(chapter));
    }

    /* 4. Below-the-fold scroll reveals */
    const revealEls = document.querySelectorAll('.scroll-reveal');
    if (revealEls.length > 0) {
      if (!prefersReduced && 'IntersectionObserver' in window) {
        const revealObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                entry.target.classList.add('in-view');
                revealObserver.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.1, rootMargin: '0px 0px -24px 0px' },
        );
        revealEls.forEach((el) => revealObserver.observe(el));
      } else {
        revealEls.forEach((el) => el.classList.add('in-view'));
      }
    }

    /* 5. Scroll-triggered subtle depth parallax on overlapping hero phone (no idle rAF loop) */
    const heroPhone = document.getElementById('hero-phone-parallax');
    if (heroPhone && !prefersReduced) {
      let parallaxPending = false;
      const updateParallax = () => {
        parallaxPending = false;
        if (window.innerWidth < 1024) {
          heroPhone.style.transform = '';
          return;
        }
        const progress = Math.min(1, Math.max(0, window.scrollY / 420));
        const shiftY = -(progress * 18);
        heroPhone.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0)`;
      };
      const scheduleParallax = () => {
        if (!parallaxPending) {
          parallaxPending = true;
          requestAnimationFrame(updateParallax);
        }
      };
      window.addEventListener('scroll', scheduleParallax, { passive: true });
      window.addEventListener('resize', scheduleParallax, { passive: true });
    }

    /* 6. Copy GitHub repo URL with toast feedback */
    const copyBtn = document.getElementById('copy-repo-btn');
    const toastEl = document.getElementById('toast');
    let toastTimer: number | null = null;

    function showToast(message: string) {
      if (!toastEl) return;
      toastEl.textContent = message;
      toastEl.classList.remove('translate-y-12', 'opacity-0');
      toastEl.classList.add('translate-y-0', 'opacity-100');
      if (toastTimer !== null) clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => {
        toastEl.classList.add('translate-y-12', 'opacity-0');
        toastEl.classList.remove('translate-y-0', 'opacity-100');
      }, 2400);
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const repoUrl = 'https://github.com/mixxermannipro/OpenNews';
        const successMsg = isEnglish ? 'GitHub link copied' : 'GitHub-Link kopiert';
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard
            .writeText(repoUrl)
            .then(() => showToast(successMsg))
            .catch(() => showToast(repoUrl));
          return;
        }
        const tmp = document.createElement('textarea');
        tmp.value = repoUrl;
        tmp.setAttribute('readonly', '');
        tmp.className = 'sr-only';
        document.body.appendChild(tmp);
        tmp.select();
        try {
          document.execCommand('copy');
          showToast(successMsg);
        } catch {
          showToast(repoUrl);
        }
        document.body.removeChild(tmp);
      });
    }

    /* 7. Mobile sticky bottom CTA visibility after scrolling past Hero */
    const mobileSticky = document.getElementById('mobile-sticky-cta');
    if (mobileSticky) {
      const updateSticky = () => {
        const show = window.scrollY > 480;
        mobileSticky.classList.toggle('translate-y-24', !show);
        mobileSticky.classList.toggle('opacity-0', !show);
        mobileSticky.classList.toggle('pointer-events-none', !show);
      };
      window.addEventListener('scroll', updateSticky, { passive: true });
      updateSticky();
    }
  } catch (err) {
    console.error('OpenNews website init error:', err);
  }
})();