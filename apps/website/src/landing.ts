/* Landing-Page-Verhalten: Vanilla-JS-Port des Referenz-Skripts.
   Abweichungen vom Original:
   - Theme läuft über das `data-theme`-Attribut und den Schlüssel `opennews-theme`
     (nicht über die `.dark`-Klasse / `opennews-landing-theme`).
   - Der Live-GitHub-Metadata-Fetch entfällt (CSP: connect-src 'none').
   - Feed-Stagger nutzt die CSP-sicheren Klassen `feed-d0`–`feed-d4`
     statt Inline-`style="animation-delay:…"`. */
import './landing.css';

(function initLanding() {
  'use strict';

  try {
    /* 1. Theme-Umschalter (data-theme-Attribut, persistiert als opennews-theme) */
    const htmlEl = document.documentElement;
    const themeToggle = document.getElementById('theme-toggle');

    if (themeToggle) {
      themeToggle.addEventListener('click', () => {
        const isDark = htmlEl.dataset.theme !== 'dark';
        htmlEl.dataset.theme = isDark ? 'dark' : 'light';
        try {
          localStorage.setItem('opennews-theme', isDark ? 'dark' : 'light');
        } catch {
          /* localStorage kann blockiert sein */
        }
      });
    }

    /* 2. Mobiles Navigations-Drawer */
    const mobileBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    if (mobileBtn && mobileMenu) {
      mobileBtn.addEventListener('click', () => {
        const open = !mobileMenu.classList.toggle('hidden');
        mobileBtn.setAttribute('aria-expanded', String(open));
      });
      document.querySelectorAll('.mobile-nav-link').forEach((link) => {
        link.addEventListener('click', () => {
          mobileMenu.classList.add('hidden');
          mobileBtn.setAttribute('aria-expanded', 'false');
        });
      });
    }

    /* 3. Dynamisches deutsches Datum in der App-Vorschau */
    const dateEl = document.getElementById('app-date-label');
    if (dateEl) {
      try {
        const now = new Date();
        const fmt = new Intl.DateTimeFormat('de-DE', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          hour: '2-digit',
          minute: '2-digit',
        }).format(now);
        dateEl.textContent = `${fmt} · Stand aktuell`;
      } catch {
        /* statischer Fallback bleibt stehen */
      }
    }

    /* 4. Smooth-Scroll-Reveal-Beobachter */
    const revealEls = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window) {
      const revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('in-view');
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: '0px 0px -36px 0px' }
      );
      revealEls.forEach((el) => revealObserver.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add('in-view'));
    }

    /* 5. Dezenter Cursor-Spotlight auf den Bento-Karten */
    document.querySelectorAll<HTMLElement>('.spotlight-card').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      });
    });

    /* 6. Interaktive App-Showcase: Segmentsteuerung + Desktop/Mobile-Morph */
    const tabButtons = document.querySelectorAll<HTMLElement>('.showcase-tab');
    const syncNavButtons = document.querySelectorAll<HTMLElement>('.app-nav-link');
    const mobileTabButtons = document.querySelectorAll<HTMLElement>('.mobile-tab-btn');
    const pill = document.getElementById('showcase-pill');
    const panels: Record<string, HTMLElement | null> = {
      heute: document.getElementById('panel-heute'),
      entdecken: document.getElementById('panel-entdecken'),
      medien: document.getElementById('panel-medien'),
    };

    interface MobileState {
      heading: string;
      tag: string;
      title: string;
      desc: string;
    }

    const mobileStates: Record<string, MobileState> = {
      heute: {
        heading: 'Startseite',
        tag: 'Wissenschaft · 6 Quellen',
        title: 'Wie Messstationen das Stadtklima sichtbar machen',
        desc: 'Kleine Messstationen zeichnen auf, wie sich die Temperatur zwischen Park, Straßenraum und Innenhof unterscheidet.',
      },
      entdecken: {
        heading: 'Entdecken',
        tag: 'Gerade viel besprochen · 8 Quellen',
        title: 'Europa debattiert über digitale Souveränität',
        desc: 'DLF, SPIEGEL, ZEIT und ZDF beleuchten Strategien für offene Infrastruktur.',
      },
      medien: {
        heading: 'Video & Audio',
        tag: 'Kurze Clips & 72+ Live-Sender',
        title: 'tagesschau in 100 Sekunden & Live-Radio',
        desc: 'Alle Video-Clips, Podcasts und kuratierten Streams kompakt in deiner Hosentasche.',
      },
    };

    function positionPill(activeBtn: HTMLElement | null) {
      if (!pill || !activeBtn) return;
      pill.style.width = `${activeBtn.offsetWidth}px`;
      pill.style.transform = `translateX(${activeBtn.offsetLeft - 4}px)`;
    }

    function activateTab(tabKey: string) {
      tabButtons.forEach((btn) => {
        const isActive = btn.dataset.tab === tabKey;
        btn.setAttribute('aria-selected', String(isActive));
        btn.classList.toggle('text-[var(--text-primary)]', isActive);
        btn.classList.toggle('text-[var(--text-secondary)]', !isActive);
        if (isActive) positionPill(btn);
      });

      syncNavButtons.forEach((btn) => {
        const isActive = btn.dataset.syncTab === tabKey;
        btn.classList.toggle('border-white', isActive);
        btn.classList.toggle('text-white', isActive);
        btn.classList.toggle('border-transparent', !isActive);
      });

      mobileTabButtons.forEach((btn) => {
        const isActive = btn.dataset.syncTab === tabKey;
        btn.classList.toggle('text-white', isActive);
        btn.classList.toggle('font-semibold', isActive);
      });

      const mState = mobileStates[tabKey];
      if (mState) {
        const mh = document.getElementById('mobile-view-heading');
        const mt = document.getElementById('mobile-card-tag');
        const mti = document.getElementById('mobile-card-title');
        const md = document.getElementById('mobile-card-desc');
        if (mh) mh.textContent = mState.heading;
        if (mt) mt.textContent = mState.tag;
        if (mti) mti.textContent = mState.title;
        if (md) md.textContent = mState.desc;
      }

      Object.entries(panels).forEach(([key, panel]) => {
        if (panel) panel.classList.toggle('active', key === tabKey);
      });
    }

    tabButtons.forEach((btn) =>
      btn.addEventListener('click', () => activateTab(btn.dataset.tab ?? ''))
    );
    syncNavButtons.forEach((btn) =>
      btn.addEventListener('click', () => activateTab(btn.dataset.syncTab ?? ''))
    );
    mobileTabButtons.forEach((btn) =>
      btn.addEventListener('click', () => activateTab(btn.dataset.syncTab ?? ''))
    );

    /* Desktop- <-> Mobile-Geräteschalter */
    const stageWindow = document.getElementById('stage-window');
    const stageMobile = document.getElementById('stage-mobile');
    const deviceButtons = document.querySelectorAll<HTMLElement>('.device-btn');
    deviceButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.device;
        deviceButtons.forEach((b) => {
          const active = b === btn;
          b.setAttribute('aria-pressed', String(active));
          b.classList.toggle('bg-white', active);
          b.classList.toggle('dark:bg-[#2B2F39]', active);
          b.classList.toggle('text-[var(--text-primary)]', active);
          b.classList.toggle('shadow-sm', active);
          b.classList.toggle('text-[var(--text-secondary)]', !active);
        });
        if (stageWindow && stageMobile) {
          const showMobile = mode === 'mobile';
          stageWindow.classList.toggle('hidden', showMobile);
          stageMobile.classList.toggle('hidden', !showMobile);
          stageMobile.classList.toggle('flex', showMobile);
        }
      });
    });

    /* Smooth 3D-Scroll-Unfold-Effekt für die Desktop-Showcase (Apple-Keynote-Gefühl) */
    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (stageWindow && !prefersReduced) {
      let currentTilt = 5.5;
      let currentScale = 0.972;
      const animateStage3D = () => {
        if (!stageWindow.classList.contains('hidden')) {
          const rect = stageWindow.getBoundingClientRect();
          const vh = window.innerHeight || 800;
          const progress = Math.min(1, Math.max(0, (vh * 0.92 - rect.top) / (vh * 0.55)));
          const targetTilt = (1 - progress) * 5.5;
          const targetScale = 0.972 + progress * 0.028;
          currentTilt += (targetTilt - currentTilt) * 0.1;
          currentScale += (targetScale - currentScale) * 0.1;
          stageWindow.style.transform = `rotateX(${currentTilt.toFixed(3)}deg) scale(${currentScale.toFixed(4)})`;
        }
        requestAnimationFrame(animateStage3D);
      };
      requestAnimationFrame(animateStage3D);
    }

    const syncPillOnResize = () => {
      const activeBtn = document.querySelector('.showcase-tab[aria-selected="true"]');
      if (activeBtn) positionPill(activeBtn as HTMLElement);
    };
    window.addEventListener('resize', syncPillOnResize);
    window.addEventListener('load', syncPillOnResize);
    setTimeout(syncPillOnResize, 120);

    /* 7. Interaktive App-Steuerung (Feed-Modi, Audio-Briefing & Quellen-Drawer) */
    interface FeedMode {
      title: string;
      excerpt: string;
    }

    const feedModes: Record<string, FeedMode> = {
      heute: {
        title: 'Wie offene Datennetze und regionale Sensoren das Stadtklima in Echtzeit abbilden',
        excerpt: 'Kommunale Messstationen erfassen präzise Temperaturunterschiede zwischen Parkanlagen, Innenhöfen und Straßenräumen – frei zugänglich für Forschung und Bürger.',
      },
      'fuer-dich': {
        title: 'Offene Software in Europa: Warum Städte verstärkt auf unabhängige Plattformen setzen',
        excerpt: 'Basierend auf deinen lokal gewählten Quellen aus Technologie und Politik zeigt OpenNews die wichtigsten Hintergründe ohne externe Profilbildung.',
      },
      neueste: {
        title: 'Live-Ticker Europa: Verkehrs- und Energieausschuss berät über gemeinsame Infrastruktur',
        excerpt: 'Chronologisch sortiert nach Erscheinungszeit – direkt aus den RSS- und News-Feeds deiner bevorzugten Redaktionen.',
      },
    };

    document.querySelectorAll<HTMLElement>('.feed-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll<HTMLElement>('.feed-mode-btn').forEach((b) => {
          b.classList.remove('bg-[#323744]', 'text-white');
          b.classList.add('text-[#8E96A4]');
        });
        btn.classList.add('bg-[#323744]', 'text-white');
        btn.classList.remove('text-[#8E96A4]');

        const data = feedModes[btn.dataset.feedMode ?? ''];
        const leadTitle = document.getElementById('lead-title');
        const leadExcerpt = document.getElementById('lead-excerpt');
        if (data && leadTitle && leadExcerpt) {
          leadTitle.textContent = data.title;
          leadExcerpt.textContent = data.excerpt;
        }
      });
    });

    const briefingBtn = document.getElementById('briefing-btn');
    const briefingLabel = document.getElementById('briefing-label');
    if (briefingBtn && briefingLabel) {
      briefingBtn.addEventListener('click', () => {
        const paused = briefingBtn.classList.toggle('eq-paused');
        briefingLabel.textContent = paused ? 'Tagesüberblick' : 'Wird abgespielt';
      });
    }

    const toggleSourcesBtn = document.getElementById('toggle-sources-btn');
    const sourcesDrawer = document.getElementById('sources-drawer');
    const sourcesChevron = document.getElementById('sources-chevron');
    if (toggleSourcesBtn && sourcesDrawer) {
      toggleSourcesBtn.addEventListener('click', () => {
        const hidden = sourcesDrawer.classList.toggle('hidden');
        if (sourcesChevron) sourcesChevron.style.transform = hidden ? '' : 'rotate(180deg)';
      });
    }

    /* 8. Interaktive Bento-Demos (Radio, Drag-to-Compare, Source-Mix & PWA-Tabs) */
    const radioNameEl = document.getElementById('radio-active-name');
    document.querySelectorAll<HTMLElement>('.station-pill').forEach((pillBtn) => {
      pillBtn.addEventListener('click', () => {
        document.querySelectorAll<HTMLElement>('.station-pill').forEach((b) => {
          b.className = 'station-pill px-3 py-1 rounded-full text-[11px] font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all';
        });
        pillBtn.className = 'station-pill px-3 py-1 rounded-full text-[11px] font-medium bg-[var(--text-primary)] text-[var(--bg-page)] transition-all';
        if (radioNameEl) radioNameEl.textContent = pillBtn.dataset.station ?? null;
      });
    });

    /* Interaktiver Vorher-/Nachher-Lesbarkeits-Slider (Maus, Touch & Tastatur) */
    const compareSlider = document.getElementById('compare-slider');
    if (compareSlider) {
      let dragging = false;
      let splitVal = 52;
      const setSplit = (pct: number) => {
        splitVal = Math.min(90, Math.max(10, pct));
        compareSlider.style.setProperty('--split', `${splitVal}%`);
        compareSlider.setAttribute('aria-valuenow', String(Math.round(splitVal)));
      };
      const updateFromClientX = (clientX: number) => {
        const rect = compareSlider.getBoundingClientRect();
        const pct = ((clientX - rect.left) / rect.width) * 100;
        setSplit(pct);
      };

      compareSlider.addEventListener('pointerdown', (e) => {
        dragging = true;
        compareSlider.setPointerCapture(e.pointerId);
        updateFromClientX(e.clientX);
      });
      compareSlider.addEventListener('pointermove', (e) => {
        if (dragging) updateFromClientX(e.clientX);
      });
      compareSlider.addEventListener('pointerup', () => {
        dragging = false;
      });
      compareSlider.addEventListener('pointercancel', () => {
        dragging = false;
      });
      compareSlider.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') setSplit(splitVal - 6);
        if (e.key === 'ArrowRight') setSplit(splitVal + 6);
      });
    }

    /* Interaktives Live-Source-Mix-Playground */
    interface MixItem {
      id: string;
      source: string;
      category: string;
      time: string;
      title: string;
      cluster: string;
    }

    const mixCatalog: MixItem[] = [
      { id: 'dlf', source: 'Deutschlandfunk', category: 'Politik', time: 'vor 11 Min.', title: 'EU-Staaten beschließen gemeinsamen Rahmen für offene Verwaltungsdaten', cluster: '+4 Quellen' },
      { id: 'zeit', source: 'ZEIT ONLINE', category: 'Gesellschaft', time: 'vor 24 Min.', title: 'Wie offene Stadtklima-Sensoren die kommunale Planung verändern', cluster: '+5 Quellen' },
      { id: 'heise', source: 'heise online', category: 'Technologie', time: 'vor 31 Min.', title: 'Lokale KI-Ausführung auf Smartphones senkt Energiebedarf deutlich', cluster: '+3 Quellen' },
      { id: 'br24', source: 'BR24', category: 'Wissenschaft', time: 'vor 38 Min.', title: 'Sternschnuppen-Maximum: Wo die Sicht heute Nacht am klarsten ist', cluster: '+2 Quellen' },
      { id: 'bbc', source: 'BBC News', category: 'World · EN', time: 'vor 19 Min.', title: 'European open-source initiatives gain momentum across public services', cluster: '+6 Quellen' },
    ];
    const activeSources = new Set(['dlf', 'zeit', 'heise']);
    const mixFeedEl = document.getElementById('source-mix-feed');
    const mixCountEl = document.getElementById('mix-count-label');

    function renderSourceMix() {
      if (!mixFeedEl) return;
      const items = mixCatalog.filter((item) => activeSources.has(item.id));
      if (mixCountEl) {
        mixCountEl.textContent = `${activeSources.size} ${activeSources.size === 1 ? 'Quelle aktiv' : 'Quellen aktiv'}`;
      }
      if (items.length === 0) {
        mixFeedEl.innerHTML = '<p class="py-8 text-center text-xs text-[var(--text-muted)]">Wähle mindestens eine Quelle aus, um deinen persönlichen Feed zu sehen.</p>';
        return;
      }
      mixFeedEl.innerHTML = items
        .map(
          (item, idx) => `
            <div class="feed-item-anim feed-d${Math.min(idx, 4)} py-3.5 flex items-start justify-between gap-4">
              <div>
                <p class="text-[11px] text-[var(--text-muted)]">${item.source} · ${item.category} · ${item.time}</p>
                <p class="text-sm font-medium mt-0.5 leading-snug">${item.title}</p>
              </div>
              <span class="shrink-0 text-[11px] text-[var(--text-secondary)] px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.05]">${item.cluster}</span>
            </div>`
        )
        .join('');
    }

    document.querySelectorAll<HTMLElement>('.mix-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        const src = btn.dataset.source;
        if (!src) return;
        if (activeSources.has(src)) {
          activeSources.delete(src);
        } else {
          activeSources.add(src);
        }
        const isOn = activeSources.has(src);
        btn.setAttribute('aria-pressed', String(isOn));
        btn.className = isOn
          ? 'mix-pill px-3.5 py-1.5 rounded-full text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-page)] transition-all'
          : 'mix-pill px-3.5 py-1.5 rounded-full text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all';
        renderSourceMix();
      });
    });
    renderSourceMix();

    /* Dezenter magnetischer Sog für Primär-Buttons (nur Feinzeiger/Desktop) */
    if (!prefersReduced && window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      document.querySelectorAll<HTMLElement>('.btn-magnetic').forEach((btn) => {
        btn.addEventListener('mousemove', (e) => {
          const rect = btn.getBoundingClientRect();
          const x = (e.clientX - rect.left - rect.width / 2) * 0.14;
          const y = (e.clientY - rect.top - rect.height / 2) * 0.18;
          btn.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        });
        btn.addEventListener('mouseleave', () => {
          btn.style.transform = '';
        });
      });
    }

    /* Smooth scrollgesteuerter Zahlen-Zähler */
    const metricEls = document.querySelectorAll<HTMLElement>('.metric-count');
    if (metricEls.length && 'IntersectionObserver' in window && !prefersReduced) {
      const counterObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const el = entry.target as HTMLElement;
            const target = parseInt(el.dataset.target || '0', 10);
            const duration = 950;
            const start = performance.now();
            const step = (nowTs: number) => {
              const p = Math.min(1, (nowTs - start) / duration);
              const eased = 1 - Math.pow(1 - p, 3);
              el.textContent = String(Math.round(target * eased));
              if (p < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
            counterObserver.unobserve(el);
          });
        },
        { threshold: 0.4 }
      );
      metricEls.forEach((el) => counterObserver.observe(el));
    }

    /* PWA-InstallationTabs */
    const pwaGuides: Record<string, string> = {
      ios: 'Öffne die Web-App in Safari, tippe auf das Teilen-Symbol und wähle „Zum Home-Bildschirm“. OpenNews startet danach im Vollbild ohne Browserleiste.',
      desktop: 'Öffne opennews-app.pages.dev/app/ in Chrome, Edge oder Brave und klicke rechts in der Adressleiste auf „OpenNews installieren“ für ein eigenes App-Fenster.',
      android: 'Öffne die Web-App in Chrome, tippe oben rechts auf das Menü (⋮) und wähle „App installieren“ – oder nutze die native Android-App aus dem Alpha-Test.',
    };
    const pwaTextEl = document.getElementById('pwa-guide-text');
    document.querySelectorAll<HTMLElement>('.pwa-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll<HTMLElement>('.pwa-tab').forEach((b) => {
          b.className = 'pwa-tab px-3 py-1 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all';
        });
        btn.className = 'pwa-tab px-3 py-1 rounded-full text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-page)] transition-all';
        const guide = pwaGuides[btn.dataset.pwa ?? ''];
        if (pwaTextEl && guide) {
          pwaTextEl.textContent = guide;
        }
      });
    });

    /* FAQ-Smooth-Accordion */
    document.querySelectorAll<HTMLElement>('.faq-trigger').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const item = trigger.closest('.faq-item');
        if (!item) return;
        const willOpen = item.getAttribute('data-open') !== 'true';
        item.setAttribute('data-open', String(willOpen));
        trigger.setAttribute('aria-expanded', String(willOpen));
      });
    });

    /* GitHub-Repo-Link kopieren mit Toast (execCommand-Fallback, kein alert()) */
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
        const tmp = document.createElement('textarea');
        tmp.value = repoUrl;
        tmp.setAttribute('readonly', '');
        tmp.style.position = 'fixed';
        tmp.style.opacity = '0';
        document.body.appendChild(tmp);
        tmp.select();
        try {
          document.execCommand('copy');
          showToast('GitHub-Link kopiert');
        } catch {
          showToast(repoUrl);
        }
        document.body.removeChild(tmp);
      });
    }

    /* Dezente mobile Sticky-Leiste nach dem Hero */
    const mobileSticky = document.getElementById('mobile-sticky-cta');
    if (mobileSticky) {
      const onScroll = () => {
        const show = window.scrollY > 520;
        mobileSticky.classList.toggle('translate-y-24', !show);
        mobileSticky.classList.toggle('opacity-0', !show);
        mobileSticky.classList.toggle('pointer-events-none', !show);
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }
  } catch (err) {
    console.error('OpenNews Landing Page Init Error:', err);
  }
})();