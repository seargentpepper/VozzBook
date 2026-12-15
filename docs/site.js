(function () {
  const LANG_KEY = 'vozzbook-site-lang';
  const THEME_KEY = 'vozzbook-site-theme';
  const root = document.documentElement;

  function formatMs(ms) {
    const safe = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = safe % 60;
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  }

  function formatCut(ms) {
    const safe = Math.max(0, Math.round(ms / 1000));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `-${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  // 1. Language Switcher (ES | EN)
  function detectInitialLang() {
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q === 'es' || q === 'en') return q;
    try {
      const saved = window.localStorage.getItem(LANG_KEY);
      if (saved === 'es' || saved === 'en') return saved;
    } catch (_) {}
    return (navigator.language || '').toLowerCase().startsWith('en') ? 'en' : 'es';
  }

  function applyLang(lang) {
    root.setAttribute('data-lang', lang);
    root.setAttribute('lang', lang);
    document.querySelectorAll('[data-set-lang]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-set-lang') === lang));
    });
    try {
      window.localStorage.setItem(LANG_KEY, lang);
    } catch (_) {}
  }

  document.querySelectorAll('[data-set-lang]').forEach((btn) => {
    btn.addEventListener('click', () => applyLang(btn.getAttribute('data-set-lang')));
  });
  applyLang(detectInitialLang());

  // 2. Theme Toggle (Light / Dark)
  function detectInitialTheme() {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch (_) {}
    return 'light';
  }

  function applyTheme(theme) {
    root.classList.toggle('dark', theme === 'dark');
    document.querySelectorAll('[data-theme-icon]').forEach((el) => {
      const mode = el.getAttribute('data-theme-icon');
      el.style.display = mode === theme ? 'none' : 'inline-block';
    });
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch (_) {}
  }

  const themeBtn = document.querySelector('[data-toggle-theme]');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      applyTheme(root.classList.contains('dark') ? 'light' : 'dark');
    });
  }
  applyTheme(detectInitialTheme());

  // 3. Mobile Drawer
  const mobileBtn = document.querySelector('[data-mobile-toggle]');
  const mobileDrawer = document.querySelector('[data-mobile-drawer]');
  if (mobileBtn && mobileDrawer) {
    mobileBtn.addEventListener('click', () => {
      mobileDrawer.classList.toggle('open');
    });
    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => mobileDrawer.classList.remove('open'));
    });
  }

  // 4. Copy Buttons
  document.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetId = btn.getAttribute('data-copy-target');
      const target = targetId ? document.getElementById(targetId) : null;
      if (!target) return;
      const originalHtml = btn.innerHTML;
      try {
        await navigator.clipboard.writeText(target.textContent || '');
      } catch (_) {}
      const lang = root.getAttribute('data-lang');
      btn.textContent = lang === 'en' ? 'Copied' : 'Copiado';
      window.setTimeout(() => {
        btn.innerHTML = originalHtml;
      }, 1500);
    });
  });

  // 5. Interactive Raw -> Baked Simulator (Landing Page)
  const simRoot = document.getElementById('raw-baked-simulator');
  if (simRoot) {
    const DURATION_MS = 1144000; // 00:19:04
    const SKIPS = [
      { id: 'self_promo', startMs: 794000, endMs: 805000 },
      { id: 'outro', startMs: 1051000, endMs: 1144000 },
    ];
    const CHAPTER_RAW_MS = {
      '01': 0,
      '02': 34000,
      '02.1': 86000,
      '05': 805000,
    };
    const PRESET_KBPS = { '48k': 48, '64k': 64, '96k': 96 };
    let currentPreset = '64k';

    function updateSimulator() {
      const enabled = SKIPS.filter((s) => {
        const cb = simRoot.querySelector(`[data-skip-toggle="${s.id}"]`);
        return cb && cb.checked;
      });
      const removedMs = enabled.reduce((sum, s) => sum + (s.endMs - s.startMs), 0);
      const bakedMs = Math.max(0, DURATION_MS - removedMs);

      function mapRawToBaked(tRaw) {
        let removedBefore = 0;
        for (const cut of enabled) {
          if (cut.startMs < tRaw) {
            removedBefore += Math.min(tRaw, cut.endMs) - cut.startMs;
          }
        }
        return tRaw - removedBefore;
      }

      const kbps = PRESET_KBPS[currentPreset] || 64;
      const estMb = (bakedMs / 1000) * (kbps / 8 / 1024) + 0.25;

      const elBaked = simRoot.querySelector('[data-sim-baked-duration]');
      const elCut = simRoot.querySelector('[data-sim-cut-duration]');
      const elSize = simRoot.querySelector('[data-sim-size]');
      if (elBaked) elBaked.textContent = formatMs(bakedMs);
      if (elCut) elCut.textContent = removedMs > 0 ? formatCut(removedMs) : '00:00';
      if (elSize) elSize.textContent = `~${estMb.toFixed(1)} MB`;

      SKIPS.forEach((s) => {
        const active = enabled.some((e) => e.id === s.id);
        const seg = simRoot.querySelector(`[data-raw-seg="${s.id}"]`);
        if (seg) seg.classList.toggle('off', !active);
      });

      Object.entries(CHAPTER_RAW_MS).forEach(([id, rawMs]) => {
        const pill = simRoot.querySelector(`[data-chapter-time="${id}"]`);
        if (pill) pill.textContent = formatMs(mapRawToBaked(rawMs));
      });
    }

    simRoot.querySelectorAll('[data-skip-toggle]').forEach((cb) => {
      cb.addEventListener('change', updateSimulator);
    });
    simRoot.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentPreset = btn.getAttribute('data-preset') || '64k';
        simRoot.querySelectorAll('[data-preset]').forEach((b) => {
          b.setAttribute('aria-pressed', String(b === btn));
        });
        updateSimulator();
      });
    });
    updateSimulator();
  }

  // 6. Interactive map_raw_to_baked Formula Tester & Fixtures Viewer (Spec Page)
  const formulaSlider = document.getElementById('formula-raw-slider');
  if (formulaSlider) {
    const CUTS = [
      { startMs: 794000, endMs: 805000 },
      { startMs: 1051000, endMs: 1144000 },
    ];
    const outRaw = document.getElementById('formula-raw-out');
    const outRemoved = document.getElementById('formula-removed-out');
    const outBaked = document.getElementById('formula-baked-out');

    function updateFormula() {
      const tRaw = Number(formulaSlider.value);
      let removed = 0;
      for (const c of CUTS) {
        if (c.startMs < tRaw) {
          removed += Math.min(tRaw, c.endMs) - c.startMs;
        }
      }
      if (outRaw) outRaw.textContent = `${formatMs(tRaw)} (${tRaw.toLocaleString()} ms)`;
      if (outRemoved) outRemoved.textContent = `-${(removed / 1000).toFixed(0)} s`;
      if (outBaked) outBaked.textContent = `${formatMs(tRaw - removed)} (${(tRaw - removed).toLocaleString()} ms)`;
    }
    formulaSlider.addEventListener('input', updateFormula);
    updateFormula();
  }

  const fixtureButtons = document.querySelectorAll('[data-fixture-id]');
  if (fixtureButtons.length > 0) {
    const fixtureTitle = document.getElementById('active-fixture-title');
    const fixtureCode = document.getElementById('active-fixture-code');
    fixtureButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-fixture-id');
        const sourceEl = id ? document.getElementById(`fixture-src-${id}`) : null;
        if (!sourceEl || !fixtureCode || !fixtureTitle) return;
        fixtureButtons.forEach((b) => b.classList.toggle('active', b === btn));
        fixtureTitle.textContent = btn.getAttribute('data-fixture-path') || '';
        fixtureCode.textContent = sourceEl.textContent || '';
      });
    });
  }
})();
