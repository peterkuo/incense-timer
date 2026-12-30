'use strict';

// --- Pure simulation helpers (also importable/testable from tools/verify.mjs) ---
const INCENSE_DURATIONS = [5, 15, 25, 30, 45];
const STORAGE_KEY = 'incense-timer.state.v1';
const LANG_KEY = 'incense-timer.language';
const SHARE_URL = 'https://peterkuo.github.io/incense-timer/';
const SCHEMA_VERSION = 1;
const BETA_LABEL = 'Beta';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function todayKey(nowMs = Date.now()) {
  const d = new Date(nowMs);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function ashThresholdForMinutes(minutes) {
  // Shorter sessions still exhibit graceful ash falls; longer sticks stay slower & organic.
  if (minutes <= 5) return 0.24;
  if (minutes <= 15) return 0.16;
  if (minutes <= 30) return 0.125;
  return 0.11;
}

function computeBurnProgress(startedAtMs, durationMs, nowMs) {
  if (!Number.isFinite(startedAtMs) || !Number.isFinite(durationMs) || durationMs <= 0) return 0;
  return clamp((nowMs - startedAtMs) / durationMs, 0, 1);
}

function computeRemainingMs(startedAtMs, durationMs, nowMs) {
  if (!Number.isFinite(startedAtMs) || !Number.isFinite(durationMs) || durationMs <= 0) return 0;
  return Math.max(0, startedAtMs + durationMs - nowMs);
}

function shouldDropAsh(ashFraction, threshold, hasFallenRecently = false) {
  if (hasFallenRecently) return false;
  return ashFraction >= threshold;
}

function computeAshBaseProgress(progress, threshold) {
  if (!Number.isFinite(progress) || !Number.isFinite(threshold) || threshold <= 0) return 0;
  const p = clamp(progress, 0, 1);
  return Math.floor(p / threshold) * threshold;
}

function defaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    phase: 'ready', // 'ready' | 'burning' | 'done'
    minutes: 15,
    startedAtMs: null,
    soundEnabled: true,
    showTime: false,
    tiltEnabled: false,
    keepAwake: true,
    todayDate: todayKey(),
    todayCount: 0,
    totalCount: 0,
    burnTipSeenCount: 0
  };
}

function sanitizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const minutes = INCENSE_DURATIONS.includes(Number(raw.minutes)) ? Number(raw.minutes) : base.minutes;
  const today = todayKey();
  const sameDay = raw.todayDate === today;
  const phase = (raw.phase === 'burning' && Number.isFinite(raw.startedAtMs) && raw.startedAtMs > 0)
    ? 'burning'
    : 'ready';
  return {
    schemaVersion: SCHEMA_VERSION,
    phase,
    minutes,
    startedAtMs: phase === 'burning' ? Number(raw.startedAtMs) : null,
    soundEnabled: typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : base.soundEnabled,
    showTime: typeof raw.showTime === 'boolean' ? raw.showTime : base.showTime,
    tiltEnabled: typeof raw.tiltEnabled === 'boolean' ? raw.tiltEnabled : base.tiltEnabled,
    keepAwake: typeof raw.keepAwake === 'boolean' ? raw.keepAwake : base.keepAwake,
    todayDate: today,
    todayCount: sameDay && Number.isInteger(raw.todayCount) && raw.todayCount >= 0 ? raw.todayCount : 0,
    totalCount: Number.isInteger(raw.totalCount) && raw.totalCount >= 0 ? raw.totalCount : 0,
    burnTipSeenCount: Number.isInteger(raw.burnTipSeenCount) && raw.burnTipSeenCount >= 0 ? raw.burnTipSeenCount : 0
  };
}

if (typeof module !== 'undefined') {
  module.exports = {
    INCENSE_DURATIONS,
    ashThresholdForMinutes,
    computeBurnProgress,
    computeRemainingMs,
    shouldDropAsh,
    computeAshBaseProgress,
    defaultState,
    sanitizeState
  };
}

// --- Browser application runtime ---
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const el = id => document.getElementById(id);

  // Safe browser storage wrappers (prevents Safari private-mode/quota white screen)
  function readStorage(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function writeStorage(key, value) {
    try { localStorage.setItem(key, value); } catch {}
  }
  function removeStorage(key) {
    try { localStorage.removeItem(key); } catch {}
  }

  function loadState() {
    const raw = readStorage(STORAGE_KEY);
    if (!raw) return defaultState();
    try {
      return sanitizeState(JSON.parse(raw));
    } catch {
      removeStorage(STORAGE_KEY);
      return defaultState();
    }
  }

  function saveState() {
    state.todayDate = todayKey();
    try {
      writeStorage(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  // Global error escape hatch
  const errorBanner = el('errorBanner');
  function showFatalNotice(err) {
    try {
      if (errorBanner) errorBanner.hidden = false;
      console.error('incense-timer runtime error:', err);
    } catch {}
  }
  window.addEventListener('error', event => {
    if (event?.error || event?.message) showFatalNotice(event.error || event.message);
  });
  window.addEventListener('unhandledrejection', event => {
    if (event?.reason) showFatalNotice(event.reason);
  });

  // Expose live state for site.js update guard
  const state = loadState();
  window.incenseState = state;

  // --- Language & R034 safe bold formatting ---
  const languageSelect = el('language');
  const helpDialog = el('helpDialog');
  const censerStage = el('censerStage');
  let langChoice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  if (!langChoice) langChoice = matchLanguage(readStorage(LANG_KEY));

  languageSelect.add(new Option('', 'auto'));
  for (const [code, dict] of Object.entries(messages)) {
    languageSelect.add(new Option(dict.name, code));
  }

  function currentLang() {
    return langChoice || detectLanguage(navigator.languages, navigator.language);
  }

  function tr(key, vars) {
    const dict = messages[currentLang()] || messages.en;
    let text = dict[key] ?? messages.en[key] ?? '—';
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        text = text.replaceAll(`{${k}}`, String(v));
      }
    }
    return text;
  }

  function setFormattedText(node, rawText) {
    node.textContent = '';
    const parts = String(rawText).split(/\*\*([^*]+)\*\*/g);
    for (let i = 0; i < parts.length; i++) {
      if (!parts[i]) continue;
      if (i % 2 === 1) {
        const strong = document.createElement('strong');
        strong.textContent = parts[i];
        node.appendChild(strong);
      } else {
        node.appendChild(document.createTextNode(parts[i]));
      }
    }
  }

  const versionText = (typeof RELEASE === 'string' ? RELEASE : 'v001') + ' · ' + BETA_LABEL;
  el('version').textContent = versionText;
  const activeVersionEl = el('activeVersion');
  if (activeVersionEl) activeVersionEl.textContent = typeof RELEASE === 'string' ? RELEASE : 'v001';

  const durationButtons = [...document.querySelectorAll('.dur-btn')];

  function refreshDynamicLabels() {
    const title = tr('appTitle');
    document.title = title;
    el('appTitle').textContent = title;
    const appleTitleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (appleTitleMeta) appleTitleMeta.setAttribute('content', title);
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) descMeta.setAttribute('content', `${title} — ${tr('pageDescription')}`);

    for (const btn of durationButtons) {
      const m = Number(btn.dataset.minutes);
      btn.textContent = tr('minUnit', { min: m });
      btn.setAttribute('aria-checked', String(m === state.minutes));
      btn.classList.toggle('active', m === state.minutes);
    }

    el('durationGroup').setAttribute('aria-label', tr('durationGroup'));
    el('igniteTrack').setAttribute('aria-label', tr('slideAria'));
    el('soundToggle').setAttribute('aria-label', tr('soundToggle'));
    el('soundToggle').setAttribute('aria-pressed', String(state.soundEnabled));
    el('soundIconOn').toggleAttribute('hidden', !state.soundEnabled);
    el('soundIconOff').toggleAttribute('hidden', state.soundEnabled);
    el('moreApps')?.setAttribute('aria-label', tr('moreAppsAria'));

    if (extinguishArmed) {
      el('extinguish').textContent = tr('extinguishConfirm');
    } else {
      el('extinguish').textContent = tr('extinguish');
    }

    if (state.phase === 'done') {
      if (state.totalCount > state.todayCount && state.todayCount > 0) {
        el('doneCount').textContent = tr('doneCountSummary', { today: state.todayCount, total: state.totalCount });
      } else {
        el('doneCount').textContent = state.todayCount > 0 ? tr('doneCountToday', { n: state.todayCount }) : '';
      }
    }

    updateEmberHint();
    updateTimePeekText();
  }

  function translate() {
    const code = currentLang();
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    languageSelect.options[0].textContent = tr('auto');
    languageSelect.value = langChoice || 'auto';
    for (const id of ['language', 'help', 'close']) {
      el(id)?.setAttribute('aria-label', tr(id));
    }
    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      const val = tr(key);
      if (val.includes('**')) setFormattedText(node, val);
      else node.textContent = val;
    }
    syncCenserStageBox();
    refreshDynamicLabels();
  }

  languageSelect.onchange = () => {
    langChoice = matchLanguage(languageSelect.value);
    if (langChoice) writeStorage(LANG_KEY, langChoice);
    else removeStorage(LANG_KEY);
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };
  window.addEventListener('languagechange', () => {
    if (!langChoice) translate();
  });

  // --- Toast feedback (R098 Top Layer via popover="manual", zero layout shift, auto-fades) ---
  const toastEl = el('statusToast');
  let toastTimer = null;
  let toastHideTimer = null;
  function showToast(text, duration = 1850) {
    if (!toastEl) return;
    toastEl.textContent = text;
    clearTimeout(toastTimer);
    clearTimeout(toastHideTimer);
    if (typeof toastEl.showPopover === 'function') {
      try {
        if (toastEl.matches(':popover-open')) toastEl.hidePopover();
        toastEl.showPopover();
      } catch {}
    }
    toastEl.classList.add('visible');
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('visible');
      if (typeof toastEl.hidePopover === 'function') {
        toastHideTimer = setTimeout(() => {
          try {
            if (!toastEl.classList.contains('visible') && toastEl.matches(':popover-open')) {
              toastEl.hidePopover();
            }
          } catch {}
        }, 240);
      }
    }, duration);
  }

  function hideToast() {
    if (!toastEl) return;
    clearTimeout(toastTimer);
    clearTimeout(toastHideTimer);
    toastEl.classList.remove('visible');
    if (typeof toastEl.hidePopover === 'function') {
      try {
        if (toastEl.matches(':popover-open')) toastEl.hidePopover();
      } catch {}
    }
  }

  // --- Real-world desk backdrop framing (R230 mode: 'dom', anchor: 'desk') ---
  const helpDlg = document.getElementById('helpDialog') || document.querySelector('dialog[aria-labelledby="guide"]');
  let backdrop = null;
  if (typeof createRealBackdrop === 'function') {
    backdrop = createRealBackdrop({
      slug: 'incense-timer',
      mode: 'dom',
      anchor: 'desk',
      domContactShadow: false,
      dialog: helpDlg,
      stageEl: censerStage,
      showToast,
      onChange: () => {
        syncCenserStageBox();
        drawScene();
      },
      onEnterFraming: () => {
        hideToast();
        document.documentElement.classList.add('is-framing');
      },
      onExitFraming: () => {
        document.documentElement.classList.remove('is-framing');
      }
    });
  }
  globalThis.webAppCanReload = () => !(backdrop && backdrop.isFraming());
  // --- Screen Wake Lock (strictly NO silent audio keep-alive) ---
  let wakeLock = null;
  async function requestWakeLock() {
    if (!state.keepAwake || state.phase !== 'burning' || document.hidden) return;
    if (!('wakeLock' in navigator) || wakeLock) return;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } catch {
      wakeLock = null;
    }
  }
  async function releaseWakeLock() {
    if (!wakeLock) return;
    const ref = wakeLock;
    wakeLock = null;
    try { await ref.release(); } catch {}
  }

  // --- Pure Web Audio synthesizer (match strike + singing bowl, zero silent loops) ---
  let audioCtx = null;
  let audioSuspendTimer = null;

  function ensureAudioCtx() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function scheduleAudioSuspend(delayMs) {
    clearTimeout(audioSuspendTimer);
    audioSuspendTimer = setTimeout(() => {
      if (audioCtx && audioCtx.state === 'running') {
        audioCtx.suspend().catch(() => {});
      }
    }, delayMs);
  }

  function closeAudioCtx() {
    clearTimeout(audioSuspendTimer);
    if (audioCtx) {
      const ctx = audioCtx;
      audioCtx = null;
      ctx.close().catch(() => {});
    }
  }

  function playIgniteSoftSound() {
    if (!state.soundEnabled) return;
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const dur = 0.28;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
      }
      const noiseNode = ctx.createBufferSource();
      noiseNode.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(620, now + dur);
      filter.Q.value = 1.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      noiseNode.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noiseNode.start(now);
      noiseNode.stop(now + dur + 0.02);
      scheduleAudioSuspend(1200);
    } catch {}
  }

  function playSingingBowl(force = false) {
    if (!force && !state.soundEnabled) return;
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.14, now + 0.14);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 9.2);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1950, now);
      lp.frequency.exponentialRampToValueAtTime(640, now + 8.5);

      master.connect(lp);
      lp.connect(ctx.destination);

      // Authentic hand-hammered bronze bowl partial ratios with slight warm beating
      const partials = [
        { freq: 174.0, amp: 0.56, decay: 9.0 },
        { freq: 174.85, amp: 0.34, decay: 8.4 },
        { freq: 471.5, amp: 0.22, decay: 6.2 },
        { freq: 472.9, amp: 0.12, decay: 5.5 },
        { freq: 901.0, amp: 0.08, decay: 3.8 }
      ];

      for (const p of partials) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.freq, now);
        const pg = ctx.createGain();
        pg.gain.setValueAtTime(0.0001, now);
        pg.gain.linearRampToValueAtTime(p.amp, now + 0.06);
        pg.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
        osc.connect(pg);
        pg.connect(master);
        osc.start(now);
        osc.stop(now + p.decay + 0.15);
      }

      scheduleAudioSuspend(9800);
    } catch {}
  }

  // --- Lightweight Canvas Smoke, Ember & Falling Ash Engine ---
  const canvas = el('incenseCanvas');
  const ctx = canvas.getContext('2d');
  const reducedMotionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reducedMotionQuery.matches;
  reducedMotionQuery.addEventListener?.('change', e => { reducedMotion = e.matches; });

  // Pre-render one soft radial smoke puff offscreen (zero per-frame gradient allocation!)
  const puffSize = 72;
  const puffCanvas = document.createElement('canvas');
  puffCanvas.width = puffSize;
  puffCanvas.height = puffSize;
  const pCtx = puffCanvas.getContext('2d');
  const pGrad = pCtx.createRadialGradient(puffSize / 2, puffSize / 2, 1, puffSize / 2, puffSize / 2, puffSize / 2);
  pGrad.addColorStop(0.0, 'rgba(232, 226, 214, 0.36)');
  pGrad.addColorStop(0.32, 'rgba(214, 208, 198, 0.20)');
  pGrad.addColorStop(0.68, 'rgba(182, 178, 170, 0.07)');
  pGrad.addColorStop(1.0, 'rgba(160, 156, 150, 0.0)');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, puffSize, puffSize);

  // Subtle paper grain tile (pre-baked once)
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = 128;
  grainCanvas.height = 128;
  const gCtx = grainCanvas.getContext('2d');
  const grainImg = gCtx.createImageData(128, 128);
  for (let i = 0; i < grainImg.data.length; i += 4) {
    const v = 225 + Math.floor(Math.random() * 26);
    grainImg.data[i] = v;
    grainImg.data[i + 1] = v - 6;
    grainImg.data[i + 2] = v - 14;
    grainImg.data[i + 3] = 5;
  }
  gCtx.putImageData(grainImg, 0, 0);
  let grainPattern = null;

  const MAX_SMOKE = 128;
  const smokeParticles = [];
  const laminarNodes = []; // Connected fine silky thread rising straight from the ember
  const fallingAsh = [];
  const sparks = [];
  const dustPuffs = [];
  const fallenAshPiles = []; // Accumulated ash chips resting on the censer mound

  let viewW = 1, viewH = 1, dpr = 1;
  let rafId = null;
  let lastFrameMs = 0;
  let simTime = 0;

  // Smoke steering: tilt + pointer gust + ember brightness boost
  let targetTiltWind = 0;
  let smoothTiltWind = 0;
  let gustVelX = 0;
  let gustVelY = 0;
  let emberFlare = 0;

  // Ash tracking relative to burn progress
  let burnProgress = 0;
  let ashBaseProgress = 0; // Progress at which the current unfallen ash column started
  let ashLeanSeed = 1;
  let lastAshDropTime = 0;
  let smokeSpawnAccum = 0;
  let laminarAccum = 0;
  let peekTimer = null;
  let peekVisible = false;
  let burnTipShowTimer = null;
  let burnTipHideTimer = null;
  let burnTipActive = false;
  let extinguishArmed = false;
  let extinguishTimer = null;
  let awakeTimer = null;

  function syncCenserStageBox() {
    if (!censerStage) return;
    const g = geometry();
    const stageW = Math.round(g.bowlW * 1.12);
    const leftPx = Math.round(g.cx - stageW * 0.5);
    const footY = Math.round(g.bowlRimY + g.bowlH + 3);
    const topY = Math.max(8, Math.round(g.moundTopY - g.maxStickH - 24));
    const stageH = Math.max(120, footY - topY);
    censerStage.style.left = leftPx + 'px';
    censerStage.style.top = topY + 'px';
    censerStage.style.width = stageW + 'px';
    censerStage.style.height = stageH + 'px';
    canvas.style.left = (-leftPx) + 'px';
    canvas.style.top = (-topY) + 'px';
    canvas.style.width = viewW + 'px';
    canvas.style.height = viewH + 'px';
  }

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = Math.max(1, window.innerWidth);
    viewH = Math.max(1, window.innerHeight);
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!grainPattern) grainPattern = ctx.createPattern(grainCanvas, 'repeat');
    syncCenserStageBox();
  }

  function geometry() {
    const isLandscapeShort = viewH <= 500 && viewW > viewH;
    const cx = viewW * 0.5;
    const bottomReserve = isLandscapeShort ? 104 : 204;
    const bowlW = clamp(Math.min(viewW * 0.34, viewH * 0.24), 96, 178);
    const bowlH = bowlW * 0.43;
    const bowlRimY = viewH - bottomReserve - bowlH;
    const moundTopY = bowlRimY - bowlH * 0.14;
    const maxStickH = clamp(bowlRimY - (isLandscapeShort ? 68 : 162), 100, Math.min(viewH * 0.44, 340));
    const stickW = clamp(bowlW * 0.036, 4.2, 6.2);
    const ashLen = state.phase === 'burning'
      ? Math.max(0, (burnProgress - ashBaseProgress) * maxStickH)
      : (state.phase === 'done' ? maxStickH * 0.04 : 0);
    const stickH = state.phase === 'ready'
      ? maxStickH
      : state.phase === 'done'
        ? 0
        : Math.max(0, maxStickH * (1 - burnProgress));
    const emberY = moundTopY - stickH;
    return { cx, bowlW, bowlH, bowlRimY, moundTopY, maxStickH, stickW, stickH, ashLen, emberY, isLandscapeShort };
  }

  function spawnIgnitionSparks(x, y) {
    const count = reducedMotion ? 6 : 18;
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.9;
      const spd = 28 + Math.random() * 82;
      sparks.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 12,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.48,
        r: 1.0 + Math.random() * 1.6
      });
    }
    emberFlare = 1.0;
  }

  function spawnSmokePuff(x, y, faint = false) {
    const limit = reducedMotion ? 28 : MAX_SMOKE;
    if (smokeParticles.length >= limit) smokeParticles.shift();
    smokeParticles.push({
      x: x + (Math.random() - 0.5) * 2.2,
      y,
      vx: (Math.random() - 0.5) * 5 + smoothTiltWind * 14,
      vy: -(24 + Math.random() * 18),
      size: 6 + Math.random() * 5,
      grow: 18 + Math.random() * 16,
      life: 0,
      maxLife: faint ? (2.6 + Math.random() * 1.8) : (5.4 + Math.random() * 3.8),
      phase: Math.random() * Math.PI * 2,
      freq: 0.7 + Math.random() * 0.85,
      alpha: faint ? (0.16 + Math.random() * 0.1) : (0.28 + Math.random() * 0.18),
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.35
    });
  }

  function spawnLaminarNode(x, y) {
    laminarNodes.push({
      x, y,
      vx: smoothTiltWind * 10,
      vy: -34,
      life: 0,
      maxLife: 2.35,
      phase: Math.random() * Math.PI * 2
    });
    if (laminarNodes.length > 34) laminarNodes.shift();
  }

  function triggerAshDrop(g) {
    const len = clamp(g.ashLen, 14, g.maxStickH * 0.24);
    const leanDir = ashLeanSeed;
    fallingAsh.push({
      x: g.cx + leanDir * len * 0.14,
      y: g.emberY - len * 0.52,
      vx: leanDir * (14 + Math.random() * 10) + smoothTiltWind * 18,
      vy: 14,
      angle: leanDir * 0.24,
      vAngle: leanDir * (1.2 + Math.random() * 1.2),
      len: len * 0.92,
      width: g.stickW * 0.92,
      landY: g.moundTopY + (Math.random() - 0.3) * 4
    });
    ashBaseProgress = Math.max(ashBaseProgress, burnProgress - 0.015);
    ashLeanSeed = (Math.random() < 0.5 ? -1 : 1) * (0.65 + Math.random() * 0.55);
    lastAshDropTime = simTime;
  }

  function spawnDustPuff(x, y, count = 6) {
    for (let i = 0; i < count; i++) {
      dustPuffs.push({
        x: x + (Math.random() - 0.5) * 8,
        y,
        vx: (Math.random() - 0.5) * 24,
        vy: -(8 + Math.random() * 14),
        life: 0,
        maxLife: 0.75 + Math.random() * 0.5,
        r: 1.5 + Math.random() * 2.5
      });
    }
  }

  function stepSimulation(dt) {
    simTime += dt;
    const durationMs = state.minutes * 60_000;
    const g = geometry();

    // Smooth steering and gust decay
    const windBlend = 1 - Math.exp(-dt * 2.8);
    smoothTiltWind += (targetTiltWind - smoothTiltWind) * windBlend;
    const gustDecay = Math.exp(-dt * 2.4);
    gustVelX *= gustDecay;
    gustVelY *= gustDecay;
    emberFlare = Math.max(0, emberFlare - dt * 0.85);

    if (state.phase === 'burning') {
      const nowMs = Date.now();
      burnProgress = computeBurnProgress(state.startedAtMs, durationMs, nowMs);

      // Update ember brightness flare from breeze
      const breeze = Math.min(1, Math.abs(gustVelX) / 140 + Math.abs(smoothTiltWind) * 0.35);
      if (breeze > 0.18) emberFlare = Math.max(emberFlare, breeze * 0.55);

      // Natural ash column growth and fall
      const threshold = ashThresholdForMinutes(state.minutes);
      const ashFraction = burnProgress - ashBaseProgress;
      if (shouldDropAsh(ashFraction, threshold, simTime - lastAshDropTime < 4.5) && burnProgress < 0.96) {
        triggerAshDrop(g);
      }

      // Emit laminar fine smoke ribbon & wispy particles
      const puffRate = reducedMotion ? 0.24 : 0.068;
      smokeSpawnAccum += dt;
      while (smokeSpawnAccum >= puffRate) {
        smokeSpawnAccum -= puffRate;
        spawnSmokePuff(g.cx, g.emberY - 3, false);
      }
      if (!reducedMotion) {
        laminarAccum += dt;
        while (laminarAccum >= 0.075) {
          laminarAccum -= 0.075;
          spawnLaminarNode(g.cx, g.emberY - 2);
        }
      }

      // Update faint remaining time text once per second while peeking/enabled
      if (state.showTime || peekVisible) {
        updateTimePeekText();
      }

      // Finish incense cleanly when duration elapses
      if (burnProgress >= 1) {
        finishIncense(false);
      }
    }

    // Update laminar ribbon nodes
    for (let i = laminarNodes.length - 1; i >= 0; i--) {
      const n = laminarNodes[i];
      n.life += dt;
      if (n.life >= n.maxLife) {
        laminarNodes.splice(i, 1);
        continue;
      }
      const p = n.life / n.maxLife;
      const sway = Math.sin(simTime * 1.45 + n.phase + p * 3.4) * (10 + p * 26);
      const wind = (smoothTiltWind * 52 + gustVelX * (0.3 + p * 0.7));
      n.vx += (sway + wind - n.vx) * Math.min(1, dt * 2.5);
      n.vy += (-36 - p * 12 + gustVelY * 0.25 - n.vy) * Math.min(1, dt * 2.0);
      n.x += n.vx * dt;
      n.y += n.vy * dt;
    }

    // Update smoke puff particles
    for (let i = smokeParticles.length - 1; i >= 0; i--) {
      const s = smokeParticles[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        smokeParticles.splice(i, 1);
        continue;
      }
      const p = s.life / s.maxLife;
      const curl = Math.sin(simTime * s.freq + s.phase + p * 4.2) * (16 + p * 34);
      const breeze = smoothTiltWind * (45 + p * 95) + gustVelX * (0.28 + p * 0.95);
      s.vx += (curl + breeze - s.vx) * Math.min(1, dt * 1.65);
      s.vy += (-(26 + p * 24) + gustVelY * 0.35 - s.vy) * Math.min(1, dt * 1.6);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.size += s.grow * dt;
      s.rot += s.vRot * dt;
    }

    // Update falling ash segments
    for (let i = fallingAsh.length - 1; i >= 0; i--) {
      const a = fallingAsh[i];
      a.vy += 98 * dt;
      a.vx += (smoothTiltWind * 22 + gustVelX * 0.2 - a.vx) * Math.min(1, dt * 2);
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.angle += a.vAngle * dt;
      if (a.y >= a.landY) {
        spawnDustPuff(a.x, a.landY, reducedMotion ? 2 : 6);
        fallenAshPiles.push({
          dx: clamp(a.x - g.cx, -g.bowlW * 0.34, g.bowlW * 0.34),
          dy: Math.random() * 5,
          len: clamp(a.len * 0.42, 6, 16),
          ang: (Math.random() - 0.5) * 0.55
        });
        if (fallenAshPiles.length > 18) fallenAshPiles.shift();
        fallingAsh.splice(i, 1);
      }
    }

    // Update sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      sp.vy += 120 * dt;
      sp.vx *= 0.97;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
    }

    // Update ash dust puffs
    for (let i = dustPuffs.length - 1; i >= 0; i--) {
      const d = dustPuffs[i];
      d.life += dt;
      if (d.life >= d.maxLife) {
        dustPuffs.splice(i, 1);
        continue;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.94;
      d.vy += 18 * dt;
    }
  }

  function drawScene() {
    const g = geometry();
    const hasRealBg = document.documentElement.classList.contains('rb-dom-active');
    const isLightBg = hasRealBg && document.documentElement.dataset.rbTone === 'light';

    // 1. Deep charcoal paper backdrop (or transparent clear when real desk backdrop is active)
    if (hasRealBg) {
      ctx.clearRect(0, 0, viewW, viewH);
    } else {
      ctx.fillStyle = '#110f0d';
      ctx.fillRect(0, 0, viewW, viewH);
      const vignette = ctx.createRadialGradient(g.cx, viewH * 0.48, 20, g.cx, viewH * 0.5, Math.max(viewW, viewH) * 0.72);
      vignette.addColorStop(0, 'rgba(32, 26, 22, 0.45)');
      vignette.addColorStop(1, 'rgba(10, 9, 8, 0.65)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    if (state.phase === 'burning') {
      const pulse = reducedMotion ? 0 : (Math.sin(simTime * 1.15) * 0.015 + Math.sin(simTime * 2.9) * 0.008);
      const glow = 0.095 + pulse + emberFlare * 0.055;
      const ambR = clamp(Math.min(viewW, viewH) * 0.52, 180, 420);
      const amb = ctx.createRadialGradient(g.cx, g.emberY, 4, g.cx, g.emberY, ambR);
      amb.addColorStop(0, `rgba(216, 102, 54, ${glow.toFixed(3)})`);
      amb.addColorStop(0.32, `rgba(170, 78, 42, ${(glow * 0.34).toFixed(3)})`);
      amb.addColorStop(0.68, `rgba(120, 56, 32, ${(glow * 0.08).toFixed(3)})`);
      amb.addColorStop(1, 'rgba(216, 102, 54, 0)');
      ctx.fillStyle = amb;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // Subtle paper grain texture (studio mode only)
    if (!hasRealBg && grainPattern) {
      ctx.fillStyle = grainPattern;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // Minimal horizon grounding shadow below censer
    const shadowGrad = ctx.createRadialGradient(
      g.cx, g.bowlRimY + g.bowlH * 0.98, 4,
      g.cx, g.bowlRimY + g.bowlH * 0.98, g.bowlW * 0.85
    );
    shadowGrad.addColorStop(0, hasRealBg ? 'rgba(0, 0, 0, 0.28)' : 'rgba(0, 0, 0, 0.55)');
    shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(g.cx, g.bowlRimY + g.bowlH * 0.98, g.bowlW * 0.85, g.bowlH * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Smoke layer (soft particle puffs + silky laminar inner ribbon)
    const smokeVisibilityBoost = isLightBg ? 1.42 : 1.0;
    for (let i = 0; i < smokeParticles.length; i++) {
      const s = smokeParticles[i];
      const p = s.life / s.maxLife;
      const fadeIn = Math.min(1, p / 0.14);
      const fadeOut = Math.pow(Math.max(0, 1 - p), 1.45);
      const alpha = Math.min(0.85, s.alpha * fadeIn * fadeOut * smokeVisibilityBoost);
      if (alpha <= 0.004) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      const half = s.size * 0.5;
      ctx.drawImage(puffCanvas, -half, -half, s.size, s.size);
      ctx.restore();
    }

    if (laminarNodes.length >= 3) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        ctx.moveTo(laminarNodes[0].x, laminarNodes[0].y);
        for (let i = 1; i < laminarNodes.length - 1; i++) {
          const mx = (laminarNodes[i].x + laminarNodes[i + 1].x) * 0.5;
          const my = (laminarNodes[i].y + laminarNodes[i + 1].y) * 0.5;
          ctx.quadraticCurveTo(laminarNodes[i].x, laminarNodes[i].y, mx, my);
        }
        if (pass === 0) {
          ctx.strokeStyle = isLightBg ? 'rgba(92, 86, 78, 0.20)' : 'rgba(222, 216, 206, 0.13)';
          ctx.lineWidth = 5.4;
        } else {
          ctx.strokeStyle = isLightBg ? 'rgba(248, 244, 236, 0.52)' : 'rgba(240, 234, 224, 0.28)';
          ctx.lineWidth = 1.75;
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Unburnt wooden incense stick
    if (g.stickH > 0.5) {
      const x = g.cx - g.stickW * 0.5;
      const stickGrad = ctx.createLinearGradient(x, 0, x + g.stickW, 0);
      stickGrad.addColorStop(0, '#6c4f37');
      stickGrad.addColorStop(0.38, '#b48d66');
      stickGrad.addColorStop(0.75, '#8c694a');
      stickGrad.addColorStop(1, '#583f2b');
      ctx.fillStyle = stickGrad;
      ctx.beginPath();
      ctx.roundRect(x, g.emberY, g.stickW, g.stickH + 6, [2, 2, 0, 0]);
      ctx.fill();
    }

    // 5. Delicate growing ash column (slightly curved)
    if (state.phase === 'burning' && g.ashLen > 2) {
      const lean = ashLeanSeed * g.ashLen * 0.24 + smoothTiltWind * g.ashLen * 0.12;
      const topX = g.cx + lean;
      const topY = g.emberY - g.ashLen;
      ctx.save();
      ctx.strokeStyle = '#aba397';
      ctx.lineWidth = g.stickW * 0.92;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(g.cx, g.emberY);
      ctx.quadraticCurveTo(g.cx + lean * 0.28, g.emberY - g.ashLen * 0.5, topX, topY);
      ctx.stroke();
      // Crisp micro highlight along left edge of ash
      ctx.strokeStyle = 'rgba(232, 226, 214, 0.26)';
      ctx.lineWidth = Math.max(1, g.stickW * 0.26);
      ctx.beginPath();
      ctx.moveTo(g.cx - g.stickW * 0.22, g.emberY - 2);
      ctx.quadraticCurveTo(g.cx + lean * 0.28 - g.stickW * 0.22, g.emberY - g.ashLen * 0.5, topX - g.stickW * 0.18, topY);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Breathing vermilion ember tip
    if (state.phase === 'burning') {
      const breath = reducedMotion
        ? 0.78
        : clamp(0.68 + Math.sin(simTime * 1.45) * 0.18 + Math.sin(simTime * 3.7) * 0.08 + emberFlare * 0.35, 0.45, 1.2);
      const rHalo = (22 + emberFlare * 10) * breath;
      const halo = ctx.createRadialGradient(g.cx, g.emberY, 0.5, g.cx, g.emberY, rHalo);
      halo.addColorStop(0, `rgba(255, 148, 84, ${(0.55 * Math.min(1, breath)).toFixed(3)})`);
      halo.addColorStop(0.4, `rgba(216, 86, 44, ${(0.22 * Math.min(1, breath)).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(216, 86, 44, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(g.cx, g.emberY, rHalo, 0, Math.PI * 2);
      ctx.fill();

      // Solid glowing ember band
      ctx.fillStyle = `rgb(${Math.round(clamp(224 + emberFlare * 30, 190, 255))}, ${Math.round(clamp(78 + breath * 36, 68, 156))}, 44)`;
      ctx.beginPath();
      ctx.ellipse(g.cx, g.emberY, g.stickW * 0.58, g.stickW * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tiny hot incandescent core
      ctx.fillStyle = `rgba(255, 224, 168, ${(0.55 + Math.min(0.42, emberFlare * 0.35)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(g.cx, g.emberY + 0.3, g.stickW * 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.phase === 'done') {
      // Faint dying stub in censer ash
      ctx.fillStyle = '#5c554d';
      ctx.beginPath();
      ctx.roundRect(g.cx - g.stickW * 0.5, g.moundTopY - 4, g.stickW, 6, 2);
      ctx.fill();
    }

    // 7. Falling ash segments & sparks & dust
    for (const a of fallingAsh) {
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.angle);
      ctx.fillStyle = '#9e978c';
      ctx.beginPath();
      ctx.roundRect(-a.width * 0.5, -a.len * 0.5, a.width, a.len, 2);
      ctx.fill();
      ctx.restore();
    }

    for (const sp of sparks) {
      const a = 1 - sp.life / sp.maxLife;
      ctx.fillStyle = `rgba(255, 184, 110, ${(a * 0.9).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r * a, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const d of dustPuffs) {
      const a = (1 - d.life / d.maxLife) * 0.28;
      ctx.fillStyle = `rgba(182, 175, 165, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r + d.life * 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 8. Soft ash mound inside the censer
    const moundHalf = g.bowlW * 0.43;
    const moundGrad = ctx.createRadialGradient(
      g.cx - moundHalf * 0.16, g.moundTopY - 2, 4,
      g.cx, g.bowlRimY + 6, moundHalf * 1.1
    );
    moundGrad.addColorStop(0, '#a39b90');
    moundGrad.addColorStop(0.6, '#766f66');
    moundGrad.addColorStop(1, '#4b4640');
    ctx.fillStyle = moundGrad;
    ctx.beginPath();
    ctx.moveTo(g.cx - moundHalf, g.bowlRimY + 2);
    ctx.quadraticCurveTo(g.cx, g.moundTopY - g.bowlH * 0.14, g.cx + moundHalf, g.bowlRimY + 2);
    ctx.closePath();
    ctx.fill();

    // Fallen ash chips resting on the mound
    ctx.fillStyle = 'rgba(176, 169, 158, 0.72)';
    for (const pile of fallenAshPiles) {
      ctx.save();
      ctx.translate(g.cx + pile.dx, g.moundTopY + 3 + pile.dy);
      ctx.rotate(pile.ang);
      ctx.beginPath();
      ctx.roundRect(-pile.len * 0.5, -1.5, pile.len, 3, 1.5);
      ctx.fill();
      ctx.restore();
    }

    // 9. Minimalist dark stoneware censer bowl
    const hw = g.bowlW * 0.5;
    const ry = g.bowlRimY;
    const bh = g.bowlH;

    const bowlGrad = ctx.createLinearGradient(g.cx - hw, ry, g.cx + hw, ry + bh * 0.4);
    bowlGrad.addColorStop(0, '#3a3530');
    bowlGrad.addColorStop(0.32, '#5a534b');
    bowlGrad.addColorStop(0.68, '#3b3530');
    bowlGrad.addColorStop(1, '#231f1b');

    ctx.fillStyle = bowlGrad;
    ctx.beginPath();
    ctx.moveTo(g.cx - hw, ry);
    ctx.bezierCurveTo(g.cx - hw * 1.03, ry + bh * 0.68, g.cx - hw * 0.68, ry + bh, g.cx - hw * 0.46, ry + bh);
    ctx.lineTo(g.cx + hw * 0.46, ry + bh);
    ctx.bezierCurveTo(g.cx + hw * 0.68, ry + bh, g.cx + hw * 1.03, ry + bh * 0.68, g.cx + hw, ry);
    ctx.closePath();
    ctx.fill();

    // Subtle matte glaze rim highlight
    ctx.strokeStyle = 'rgba(218, 208, 192, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(g.cx, ry + 1, hw, bh * 0.085, 0, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Subtle recessed rim front edge
    ctx.strokeStyle = 'rgba(196, 186, 172, 0.16)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(g.cx, ry + 1.5, hw, bh * 0.085, 0, 0, Math.PI);
    ctx.stroke();

    // Foot ring
    ctx.fillStyle = '#1b1815';
    ctx.beginPath();
    ctx.roundRect(g.cx - hw * 0.46, ry + bh - 2, hw * 0.92, 5, [0, 0, 3, 3]);
    ctx.fill();
  }

  function frame(ts) {
    if (document.hidden) {
      rafId = null;
      return;
    }
    const dt = lastFrameMs ? clamp((ts - lastFrameMs) / 1000, 0.001, 0.08) : 0.016;
    lastFrameMs = ts;
    stepSimulation(dt);
    drawScene();
    rafId = requestAnimationFrame(frame);
  }

  function startLoop() {
    if (rafId !== null || document.hidden) return;
    lastFrameMs = 0;
    rafId = requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  // --- UI Phase Transitions ---
  function clearBurnTip() {
    clearTimeout(burnTipShowTimer);
    clearTimeout(burnTipHideTimer);
    burnTipActive = false;
    const hint = el('emberHint');
    if (hint) {
      hint.classList.remove('visible');
      hint.textContent = '';
    }
  }

  function scheduleOnceBurnTip() {
    clearBurnTip();
    if (state.burnTipSeenCount >= 2) return;
    state.burnTipSeenCount += 1;
    saveState();
    burnTipShowTimer = setTimeout(() => {
      if (state.phase !== 'burning') return;
      burnTipActive = true;
      updateEmberHint();
      burnTipHideTimer = setTimeout(() => {
        burnTipActive = false;
        updateEmberHint();
      }, 3200);
    }, 900);
  }

  function updateEmberHint() {
    const hint = el('emberHint');
    if (!hint) return;
    if (state.phase === 'burning' && burnTipActive) {
      hint.textContent = tr('hintBurningOnce');
      hint.classList.add('visible');
    } else {
      hint.textContent = '';
      hint.classList.remove('visible');
    }
  }

  function updateTimePeekText() {
    const peek = el('timePeek');
    if (state.phase !== 'burning') {
      peek.textContent = '';
      peek.classList.remove('visible');
      return;
    }
    if (!state.showTime && !peekVisible) {
      peek.classList.remove('visible');
      return;
    }
    const remMs = computeRemainingMs(state.startedAtMs, state.minutes * 60_000, Date.now());
    const remMin = Math.ceil(remMs / 60_000);
    peek.textContent = remMs <= 45_000 ? tr('remainingMoment') : tr('remainingApprox', { min: remMin });
    peek.classList.add('visible');
  }

  function revealTimePeek() {
    if (state.phase !== 'burning') return;
    peekVisible = true;
    updateTimePeekText();
    clearTimeout(peekTimer);
    peekTimer = setTimeout(() => {
      peekVisible = false;
      updateTimePeekText();
    }, 3400);
    // Briefly awaken dim controls for easy reach
    const bp = el('burningPanel');
    bp.classList.add('awake');
    clearTimeout(awakeTimer);
    awakeTimer = setTimeout(() => bp.classList.remove('awake'), 3400);
  }

  function syncPanels() {
    el('stage').dataset.state = state.phase;
    el('readyPanel').hidden = state.phase !== 'ready';
    el('burningPanel').hidden = state.phase !== 'burning';
    el('donePanel').hidden = state.phase !== 'done';
    el('prefSound').checked = state.soundEnabled;
    el('prefShowTime').checked = state.showTime;
    el('prefTilt').checked = state.tiltEnabled;
    el('prefWake').checked = state.keepAwake;
    syncCenserStageBox();
    refreshDynamicLabels();
  }

  function lightIncense() {
    if (state.phase === 'burning') return;
    state.phase = 'burning';
    state.startedAtMs = Date.now();
    burnProgress = 0;
    ashBaseProgress = 0;
    fallenAshPiles.length = 0;
    fallingAsh.length = 0;
    smokeParticles.length = 0;
    laminarNodes.length = 0;
    extinguishArmed = false;
    clearTimeout(extinguishTimer);
    saveState();
    syncPanels();
    resetSlideTrack();

    const g = geometry();
    // Pre-seed soft upper wisp on ignition so calm smoke immediately rises gracefully
    spawnIgnitionSparks(g.cx, g.moundTopY - g.maxStickH);
    for (let i = 0; i < 6; i++) {
      spawnSmokePuff(g.cx + (Math.random() - 0.5) * 4, g.moundTopY - g.maxStickH - 4 - i * 8, i > 3);
    }
    if (!reducedMotion) {
      for (let i = 0; i < 8; i++) {
        spawnLaminarNode(g.cx + Math.sin(i * 0.5) * 3, g.moundTopY - g.maxStickH - 2 - i * 9);
      }
    }
    playIgniteSoftSound();
    requestWakeLock();
    scheduleOnceBurnTip();
    if (state.tiltEnabled && !tiltAttached) {
      attachTiltListener(false);
    }
    startLoop();
  }

  function finishIncense(silent = false) {
    if (state.phase === 'done') return;
    clearBurnTip();
    state.phase = 'done';
    state.startedAtMs = null;
    burnProgress = 1;
    const today = todayKey();
    if (state.todayDate !== today) {
      state.todayDate = today;
      state.todayCount = 0;
    }
    state.todayCount += 1;
    state.totalCount += 1;
    saveState();
    releaseWakeLock();
    syncPanels();
    if (!silent) playSingingBowl(false);
  }

  function extinguishIncense() {
    clearBurnTip();
    state.phase = 'ready';
    state.startedAtMs = null;
    burnProgress = 0;
    ashBaseProgress = 0;
    fallingAsh.length = 0;
    fallenAshPiles.length = 0;
    smokeParticles.length = 0;
    laminarNodes.length = 0;
    extinguishArmed = false;
    clearTimeout(extinguishTimer);
    saveState();
    releaseWakeLock();
    syncPanels();
    showToast(tr('extinguished'));
  }

  function resetToReady() {
    state.phase = 'ready';
    state.startedAtMs = null;
    burnProgress = 0;
    ashBaseProgress = 0;
    fallingAsh.length = 0;
    fallenAshPiles.length = 0;
    smokeParticles.length = 0;
    laminarNodes.length = 0;
    saveState();
    releaseWakeLock();
    syncPanels();
  }

  // --- Controls Wiring ---
  for (const btn of durationButtons) {
    btn.addEventListener('click', () => {
      const m = Number(btn.dataset.minutes);
      if (!INCENSE_DURATIONS.includes(m)) return;
      state.minutes = m;
      saveState();
      refreshDynamicLabels();
    });
  }

  // Slide-to-light track (pointer drag + keyboard accessible + single-tap fallback nudge)
  const igniteTrack = el('igniteTrack');
  const igniteThumb = el('igniteThumb');
  const igniteFill = el('igniteFill');
  const igniteLabel = el('igniteLabel');
  let slideDragging = false;
  let slideStartX = 0;
  let slideRatio = 0;
  let slideMoved = false;

  function maxSlidePx() {
    const thumbW = igniteThumb.offsetWidth || 44;
    return Math.max(40, igniteTrack.clientWidth - thumbW - 10);
  }

  function applySlideRatio(r) {
    slideRatio = clamp(r, 0, 1);
    const px = slideRatio * maxSlidePx();
    igniteThumb.style.transform = `translate3d(${px}px, 0, 0)`;
    igniteFill.style.width = `${Math.round(slideRatio * 100)}%`;
    igniteLabel.style.opacity = String(Math.max(0.15, 1 - slideRatio * 1.15));
    igniteTrack.setAttribute('aria-valuenow', String(Math.round(slideRatio * 100)));
  }

  function resetSlideTrack() {
    slideDragging = false;
    slideMoved = false;
    applySlideRatio(0);
  }

  igniteTrack.addEventListener('pointerdown', e => {
    if (state.phase !== 'ready') return;
    slideDragging = true;
    slideMoved = false;
    slideStartX = e.clientX - slideRatio * maxSlidePx();
    try { igniteTrack.setPointerCapture(e.pointerId); } catch {}
  });
  igniteTrack.addEventListener('pointermove', e => {
    if (!slideDragging || state.phase !== 'ready') return;
    const dx = e.clientX - slideStartX;
    if (Math.abs(dx) > 4) slideMoved = true;
    applySlideRatio(dx / maxSlidePx());
    if (slideRatio >= 0.72) {
      slideDragging = false;
      try { igniteTrack.releasePointerCapture(e.pointerId); } catch {}
      lightIncense();
    }
  });
  function endSlide(e) {
    if (!slideDragging) return;
    slideDragging = false;
    try { igniteTrack.releasePointerCapture(e.pointerId); } catch {}
    if (slideRatio >= 0.65) {
      lightIncense();
    } else {
      resetSlideTrack();
      if (!slideMoved) {
        showToast(tr('slideAria'), 1600);
      }
    }
  }
  igniteTrack.addEventListener('pointerup', endSlide);
  igniteTrack.addEventListener('pointercancel', resetSlideTrack);
  igniteTrack.addEventListener('keydown', e => {
    if (backdrop && backdrop.isFraming()) return;
    if (state.phase !== 'ready') return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
      e.preventDefault();
      lightIncense();
    }
  });

  // Canvas/Touch area: swipe across tip to ignite, drag horizontally to sway smoke, tap to peek time
  const touchArea = el('touchArea');
  let touchActive = false;
  let lastTouchX = 0;
  let lastTouchY = 0;
  let touchStartX = 0;
  let touchStartY = 0;
  let touchMovedDist = 0;

  touchArea.addEventListener('pointerdown', e => {
    if (backdrop && backdrop.isFraming()) return;
    touchActive = true;
    touchStartX = e.clientX;
    touchStartY = e.clientY;
    lastTouchX = e.clientX;
    lastTouchY = e.clientY;
    touchMovedDist = 0;
    try { touchArea.setPointerCapture(e.pointerId); } catch {}
  });
  touchArea.addEventListener('pointermove', e => {
    if (!touchActive) return;
    const dx = e.clientX - lastTouchX;
    const dy = e.clientY - lastTouchY;
    touchMovedDist += Math.hypot(dx, dy);
    lastTouchX = e.clientX;
    lastTouchY = e.clientY;
    if (state.phase === 'burning') {
      gustVelX = clamp(gustVelX + dx * 2.1, -220, 220);
      gustVelY = clamp(gustVelY + dy * 0.7, -90, 90);
    }
  });
  function endTouch(e) {
    if (!touchActive) return;
    touchActive = false;
    try { touchArea.releasePointerCapture(e.pointerId); } catch {}
    if (state.phase === 'ready' && Math.abs(e.clientX - touchStartX) >= 56) {
      const g = geometry();
      let tipX = g.cx;
      let tipY = g.moundTopY - g.maxStickH;
      let hitScale = 1;
      if (censerStage && censerStage.offsetWidth > 0) {
        const r = censerStage.getBoundingClientRect();
        hitScale = r.width / censerStage.offsetWidth;
        tipX = r.left + r.width * 0.5;
        tipY = r.top + 24 * hitScale;
      }
      if (Math.abs(touchStartY - tipY) <= 130 * hitScale && Math.abs(touchStartX - tipX) <= 160 * hitScale) {
        lightIncense();
      }
    } else if (state.phase === 'burning' && touchMovedDist < 12) {
      revealTimePeek();
    }
  }
  touchArea.addEventListener('pointerup', endTouch);
  touchArea.addEventListener('pointercancel', () => { touchActive = false; });

  // Burning controls
  el('soundToggle').addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    if (state.soundEnabled) {
      // Unlock AudioContext inside user gesture so mid-burn unmute still rings singing bowl
      if (ensureAudioCtx()) scheduleAudioSuspend(1500);
    }
    saveState();
    syncPanels();
    showToast(state.soundEnabled ? tr('soundOn') : tr('soundOff'));
  });

  el('extinguish').addEventListener('click', () => {
    if (state.phase !== 'burning') return;
    if (!extinguishArmed) {
      extinguishArmed = true;
      el('extinguish').classList.add('armed');
      el('extinguish').textContent = tr('extinguishConfirm');
      clearTimeout(extinguishTimer);
      extinguishTimer = setTimeout(() => {
        extinguishArmed = false;
        el('extinguish').classList.remove('armed');
        el('extinguish').textContent = tr('extinguish');
      }, 3000);
    } else {
      el('extinguish').classList.remove('armed');
      extinguishIncense();
    }
  });

  el('relight').addEventListener('click', resetToReady);

  // Help dialog & preferences
  el('help').addEventListener('click', () => helpDialog.showModal());
  el('close').addEventListener('click', () => helpDialog.close());
  helpDialog.addEventListener('click', e => {
    if (e.target === helpDialog) helpDialog.close();
  });

  el('prefSound').addEventListener('change', e => {
    state.soundEnabled = e.target.checked;
    if (state.soundEnabled) {
      if (ensureAudioCtx()) scheduleAudioSuspend(1500);
    }
    saveState();
    syncCenserStageBox();
    refreshDynamicLabels();
  });

  el('testBell').addEventListener('click', () => {
    playSingingBowl(true);
  });

  el('prefShowTime').addEventListener('change', e => {
    state.showTime = e.target.checked;
    saveState();
    updateTimePeekText();
  });

  el('prefWake').addEventListener('change', e => {
    state.keepAwake = e.target.checked;
    saveState();
    if (state.keepAwake) requestWakeLock();
    else releaseWakeLock();
  });

  // DeviceOrientation gentle tilt steering (iOS 13+ permission handled inside user gesture)
  let tiltAttached = false;
  function handleOrientation(e) {
    if (!state.tiltEnabled || typeof e.gamma !== 'number') return;
    const angle = (screen.orientation?.angle ?? window.orientation ?? 0);
    let raw = e.gamma;
    if (angle === 90 && typeof e.beta === 'number') raw = e.beta;
    else if ((angle === 270 || angle === -90) && typeof e.beta === 'number') raw = -e.beta;
    targetTiltWind = clamp(raw / 30, -1.25, 1.25);
  }

  async function attachTiltListener(showFeedback) {
    if (!window.isSecureContext || typeof window.DeviceOrientationEvent === 'undefined') {
      state.tiltEnabled = false;
      el('prefTilt').checked = false;
      saveState();
      if (showFeedback) showToast(tr('tiltUnsupported'));
      return;
    }
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') {
          state.tiltEnabled = false;
          el('prefTilt').checked = false;
          saveState();
          if (showFeedback) showToast(tr('tiltDenied'));
          return;
        }
      } catch {
        state.tiltEnabled = false;
        el('prefTilt').checked = false;
        saveState();
        if (showFeedback) showToast(tr('tiltDenied'));
        return;
      }
    }
    if (!tiltAttached) {
      window.addEventListener('deviceorientation', handleOrientation);
      tiltAttached = true;
    }
    if (showFeedback) showToast(tr('tiltEnabled'));
  }

  function detachTiltListener() {
    if (tiltAttached) {
      window.removeEventListener('deviceorientation', handleOrientation);
      tiltAttached = false;
    }
    targetTiltWind = 0;
  }

  el('prefTilt').addEventListener('change', async e => {
    state.tiltEnabled = e.target.checked;
    saveState();
    if (state.tiltEnabled) await attachTiltListener(true);
    else detachTiltListener();
  });

  // R053 Share button (inside Help top for personal mindfulness tool)
  async function copyShareUrlFallback(url) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        showToast(tr('shareCopied'));
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      showToast(ok ? tr('shareCopied') : tr('shareFailed'));
      return ok;
    } catch {
      showToast(tr('shareFailed'));
      return false;
    }
  }

  async function triggerShare() {
    const shareUrl = SHARE_URL;
    if (navigator.share) {
      try {
        await navigator.share({
          title: tr('appTitle'),
          text: tr('shareText'),
          url: shareUrl
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    await copyShareUrlFallback(shareUrl);
  }

  el('shareBtn').addEventListener('click', triggerShare);
  el('doneShareBtn').addEventListener('click', triggerShare);

  // Escape Hatch in-place self-recovery (stays purely static in offline copies)
  el('reloadBtn').addEventListener('click', () => {
    removeStorage(STORAGE_KEY);
    removeStorage('incense-timer.backdropCfg');
    Object.assign(state, defaultState());
    burnProgress = 0;
    ashBaseProgress = 0;
    fallingAsh.length = 0;
    fallenAshPiles.length = 0;
    smokeParticles.length = 0;
    laminarNodes.length = 0;
    if (errorBanner) errorBanner.hidden = true;
    syncPanels();
    drawScene();
    startLoop();
  });

  // Lifecycle management: pause RAF & release wake lock when hidden, sync burn progress on return
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
      releaseWakeLock();
    } else {
      if (state.phase === 'burning') {
        burnProgress = computeBurnProgress(state.startedAtMs, state.minutes * 60_000, Date.now());
        if (burnProgress >= 1) finishIncense(false);
        else {
          const threshold = ashThresholdForMinutes(state.minutes);
          if (burnProgress - ashBaseProgress >= threshold) {
            ashBaseProgress = computeAshBaseProgress(burnProgress, threshold);
          }
          requestWakeLock();
        }
      }
      drawScene();
      startLoop();
    }
  });

  window.addEventListener('pagehide', () => {
    stopLoop();
    releaseWakeLock();
    detachTiltListener();
    closeAudioCtx();
  });

  window.addEventListener('resize', () => {
    resizeCanvas();
    drawScene();
  });

  // --- Boot ---
  resizeCanvas();
  translate();

  // Honest iOS tilt state on relaunch: iOS requires a fresh user gesture for DeviceOrientation permission
  if (state.tiltEnabled && typeof DeviceOrientationEvent?.requestPermission === 'function') {
    state.tiltEnabled = false;
    saveState();
  }

  // Resume burning session accurately if reloaded mid-stick
  if (state.phase === 'burning') {
    burnProgress = computeBurnProgress(state.startedAtMs, state.minutes * 60_000, Date.now());
    if (burnProgress >= 1) {
      finishIncense(true);
    } else {
      ashBaseProgress = computeAshBaseProgress(burnProgress, ashThresholdForMinutes(state.minutes));
      requestWakeLock();
      showToast(tr('recoveredNote'), 2200);
      if (state.tiltEnabled) {
        attachTiltListener(false);
      }
    }
  }
  syncPanels();
  drawScene();
  startLoop();
}
