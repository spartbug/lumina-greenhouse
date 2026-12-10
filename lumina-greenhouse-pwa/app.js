(() => {
  // ================================================================
  // 0. PWA SERVICE WORKER & INSTALL PROMPT HANDLING
  // ================================================================
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  let deferredInstallPrompt = null;
  const installBtn = document.getElementById('btn-install-pwa');
  const installModal = document.getElementById('install-modal');
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;

  if (!isStandalone) {
    // On iOS Safari, surface the gentle install guide button directly
    if (isIOS) installBtn.classList.remove('hidden');

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      installBtn.classList.remove('hidden');
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      installBtn.classList.add('hidden');
      showToast('微光溫室已成功加到主畫面了！');
    });
  }

  installBtn.addEventListener('click', async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      try {
        const choice = await deferredInstallPrompt.userChoice;
        if (choice.outcome === 'accepted') installBtn.classList.add('hidden');
      } catch {}
      deferredInstallPrompt = null;
    } else {
      installModal.classList.remove('hidden');
    }
  });

  document.getElementById('btn-close-install-modal').addEventListener('click', () => {
    installModal.classList.add('hidden');
  });
  installModal.addEventListener('click', (e) => {
    if (e.target === installModal) installModal.classList.add('hidden');
  });

  // ================================================================
  // 1. ASSETS & PERSISTENT STATE
  // ================================================================
  const ASSET_PATH = (key) => `./assets/${key}.webp`;
  const STORAGE_KEY = 'lumina_greenhouse_v1';

  const MOODS = [
    { id: 'pink',   orbKey: 'orb_0', name: '櫻粉微甜', color: '#F3A7B8', glow: 'rgba(243,167,184,0.52)', whisper: '把這份淡淡的甜收進玻璃罩裡吧。' },
    { id: 'peach',  orbKey: 'orb_1', name: '暖杏晚霞', color: '#F0B290', glow: 'rgba(240,178,144,0.52)', whisper: '忙碌的一天漸漸落幕，你今天很棒了。' },
    { id: 'gold',   orbKey: 'orb_2', name: '晴朗暖陽', color: '#F0CC76', glow: 'rgba(240,204,118,0.55)', whisper: '像午後窗邊的陽光一樣，暖暖的。' },
    { id: 'leaf',   orbKey: 'orb_3', name: '嫩葉新生', color: '#B3DA8B', glow: 'rgba(179,218,139,0.52)', whisper: '心裡冒出了一點點清新與希望。' },
    { id: 'mint',   orbKey: 'orb_4', name: '薄荷微風', color: '#8ED5CD', glow: 'rgba(142,213,205,0.52)', whisper: '像微風吹過玻璃溫室，輕輕爽爽的。' },
    { id: 'rain',   orbKey: 'orb_5', name: '靜謐細雨', color: '#8EBBE8', glow: 'rgba(142,187,232,0.55)', whisper: '下雨天本來就適合慢下來安靜一下。' },
    { id: 'lilac',  orbKey: 'orb_6', name: '暮色輕霧', color: '#C6A6E4', glow: 'rgba(198,166,228,0.52)', whisper: '有些迷惘也沒關係，慢慢走就好。' },
    { id: 'pearl',  orbKey: 'orb_7', name: '月光星夜', color: '#E8DFD6', glow: 'rgba(232,223,214,0.55)', whisper: '夜色安穩地接住了所有疲憊，晚安。' }
  ];

  const LEGACY_MOOD_MAP = {
    sunny: 'gold', partly: 'peach', rain: 'rain', mist: 'mint', sunset: 'pink', starry: 'pearl'
  };
  function getMoodById(id) {
    return MOODS.find((m) => m.id === (LEGACY_MOOD_MAP[id] || id)) || MOODS[2];
  }

  const PLANT_STAGES = [
    { name: '小小萌芽', key: 'plant_0', minXp: 0,  nextXp: 3,   w: 112, whisper: '鬆軟的土壤裡冒出了第一抹嫩綠小芽。' },
    { name: '雙葉幼苗', key: 'plant_1', minXp: 3,  nextXp: 7,   w: 122, whisper: '兩片圓潤的小葉片正輕輕迎著溫室的陽光。' },
    { name: '挺拔嫩莖', key: 'plant_2', minXp: 7,  nextXp: 12,  w: 132, whisper: '小苗長高了一點，每天都在你看不見的地方努力。' },
    { name: '舒展綠葉', key: 'plant_3', minXp: 12, nextXp: 18,  w: 138, whisper: '葉片越來越舒展，玻璃罩裡充滿清新的青草氣息。' },
    { name: '豐盈葉冠', key: 'plant_4', minXp: 18, nextXp: 25,  w: 146, whisper: '葉色厚實飽滿，枝頭已經悄悄含苞待放了。' },
    { name: '溫室綻放', key: 'plant_5', minXp: 25, nextXp: 999, w: 156, whisper: '潔白溫暖的小花在玻璃罩裡綻放了，謝謝你好好照顧自己。' }
  ];

  const DECOS = [
    { id: 'deco_mushroom',     name: '紅點蘑菇', w: 58 },
    { id: 'deco_crystal_pink', name: '粉嫩水晶', w: 46 },
    { id: 'deco_crystal_blue', name: '冰藍水晶', w: 46 },
    { id: 'deco_stump',        name: '小木樁',   w: 52 },
    { id: 'deco_moss',         name: '絨絨苔蘚', w: 54 },
    { id: 'deco_pebbles',      name: '小鵝卵石', w: 44 },
    { id: 'deco_fern',         name: '林間蕨類', w: 48 },
    { id: 'deco_lily',         name: '白色鈴蘭', w: 44 },
    { id: 'deco_clover',       name: '幸運四葉草', w: 44 },
    { id: 'deco_lavender',     name: '薰衣草',   w: 44 },
    { id: 'deco_daisy',        name: '小雛菊',   w: 46 },
    { id: 'deco_cosmos',       name: '粉波斯菊', w: 46 }
  ];

  const DECO_POSITIONS = [
    { left: '62px',  bottom: '78px', z: 12 },
    { left: '224px', bottom: '78px', z: 12 },
    { left: '94px',  bottom: '68px', z: 16 },
    { left: '194px', bottom: '68px', z: 16 }
  ];

  const COMFORT_QUOTES = [
    '你已經很努力了，把重量留給湖面與微風吧。',
    '沒關係的，這一刻你不需要急著找到答案。',
    '心事已化作微光，現在輪到你的心輕盈一點。',
    '放慢腳步不是退步，是在替自己溫柔蓄力。',
    '今晚的星光與小貓，都會安靜地陪著你。'
  ];

  const CAT_WHISPERS = {
    pet: '小貓開心地瞇起眼睛，任你輕輕摸著小腦袋，冒出了粉紅小愛心～',
    stretch: '橘白小貓在窗台上伸了個好大好舒服的懶腰！',
    sit: '小貓乖乖坐好，閉著眼睛微笑陪著你。',
    back: '小貓回頭看了你一眼，送出一顆暖暖的小愛心！',
    sleep: '小貓蜷成毛茸茸的一團，安穩地呼呼大睡中…'
  };

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function defaultState() {
    const now = Date.now();
    return {
      atmospherePref: 'auto',
      fairyPref: 'auto',
      dew: 3,
      glimmer: 2,
      releasedCount: 2,
      breathCycles: 0,
      plantXp: 4,
      careCount: 3,
      activeDecos: ['deco_mushroom', 'deco_crystal_pink'],
      orbs: [
        { id: 'seed-1', moodId: 'gold', note: '拉開窗簾時，溫柔的晨光剛好灑在書桌上。', date: '前天 09:20', ts: now - 172800000 },
        { id: 'seed-2', moodId: 'rain', note: '聽著窗外細雨泡了一杯熱茶，心安靜下來。', date: '昨天 16:45', ts: now - 86400000 },
        { id: 'seed-3', moodId: 'pink', note: '傍晚散步看見很溫柔的橘粉色晚霞。',       date: '昨天 18:10', ts: now - 78000000 },
        { id: 'seed-4', moodId: 'mint', note: '深呼吸了一口氣，覺得肩膀鬆開好多。',       date: '今天 08:30', ts: now - 3600000 }
      ],
      habitsDate: todayStr(),
      habits: [
        { id: 'h1', text: '慢慢喝一杯溫開水', done: false },
        { id: 'h2', text: '離開螢幕望向窗外 1 分鐘', done: false },
        { id: 'h3', text: '放鬆肩膀、深呼吸三次', done: false },
        { id: 'h4', text: '在心裡對自己說「今天辛苦了」', done: false }
      ]
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const def = defaultState();
      const merged = { ...def, ...parsed };
      if (!Array.isArray(merged.activeDecos)) merged.activeDecos = def.activeDecos;
      if (merged.habitsDate !== todayStr()) {
        merged.habitsDate = todayStr();
        merged.habits = (merged.habits || def.habits).map((h) => ({ ...h, done: false }));
      }
      return merged;
    } catch {
      return defaultState();
    }
  }

  let state = loadState();
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  }

  // Preload Canvas Images
  const IMG_CACHE = {};
  function getCachedImg(key) {
    if (!IMG_CACHE[key]) {
      const img = new Image();
      img.src = ASSET_PATH(key);
      IMG_CACHE[key] = img;
    }
    return IMG_CACHE[key];
  }
  ['cloche_day', 'cloche_night', 'orb_0', 'orb_1', 'orb_2', 'orb_3', 'orb_4', 'orb_5', 'orb_6', 'orb_7'].forEach(getCachedImg);

  // ================================================================
  // 2. WEB AUDIO ENGINE (Soft Chimes + Filtered Rain)
  // ================================================================
  const AudioEngine = (() => {
    let ctx = null, rainNode = null, rainGain = null, mode = 0;

    function ensureCtx() {
      if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        ctx = new C();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }

    function startRain() {
      const c = ensureCtx();
      if (!c || rainNode) return;
      const len = c.sampleRate * 3;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const ch = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.028;
        b1 = 0.985 * b1 + w * 0.030;
        b2 = 0.950 * b2 + w * 0.045;
        ch[i] = (b0 + b1 + b2 + w * 0.015) * 0.40;
      }
      const src = c.createBufferSource();
      src.buffer = buf; src.loop = true;
      const lpf = c.createBiquadFilter();
      lpf.type = 'lowpass'; lpf.frequency.value = 760;
      const gain = c.createGain();
      gain.gain.setValueAtTime(0.001, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.05, c.currentTime + 1.3);
      src.connect(lpf); lpf.connect(gain); gain.connect(c.destination);
      src.start();
      rainNode = src; rainGain = gain;
    }

    function stopRain() {
      if (rainNode && rainGain && ctx) {
        const now = ctx.currentTime;
        rainGain.gain.cancelScheduledValues(now);
        rainGain.gain.setValueAtTime(Math.max(rainGain.gain.value, 0.001), now);
        rainGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
        const old = rainNode;
        setTimeout(() => { try { old.stop(); } catch {} }, 560);
      }
      rainNode = null; rainGain = null;
    }

    function playNote(freq, dur = 0.85, vol = 0.068, delay = 0) {
      if (mode === 0) return;
      const c = ensureCtx();
      if (!c) return;
      const t = c.currentTime + delay;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g); g.connect(c.destination);
      osc.start(t); osc.stop(t + dur + 0.05);
    }

    return {
      cycleMode() {
        mode = (mode + 1) % 3;
        if (mode === 2) startRain(); else stopRain();
        if (mode >= 1) playNote(523.25, 0.65, 0.055);
        return mode;
      },
      getMode() { return mode; },
      chimeDrop() {
        const pent = [523.25, 587.33, 659.25, 783.99, 880.0];
        const f = pent[Math.floor(Math.random() * pent.length)];
        playNote(f, 0.95, 0.065, 0);
        playNote(f * 1.5, 0.75, 0.028, 0.09);
      },
      chimeWater() {
        playNote(392.0, 0.5, 0.052, 0);
        playNote(523.25, 0.6, 0.055, 0.13);
        playNote(659.25, 0.85, 0.058, 0.26);
      },
      chimeRelease() {
        playNote(440.0, 1.4, 0.052, 0);
        playNote(554.37, 1.6, 0.046, 0.28);
        playNote(659.25, 1.9, 0.05, 0.56);
      },
      chimePurr() {
        playNote(329.63, 0.55, 0.048, 0);
        playNote(440.0, 0.7, 0.044, 0.12);
      },
      chimeBreath(phase) {
        if (phase === 'inhale') playNote(392.0, 0.95, 0.04);
        else if (phase === 'hold') playNote(493.88, 0.75, 0.03);
        else playNote(329.63, 1.05, 0.04);
      }
    };
  })();

  // ================================================================
  // 3. ATMOSPHERE, STATUS-BAR THEME COLOR & AMBIENT MOTES
  // ================================================================
  const appEl = document.getElementById('app');
  const metaTheme = document.getElementById('meta-theme-color');
  const ICONS = {
    sun: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2"/></svg>',
    moon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18.5 14.5A6.5 6.5 0 0 1 9.5 5.5a7 7 0 1 0 9 9Z"/></svg>',
    auto: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 0 0 16V4Z" fill="currentColor" fill-opacity="0.22"/></svg>',
    mute: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M11 5L6 9H3v6h3l5 4V5Z"/><path d="M21 9l-6 6M15 9l6 6"/></svg>',
    chime: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M11 5L6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>',
    rain: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7 14h10a3.5 3.5 0 0 0 .5-6.95 4.8 4.8 0 0 0-9.2-.9A3.5 3.5 0 0 0 7 14Z"/><path d="M9.5 17.5l-1 2.5M14.5 17.5l-1 2.5"/></svg>'
  };

  function resolveAtmosphere() {
    if (state.atmospherePref === 'day') return 'day';
    if (state.atmospherePref === 'night') return 'night';
    const h = new Date().getHours();
    return (h >= 6 && h < 18) ? 'day' : 'night';
  }

  function isFairyLightsOn() {
    if (state.fairyPref === 'on') return true;
    if (state.fairyPref === 'off') return false;
    return resolveAtmosphere() === 'night';
  }

  function applyAtmosphere() {
    const res = resolveAtmosphere();
    appEl.setAttribute('data-atmosphere', res);
    if (metaTheme) metaTheme.setAttribute('content', res === 'day' ? '#F5ECDC' : '#0D1824');

    document.getElementById('atmosphere-badge').textContent = res === 'day' ? '白晝暖陽' : '深夜星空';
    document.getElementById('greeting-line').textContent =
      res === 'day' ? '窗邊的陽光剛剛好，慢慢陪小植物長大吧' : '星光與螢火點亮了窗外，今晚好好放鬆一下';

    const atmoIcon = document.getElementById('atmo-icon');
    const atmoLabel = document.getElementById('atmo-label');
    if (state.atmospherePref === 'auto') { atmoIcon.innerHTML = ICONS.auto; atmoLabel.textContent = '自動'; }
    else if (state.atmospherePref === 'day') { atmoIcon.innerHTML = ICONS.sun; atmoLabel.textContent = '白晝'; }
    else { atmoIcon.innerHTML = ICONS.moon; atmoLabel.textContent = '星夜'; }
    syncFairyCloche();
  }

  function syncFairyCloche() {
    const lit = isFairyLightsOn();
    document.getElementById('spr-cloche-day').style.opacity = lit ? '0' : '0.86';
    document.getElementById('spr-cloche-night').style.opacity = lit ? '0.92' : '0';
    const labels = { auto: '燈串：自動', on: '燈串：開啟', off: '燈串：關閉' };
    document.getElementById('fairy-label').textContent = labels[state.fairyPref] || '燈串：自動';
    document.getElementById('fairy-dot').style.opacity = lit ? '1' : '0.32';
  }

  document.getElementById('btn-atmosphere').addEventListener('click', () => {
    const order = ['auto', 'day', 'night'];
    state.atmospherePref = order[(order.indexOf(state.atmospherePref) + 1) % order.length];
    saveState();
    applyAtmosphere();
    const names = { auto: '已切換為「隨時間自動切換」', day: '已切換為「白晝暖陽溫室」', night: '已切換為「深夜星空溫室」' };
    showToast(names[state.atmospherePref]);
  });

  document.getElementById('btn-fairy-toggle').addEventListener('click', () => {
    const order = ['auto', 'on', 'off'];
    state.fairyPref = order[(order.indexOf(state.fairyPref) + 1) % order.length];
    saveState();
    syncFairyCloche();
    AudioEngine.chimeDrop();
  });

  function renderSoundBtn() {
    const m = AudioEngine.getMode();
    document.getElementById('sound-icon').innerHTML = [ICONS.mute, ICONS.chime, ICONS.rain][m];
    document.getElementById('sound-label').textContent = ['靜音', '柔光音效', '輕柔雨聲'][m];
  }

  document.getElementById('btn-sound').addEventListener('click', () => {
    const m = AudioEngine.cycleMode();
    renderSoundBtn();
    showToast(m === 0 ? '已切換為靜音' : m === 1 ? '已開啟柔光互動音效' : '已開啟輕柔雨聲與音效');
  });

  const ambCanvas = document.getElementById('ambient-canvas');
  const ambCtx = ambCanvas.getContext('2d');
  let motes = [];
  function resizeAmb() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ambCanvas.width = window.innerWidth * dpr;
    ambCanvas.height = window.innerHeight * dpr;
    ambCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!motes.length) {
      for (let i = 0; i < 36; i++) {
        motes.push({
          x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight,
          r: 1.1 + Math.random() * 2.3, vx: (Math.random() - 0.5) * 0.18, vy: -0.06 - Math.random() * 0.14,
          phase: Math.random() * Math.PI * 2, speed: 0.008 + Math.random() * 0.014
        });
      }
    }
  }
  window.addEventListener('resize', resizeAmb);
  resizeAmb();

  function animateAmbient() {
    const w = window.innerWidth, h = window.innerHeight;
    ambCtx.clearRect(0, 0, w, h);
    const isNight = appEl.getAttribute('data-atmosphere') === 'night';
    for (const m of motes) {
      m.phase += m.speed;
      m.x += m.vx + Math.sin(m.phase) * 0.15;
      m.y += m.vy;
      if (m.y < -12) m.y = h + 12;
      if (m.x < -12) m.x = w + 12;
      if (m.x > w + 12) m.x = -12;
      const pulse = 0.22 + (Math.sin(m.phase * 1.4) * 0.5 + 0.5) * (isNight ? 0.64 : 0.34);
      const grad = ambCtx.createRadialGradient(m.x, m.y, 0.2, m.x, m.y, m.r * 3.6);
      if (isNight) {
        grad.addColorStop(0, `rgba(255, 224, 146, ${pulse})`);
        grad.addColorStop(1, 'rgba(255, 224, 146, 0)');
      } else {
        grad.addColorStop(0, `rgba(255, 250, 226, ${pulse})`);
        grad.addColorStop(1, 'rgba(255, 232, 178, 0)');
      }
      ambCtx.fillStyle = grad;
      ambCtx.beginPath(); ambCtx.arc(m.x, m.y, m.r * 3.6, 0, Math.PI * 2); ambCtx.fill();
    }
    requestAnimationFrame(animateAmbient);
  }
  requestAnimationFrame(animateAmbient);

  // ================================================================
  // 4. SHARED UI CONTROLS
  // ================================================================
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden', 'toast-active');
    void el.offsetWidth;
    el.classList.add('toast-active');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function renderCounters() {
    document.getElementById('dew-count').textContent = state.dew;
    document.getElementById('glimmer-count').textContent = state.glimmer;
    document.getElementById('released-count').textContent = state.releasedCount;
    document.getElementById('breath-cycles-badge').textContent = `已完成 ${state.breathCycles} 輪`;
    document.getElementById('btn-water-plant').style.opacity = state.dew > 0 ? '1' : '0.52';
    document.getElementById('btn-glimmer-plant').style.opacity = state.glimmer > 0 ? '1' : '0.52';
  }

  const tabBtns = document.querySelectorAll('[data-tab]');
  const panels = {
    garden: document.getElementById('panel-garden'),
    jar: document.getElementById('panel-jar'),
    release: document.getElementById('panel-release')
  };

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      tabBtns.forEach((b) => { b.dataset.active = (b.dataset.tab === target ? 'true' : 'false'); });
      Object.entries(panels).forEach(([k, el]) => {
        if (k === target) el.classList.remove('hidden'); else el.classList.add('hidden');
      });
      if (target === 'jar') resizeJarCanvas();
      if (target === 'release') resizeRitualCanvas();
    });
  });

  // ================================================================
  // 5. ROOM 1: POCKET TERRARIUM & LIVING KITTEN
  // ================================================================
  const subHabitsBtn = document.getElementById('garden-sub-habits');
  const subDecorBtn = document.getElementById('garden-sub-decor');
  const habitsPane = document.getElementById('garden-habits-pane');
  const decorPane = document.getElementById('garden-decor-pane');

  subHabitsBtn.addEventListener('click', () => {
    subHabitsBtn.dataset.active = 'true'; subDecorBtn.dataset.active = 'false';
    habitsPane.classList.remove('hidden'); decorPane.classList.add('hidden');
  });
  subDecorBtn.addEventListener('click', () => {
    subHabitsBtn.dataset.active = 'false'; subDecorBtn.dataset.active = 'true';
    habitsPane.classList.add('hidden'); decorPane.classList.remove('hidden');
  });

  function getPlantStageIndex() {
    for (let i = PLANT_STAGES.length - 1; i >= 0; i--) {
      if (state.plantXp >= PLANT_STAGES[i].minXp) return i;
    }
    return 0;
  }

  function renderPlant() {
    const idx = getPlantStageIndex();
    const st = PLANT_STAGES[idx];
    document.getElementById('plant-stage-name').textContent = st.name;
    document.getElementById('plant-level-tag').textContent = `階段 ${idx + 1} / ${PLANT_STAGES.length}`;
    document.getElementById('plant-whisper').textContent = st.whisper;
    document.getElementById('garden-care-days').textContent = `已照料 ${state.careCount} 次`;

    const sprPlant = document.getElementById('spr-plant');
    sprPlant.src = ASSET_PATH(st.key);
    sprPlant.style.width = `${st.w}px`;

    const isMax = idx === PLANT_STAGES.length - 1;
    const span = Math.max(1, st.nextXp - st.minXp);
    const cur = state.plantXp - st.minXp;
    const pct = isMax ? 100 : Math.min(100, Math.round((cur / span) * 100));
    document.getElementById('plant-xp-text').textContent = isMax ? '溫室綻放中' : `${state.plantXp} / ${st.nextXp}`;
    document.getElementById('plant-xp-bar').style.width = `${pct}%`;

    const gal = document.getElementById('stage-gallery');
    gal.innerHTML = '';
    PLANT_STAGES.forEach((s, i) => {
      const unlocked = i <= idx;
      const card = document.createElement('div');
      card.className = 'rounded-14 p-1.5 flex items-center justify-center transition';
      card.style.background = unlocked ? 'var(--sage-soft)' : 'var(--panel-soft)';
      card.style.opacity = unlocked ? '1' : '0.42';
      card.title = s.name;
      card.innerHTML = `<img src="${ASSET_PATH(s.key)}" alt="${s.name}" class="w-8 h-8 object-contain" />`;
      gal.appendChild(card);
    });
  }

  function renderTerrariumDecos() {
    const container = document.getElementById('terrarium-decos');
    container.innerHTML = '';
    state.activeDecos.slice(0, 4).forEach((decoId, idx) => {
      const meta = DECOS.find((d) => d.id === decoId);
      if (!meta) return;
      const pos = DECO_POSITIONS[idx % DECO_POSITIONS.length];
      const img = document.createElement('img');
      img.src = ASSET_PATH(decoId);
      img.alt = meta.name;
      img.className = 'sprite-soft';
      img.style.position = 'absolute';
      img.style.display = 'block';
      img.style.left = pos.left;
      img.style.bottom = pos.bottom;
      img.style.width = `${meta.w}px`;
      img.style.height = 'auto';
      img.style.transform = 'translateX(-50%)';
      img.style.zIndex = String(pos.z);
      img.style.pointerEvents = 'none';
      container.appendChild(img);
    });

    document.getElementById('decor-count').textContent = `${state.activeDecos.length} / 4`;
    const grid = document.getElementById('decor-grid');
    grid.innerHTML = '';
    DECOS.forEach((d) => {
      const active = state.activeDecos.includes(d.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mood-tile rounded-18 p-2 flex flex-col items-center gap-1 cursor-pointer';
      btn.dataset.selected = active ? 'true' : 'false';
      btn.style.setProperty('--tile-color', 'var(--sage)');
      btn.innerHTML = `
        <img src="${ASSET_PATH(d.id)}" alt="${d.name}" class="w-10 h-10 object-contain" />
        <span class="text-xs truncate w-full text-center">${d.name}</span>
      `;
      btn.addEventListener('click', () => {
        if (active) {
          state.activeDecos = state.activeDecos.filter((x) => x !== d.id);
          showToast(`已收起「${d.name}」`);
        } else {
          if (state.activeDecos.length >= 4) state.activeDecos.shift();
          state.activeDecos.push(d.id);
          showToast(`已將「${d.name}」擺進玻璃罩裡！`);
        }
        saveState();
        renderTerrariumDecos();
        AudioEngine.chimeDrop();
      });
      grid.appendChild(btn);
    });
  }

  function spawnTerrariumFx(type) {
    const fx = document.getElementById('terrarium-fx');
    const plantEl = document.getElementById('spr-plant');
    plantEl.classList.remove('plant-bounce');
    void plantEl.offsetWidth;
    plantEl.classList.add('plant-bounce');

    if (type === 'water') {
      for (let i = 0; i < 7; i++) {
        const drop = document.createElement('div');
        drop.className = 'fx-drop absolute rounded-full';
        drop.style.left = `${24 + i * 8 + (Math.random() - 0.5) * 4}%`;
        drop.style.top = `${36 + Math.random() * 10}%`;
        drop.style.width = '7px'; drop.style.height = '11px';
        drop.style.background = 'radial-gradient(circle at 30% 30%, #E6F8FF, #7EC4E0)';
        drop.style.animationDelay = `${i * 0.08}s`;
        fx.appendChild(drop);
        setTimeout(() => drop.remove(), 1300);
      }
    } else {
      for (let i = 0; i < 10; i++) {
        const sp = document.createElement('div');
        sp.className = 'fx-float absolute rounded-full';
        sp.style.left = `${22 + Math.random() * 56}%`;
        sp.style.bottom = `${75 + Math.random() * 85}px`;
        const sz = 5 + Math.random() * 6;
        sp.style.width = `${sz}px`; sp.style.height = `${sz}px`;
        sp.style.background = 'radial-gradient(circle, #FFF8D8, #F4C878)';
        sp.style.boxShadow = '0 0 10px rgba(244, 200, 120, 0.8)';
        sp.style.animationDelay = `${i * 0.06}s`;
        fx.appendChild(sp);
        setTimeout(() => sp.remove(), 1500);
      }
    }
  }

  const catImg = document.getElementById('spr-cat');
  let catResetTimer = null;
  let catPoseIdx = 0;
  const PLAY_POSES = [
    { key: 'cat_stretch', msg: CAT_WHISPERS.stretch },
    { key: 'cat_sit',     msg: CAT_WHISPERS.sit },
    { key: 'cat_back',    msg: CAT_WHISPERS.back },
    { key: 'cat_sleep_1', msg: CAT_WHISPERS.sleep }
  ];

  function returnCatToSleep(delayMs) {
    clearTimeout(catResetTimer);
    catResetTimer = setTimeout(() => { catImg.src = ASSET_PATH('cat_sleep_0'); }, delayMs);
  }

  function petTheCat() {
    catImg.src = ASSET_PATH('cat_pet');
    AudioEngine.chimePurr();
    document.getElementById('plant-whisper').textContent = CAT_WHISPERS.pet;
    showToast(CAT_WHISPERS.pet);
    returnCatToSleep(3200);
  }

  function cycleCatPose() {
    const pose = PLAY_POSES[catPoseIdx % PLAY_POSES.length];
    catPoseIdx++;
    catImg.src = ASSET_PATH(pose.key);
    AudioEngine.chimePurr();
    document.getElementById('plant-whisper').textContent = pose.msg;
    showToast(pose.msg);
    returnCatToSleep(6000);
  }

  document.getElementById('cat-actor-btn').addEventListener('click', petTheCat);
  document.getElementById('btn-pet-cat').addEventListener('click', petTheCat);
  document.getElementById('btn-cat-pose').addEventListener('click', cycleCatPose);

  document.getElementById('btn-water-plant').addEventListener('click', () => {
    if (state.dew <= 0) { showToast('晨露用完囉～勾選溫柔小事、封存心情或做一輪呼吸即可收集'); return; }
    const prev = getPlantStageIndex();
    state.dew -= 1; state.plantXp += 2; state.careCount += 1;
    saveState(); renderCounters(); renderPlant(); spawnTerrariumFx('water'); AudioEngine.chimeWater();
    const next = getPlantStageIndex();
    showToast(next > prev ? `小苗悄悄長大成「${PLANT_STAGES[next].name}」了！` : '小植物喝飽了晨露，葉片輕輕搖曳');
  });

  document.getElementById('btn-glimmer-plant').addEventListener('click', () => {
    if (state.glimmer <= 0) { showToast('微光用完囉～到「煩惱放流與呼吸」放流心事即可收集'); return; }
    const prev = getPlantStageIndex();
    state.glimmer -= 1; state.plantXp += 3; state.careCount += 1;
    saveState(); renderCounters(); renderPlant(); spawnTerrariumFx('glimmer'); AudioEngine.chimeRelease();
    const next = getPlantStageIndex();
    showToast(next > prev ? `在微光滋養下，小苗進化為「${PLANT_STAGES[next].name}」！` : '溫暖的微光灑滿了整個玻璃罩');
  });

  function renderHabits() {
    const ul = document.getElementById('habits-list');
    ul.innerHTML = '';
    state.habits.forEach((h) => {
      const li = document.createElement('li');
      li.className = 'flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-18 transition';
      li.style.background = h.done ? 'var(--sage-soft)' : 'var(--panel-soft)';
      li.style.border = `1px solid ${h.done ? 'var(--border-strong)' : 'var(--border-soft)'}`;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'flex items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer';
      btn.innerHTML = `
        <span class="w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition"
              style="background: ${h.done ? 'var(--sage)' : 'transparent'};
                     border: 1.5px solid ${h.done ? 'var(--sage)' : 'var(--border-strong)'}; color: #fff;">
          ${h.done ? '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M3 8.5l3.2 3.2L13 5"/></svg>' : ''}
        </span>
        <span class="text-xs sm-text-sm truncate ${h.done ? 'line-through opacity-65' : ''}">${h.text}</span>
      `;
      btn.addEventListener('click', () => {
        if (h.done) { h.done = false; saveState(); renderHabits(); return; }
        h.done = true; state.dew += 1;
        saveState(); renderHabits(); renderCounters(); AudioEngine.chimeWater();
        showToast(`完成了「${h.text}」，凝結 +1 晨露`);
      });

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'text-xs px-1.5 py-0.5 rounded-full opacity-40 hover-op-100 cursor-pointer';
      del.textContent = '×'; del.title = '移除';
      del.addEventListener('click', () => {
        state.habits = state.habits.filter((x) => x.id !== h.id);
        saveState(); renderHabits();
      });

      li.appendChild(btn);
      if (state.habits.length > 1) li.appendChild(del);
      ul.appendChild(li);
    });
  }

  document.getElementById('add-habit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('new-habit-input');
    const text = input.value.trim();
    if (!text) return;
    state.habits.push({ id: 'h-' + Date.now(), text, done: false });
    input.value = '';
    saveState(); renderHabits(); showToast('已加入一件新的溫柔小事');
  });

  // ================================================================
  // 6. ROOM 2: MOOD WEATHER JAR (FLOATING CLOCHE + 8 HD PEARLS)
  // ================================================================
  let selectedMoodId = 'gold';
  const moodGrid = document.getElementById('mood-grid');

  function renderMoodGrid() {
    moodGrid.innerHTML = '';
    MOODS.forEach((m) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mood-tile rounded-18 p-2 flex flex-col items-center gap-1 text-center cursor-pointer';
      btn.dataset.selected = m.id === selectedMoodId ? 'true' : 'false';
      btn.style.setProperty('--tile-color', m.color);
      btn.innerHTML = `
        <img src="${ASSET_PATH(m.orbKey)}" alt="${m.name}" class="w-10 h-10 object-contain" />
        <span class="text-xs font-medium leading-tight">${m.name}</span>
      `;
      btn.addEventListener('click', () => { selectedMoodId = m.id; renderMoodGrid(); });
      moodGrid.appendChild(btn);
    });
  }

  const noteInput = document.getElementById('mood-note-input');
  const charCount = document.getElementById('mood-char-count');
  noteInput.addEventListener('input', () => { charCount.textContent = `${noteInput.value.length} / 100`; });

  const jarCanvas = document.getElementById('jar-canvas');
  const jarCtx = jarCanvas.getContext('2d');
  let jarW = 320, jarH = 336;
  let physOrbs = [];
  let highlightedOrbId = null;

  function getClocheLayout() {
    const aspect = 500 / 389;
    const maxW = jarW * 0.78;
    const maxH = jarH * 0.92;
    const cw = Math.min(maxW, maxH / aspect);
    const ch = cw * aspect;
    const x = (jarW - cw) * 0.5;
    const y = jarH - ch - jarH * 0.025;
    return {
      x, y, cw, ch, cx: jarW * 0.5,
      left: x + cw * 0.115,
      right: x + cw * 0.885,
      top: y + ch * 0.135,
      floorCenterY: y + ch * 0.905,
      ovalRise: ch * 0.042
    };
  }

  function floorYAt(b, x) {
    const halfW = (b.right - b.left) * 0.5 || 1;
    const u = Math.max(-1, Math.min(1, (x - b.cx) / halfW));
    return b.floorCenterY - b.ovalRise * (u * u);
  }

  function syncPhysOrbs() {
    const b = getClocheLayout();
    const map = new Map(physOrbs.map((p) => [p.id, p]));
    physOrbs = state.orbs.slice(-26).map((o, idx) => {
      if (map.has(o.id)) return map.get(o.id);
      const mood = getMoodById(o.moodId);
      const r = 14.5 + (idx % 3) * 1.6;
      return {
        id: o.id, data: o, mood, r,
        x: b.left + r + 14 + Math.random() * Math.max(10, (b.right - b.left - r * 2 - 28)),
        y: b.top + 56 + Math.random() * Math.max(10, (b.floorCenterY - b.top - 100)),
        vx: (Math.random() - 0.5) * 0.9, vy: (Math.random() - 0.5) * 0.6,
        pulse: Math.random() * Math.PI * 2
      };
    });
  }

  function dropNewOrbPhysics(orbRecord) {
    const b = getClocheLayout();
    const mood = getMoodById(orbRecord.moodId);
    physOrbs.push({
      id: orbRecord.id, data: orbRecord, mood, r: 16,
      x: b.cx + (Math.random() - 0.5) * 20, y: b.top + 32,
      vx: (Math.random() - 0.5) * 1.4, vy: 1.0, pulse: 0
    });
    if (physOrbs.length > 26) physOrbs.shift();
    highlightedOrbId = orbRecord.id;
    showOrbMemory(orbRecord);
  }

  function clampOrbInsideDome(p, b) {
    const effR = p.r + 3.5;
    const halfW = (b.right - b.left) * 0.5;
    const archCenterY = b.top + halfW;

    if (p.x - effR < b.left) { p.x = b.left + effR; if (p.vx < 0) p.vx = -p.vx * 0.45; }
    if (p.x + effR > b.right) { p.x = b.right - effR; if (p.vx > 0) p.vx = -p.vx * 0.45; }

    if (p.y < archCenterY) {
      const dx = p.x - b.cx, dy = p.y - archCenterY;
      const d = Math.hypot(dx, dy) || 1;
      const maxR = Math.max(4, halfW - effR);
      if (d > maxR) {
        p.x = b.cx + (dx / d) * maxR; p.y = archCenterY + (dy / d) * maxR;
        p.vx *= 0.55; p.vy = Math.abs(p.vy) * 0.35;
      }
    }

    const fl = floorYAt(b, p.x);
    if (p.y + effR > fl) {
      p.y = fl - effR;
      if (p.vy > 0) p.vy = -p.vy * 0.32;
      p.vx *= 0.92;
    }
  }

  function resizeJarCanvas() {
    const rect = jarCanvas.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    jarW = rect.width; jarH = rect.height;
    jarCanvas.width = jarW * dpr; jarCanvas.height = jarH * dpr;
    jarCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const b = getClocheLayout();
    for (const p of physOrbs) clampOrbInsideDome(p, b);
  }

  function stepJarPhysics() {
    const b = getClocheLayout();
    for (const p of physOrbs) {
      p.pulse += 0.032;
      p.vy += 0.14; p.vx *= 0.988; p.vy *= 0.988;
      p.x += p.vx; p.y += p.vy;
      clampOrbInsideDome(p, b);
    }
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < physOrbs.length; i++) {
        for (let j = i + 1; j < physOrbs.length; j++) {
          const a = physOrbs[i], c = physOrbs[j];
          const dx = c.x - a.x, dy = c.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const minDist = a.r + c.r + 2.0;
          if (dist < minDist) {
            const ov = (minDist - dist) * 0.5;
            const nx = dx / dist, ny = dy / dist;
            a.x -= nx * ov; a.y -= ny * ov;
            c.x += nx * ov; c.y += ny * ov;
            if (pass === 0) {
              const imp = ((c.vx - a.vx) * nx + (c.vy - a.vy) * ny) * 0.35;
              if (imp < 0) { a.vx += imp * nx; a.vy += imp * ny; c.vx -= imp * nx; c.vy -= imp * ny; }
            }
          }
        }
      }
      for (const p of physOrbs) clampOrbInsideDome(p, b);
    }
  }

  function drawJar() {
    jarCtx.clearRect(0, 0, jarW, jarH);
    const lit = isFairyLightsOn();
    const b = getClocheLayout();

    const latestMood = physOrbs.length ? physOrbs[physOrbs.length - 1].mood : MOODS[2];
    const glow = jarCtx.createRadialGradient(b.cx, b.floorCenterY + 6, 8, b.cx, b.floorCenterY + 6, b.cw * 0.44);
    glow.addColorStop(0, latestMood.glow); glow.addColorStop(1, 'rgba(0,0,0,0)');
    jarCtx.save();
    jarCtx.globalAlpha = 0.30; jarCtx.fillStyle = glow;
    jarCtx.beginPath(); jarCtx.ellipse(b.cx, b.floorCenterY + 6, b.cw * 0.44, 18, 0, 0, Math.PI * 2); jarCtx.fill();
    jarCtx.restore();

    jarCtx.save();
    const halfW = (b.right - b.left) * 0.5;
    const archY = b.top + halfW;
    jarCtx.beginPath();
    jarCtx.arc(b.cx, archY, halfW, Math.PI, 0, false);
    jarCtx.lineTo(b.right, b.floorCenterY - b.ovalRise);
    jarCtx.quadraticCurveTo(b.cx, b.floorCenterY + b.ovalRise * 0.85, b.left, b.floorCenterY - b.ovalRise);
    jarCtx.closePath();
    jarCtx.clip();

    for (const p of physOrbs) {
      const isHi = p.id === highlightedOrbId;
      jarCtx.save();
      const orbImg = getCachedImg(p.mood.orbKey);
      if (orbImg && orbImg.complete && orbImg.naturalWidth) {
        const sz = p.r * 2.18;
        jarCtx.drawImage(orbImg, p.x - sz / 2, p.y - sz / 2, sz, sz);
      }
      if (isHi) {
        jarCtx.strokeStyle = 'rgba(255, 250, 238, 0.88)';
        jarCtx.lineWidth = 1.6;
        jarCtx.setLineDash([4, 3]);
        jarCtx.beginPath(); jarCtx.arc(p.x, p.y, p.r + 2, 0, Math.PI * 2); jarCtx.stroke();
        jarCtx.setLineDash([]);
      }
      jarCtx.restore();
    }
    jarCtx.restore();

    const clocheImg = getCachedImg(lit ? 'cloche_night' : 'cloche_day');
    if (clocheImg && clocheImg.complete && clocheImg.naturalWidth) {
      jarCtx.save();
      jarCtx.globalAlpha = lit ? 0.92 : 0.86;
      jarCtx.drawImage(clocheImg, b.x, b.y, b.cw, b.ch);
      jarCtx.restore();
    }
  }

  function animateJarLoop() {
    if (!panels.jar.classList.contains('hidden')) { stepJarPhysics(); drawJar(); }
    requestAnimationFrame(animateJarLoop);
  }

  jarCanvas.addEventListener('click', (e) => {
    const rect = jarCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    for (let i = physOrbs.length - 1; i >= 0; i--) {
      const p = physOrbs[i];
      if (Math.hypot(x - p.x, y - p.y) <= p.r + 6) {
        highlightedOrbId = p.id; p.vy -= 2.8; p.vx += (Math.random() - 0.5) * 2.2;
        AudioEngine.chimeDrop(); showOrbMemory(p.data); return;
      }
    }
  });

  document.getElementById('btn-shake-jar').addEventListener('click', () => {
    for (const p of physOrbs) { p.vx += (Math.random() - 0.5) * 8.0; p.vy -= 4 + Math.random() * 5.2; }
    AudioEngine.chimeDrop(); showToast('水彩光珠在玻璃罩裡輕輕碰響了');
  });

  function showOrbMemory(orb) {
    const m = getMoodById(orb.moodId);
    document.getElementById('memory-mood-tag').innerHTML = `
      <img src="${ASSET_PATH(m.orbKey)}" alt="" class="w-5 h-5 object-contain" />
      <span>${m.name}</span>
    `;
    document.getElementById('memory-date').textContent = orb.date;
    document.getElementById('memory-note').textContent = orb.note || m.whisper;
  }

  function renderPaletteAndHistory() {
    document.getElementById('jar-total-count').textContent = `共 ${state.orbs.length} 顆光珠`;
    const ribbon = document.getElementById('palette-ribbon');
    const list = document.getElementById('recent-moods-list');
    ribbon.innerHTML = ''; list.innerHTML = '';

    state.orbs.slice(-18).forEach((o) => {
      const m = getMoodById(o.moodId);
      const seg = document.createElement('div');
      seg.style.flex = '1'; seg.style.borderRadius = '999px'; seg.style.background = m.color;
      seg.title = `${m.name} (${o.date})`;
      ribbon.appendChild(seg);
    });

    [...state.orbs].reverse().slice(0, 6).forEach((o) => {
      const m = getMoodById(o.moodId);
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'w-full text-left flex items-center gap-2.5 p-2 rounded-14 transition cursor-pointer';
      item.style.background = 'var(--panel-soft)';
      item.innerHTML = `
        <img src="${ASSET_PATH(m.orbKey)}" alt="" class="w-6 h-6 object-contain shrink-0" />
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="font-medium">${m.name}</span>
            <span style="color: var(--ink-subtle);">${o.date}</span>
          </div>
          <p class="text-xs truncate" style="color: var(--ink-muted);">${o.note || m.whisper}</p>
        </div>
      `;
      item.addEventListener('click', () => { highlightedOrbId = o.id; showOrbMemory(o); AudioEngine.chimeDrop(); });
      list.appendChild(item);
    });
  }

  document.getElementById('btn-drop-orb').addEventListener('click', () => {
    const now = new Date();
    const dateLabel = `今天 ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const orbRecord = { id: 'orb-' + Date.now(), moodId: selectedMoodId, note: noteInput.value.trim(), date: dateLabel, ts: Date.now() };
    state.orbs.push(orbRecord); state.dew += 1; saveState();
    noteInput.value = ''; charCount.textContent = '0 / 100';
    dropNewOrbPhysics(orbRecord); renderPaletteAndHistory(); renderCounters(); AudioEngine.chimeDrop();
    showToast('光珠已封存進天氣罐，凝結 +1 晨露');
  });

  // ================================================================
  // 7. ROOM 3: SILKY LOTUS BREATH & EXTRA-SLOW WORRY LAKE
  // ================================================================
  const subtabBreath = document.getElementById('subtab-breath');
  const subtabRitual = document.getElementById('subtab-ritual');
  const viewBreath = document.getElementById('view-breath');
  const viewRitual = document.getElementById('view-ritual');

  subtabBreath.addEventListener('click', () => {
    subtabBreath.dataset.active = 'true'; subtabRitual.dataset.active = 'false';
    viewBreath.classList.remove('hidden'); viewRitual.classList.add('hidden');
  });
  subtabRitual.addEventListener('click', () => {
    subtabBreath.dataset.active = 'false'; subtabRitual.dataset.active = 'true';
    viewBreath.classList.add('hidden'); viewRitual.classList.remove('hidden');
    resizeRitualCanvas();
  });

  let breathPreset = '478', breathRunning = false, breathTimer = null, breathPhaseIdx = 0, breathSecLeft = 0;

  const PRESETS = {
    '478': [
      { key: 'inhale', label: '慢慢吸氣', sec: 4, sOut: 1.15, sMid: 1.12, sCore: 1.08, hint: '用鼻子安靜地吸進溫柔的空氣，看著花瓣緩緩舒展' },
      { key: 'hold',   label: '輕輕停留', sec: 7, sOut: 1.18, sMid: 1.15, sCore: 1.10, hint: '肩膀自然垂下，讓平靜在胸口輕輕停留' },
      { key: 'exhale', label: '緩緩吐氣', sec: 8, sOut: 0.72, sMid: 0.68, sCore: 0.90, hint: '像吹散蒲公英一樣，把所有的緊繃溫柔吐出來' }
    ],
    '444': [
      { key: 'inhale', label: '慢慢吸氣', sec: 4, sOut: 1.14, sMid: 1.10, sCore: 1.07, hint: '穩定吸氣，感受腹部微微起伏' },
      { key: 'hold',   label: '安靜停留', sec: 4, sOut: 1.16, sMid: 1.12, sCore: 1.09, hint: '不急著去哪裡，就安靜待在這一秒裡' },
      { key: 'exhale', label: '柔和吐氣', sec: 4, sOut: 0.74, sMid: 0.70, sCore: 0.90, hint: '把多餘的雜念跟著吐氣一起鬆開' }
    ]
  };

  const outerHalo = document.getElementById('breath-halo-outer');
  const midHalo = document.getElementById('breath-halo-mid');
  const coreHalo = document.getElementById('breath-core');
  const phaseLabel = document.getElementById('breath-phase-label');
  const countdownLabel = document.getElementById('breath-countdown');
  const guideText = document.getElementById('breath-guide-text');
  const btnBreathToggle = document.getElementById('btn-breath-toggle');

  function applyBreathVisual(p) {
    outerHalo.style.transition = `transform ${p.sec}s ease-in-out`;
    midHalo.style.transition = `transform ${p.sec}s ease-in-out`;
    coreHalo.style.transition = `transform ${p.sec}s ease-in-out`;
    outerHalo.style.transform = `scale(${p.sOut})`;
    midHalo.style.transform = `scale(${p.sMid})`;
    coreHalo.style.transform = `scale(${p.sCore})`;
    phaseLabel.textContent = p.label;
    guideText.textContent = p.hint;
    AudioEngine.chimeBreath(p.key);
  }

  function stopBreathing() {
    breathRunning = false;
    clearInterval(breathTimer);
    btnBreathToggle.textContent = '開始花瓣呼吸';
    outerHalo.style.transition = 'transform 0.7s ease';
    midHalo.style.transition = 'transform 0.7s ease';
    coreHalo.style.transition = 'transform 0.7s ease';
    outerHalo.style.transform = 'scale(0.76)';
    midHalo.style.transform = 'scale(0.72)';
    coreHalo.style.transform = 'scale(0.92)';
    phaseLabel.textContent = '準備好了';
    countdownLabel.textContent = '點擊開始';
  }

  function startBreathing() {
    breathRunning = true;
    btnBreathToggle.textContent = '暫停呼吸';
    const phases = PRESETS[breathPreset];
    breathPhaseIdx = 0;
    breathSecLeft = phases[0].sec;
    applyBreathVisual(phases[0]);
    countdownLabel.textContent = `${breathSecLeft} 秒`;

    breathTimer = setInterval(() => {
      breathSecLeft--;
      if (breathSecLeft <= 0) {
        breathPhaseIdx++;
        if (breathPhaseIdx >= phases.length) {
          breathPhaseIdx = 0;
          state.breathCycles += 1; state.dew += 1;
          saveState(); renderCounters();
          showToast('完成一輪花瓣慢呼吸，凝結了 +1 晨露');
        }
        const nextP = phases[breathPhaseIdx];
        breathSecLeft = nextP.sec;
        applyBreathVisual(nextP);
      }
      countdownLabel.textContent = `${breathSecLeft} 秒`;
    }, 1000);
  }

  btnBreathToggle.addEventListener('click', () => (breathRunning ? stopBreathing() : startBreathing()));
  document.querySelectorAll('.breath-preset').forEach((btn) => {
    btn.addEventListener('click', () => {
      breathPreset = btn.dataset.preset;
      document.querySelectorAll('.breath-preset').forEach((b) => {
        const active = b.dataset.preset === breathPreset;
        b.style.borderColor = active ? 'var(--sage)' : 'var(--pill-border)';
        b.style.background = active ? 'var(--sage-soft)' : 'var(--pill-bg)';
      });
      if (breathRunning) { stopBreathing(); startBreathing(); }
    });
  });

  let selectedRitual = 'boat';
  document.querySelectorAll('.ritual-choice').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedRitual = btn.dataset.ritual;
      document.querySelectorAll('.ritual-choice').forEach((b) => {
        b.dataset.selected = b.dataset.ritual === selectedRitual ? 'true' : 'false';
      });
    });
  });

  const ritualCanvas = document.getElementById('ritual-canvas');
  const rCtx = ritualCanvas.getContext('2d');
  let rW = 460, rH = 300;
  let ritualAnim = null;
  let rParticles = [];
  let waterPhase = 0;

  function resizeRitualCanvas() {
    const rect = ritualCanvas.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    rW = rect.width; rH = rect.height;
    ritualCanvas.width = rW * dpr; ritualCanvas.height = rH * dpr;
    rCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function startWorryRitual(text, type) {
    rParticles = [];
    ritualAnim = { type, text: text.slice(0, 16) + (text.length > 16 ? '…' : ''), t: 0, duration: 570, completed: false };
    if (type === 'stardust') {
      for (let i = 0; i < 120; i++) {
        rParticles.push({
          x: rW * 0.5 + (Math.random() - 0.5) * 140,
          y: rH * 0.58 + (Math.random() - 0.5) * 46,
          vx: (Math.random() - 0.5) * 0.42,
          vy: -0.22 - Math.random() * 0.62,
          r: 1.4 + Math.random() * 2.8,
          phase: Math.random() * Math.PI * 2,
          hue: Math.random() > 0.4 ? '#F6D48E' : '#F4B8C4'
        });
      }
    }
  }

  function animateRitualLoop() {
    if (!panels.release.classList.contains('hidden') && !viewRitual.classList.contains('hidden')) {
      waterPhase += 0.011;
      const isNight = appEl.getAttribute('data-atmosphere') === 'night';
      const horizonY = rH * 0.62;

      const sky = rCtx.createLinearGradient(0, 0, 0, horizonY);
      if (isNight) { sky.addColorStop(0, '#0D1B2D'); sky.addColorStop(0.6, '#1B314A'); sky.addColorStop(1, '#28425E'); }
      else { sky.addColorStop(0, '#DCEAE8'); sky.addColorStop(0.58, '#F6EAD7'); sky.addColorStop(1, '#F7DAC2'); }
      rCtx.fillStyle = sky; rCtx.fillRect(0, 0, rW, horizonY + 2);

      const ox = rW * 0.74, oy = rH * 0.25;
      const og = rCtx.createRadialGradient(ox, oy, 3, ox, oy, 70);
      og.addColorStop(0, isNight ? 'rgba(255, 242, 206, 0.92)' : 'rgba(255, 250, 228, 0.95)');
      og.addColorStop(0.35, isNight ? 'rgba(246, 224, 174, 0.24)' : 'rgba(245, 200, 144, 0.30)');
      og.addColorStop(1, 'rgba(0,0,0,0)');
      rCtx.fillStyle = og; rCtx.beginPath(); rCtx.arc(ox, oy, 70, 0, Math.PI * 2); rCtx.fill();

      rCtx.fillStyle = isNight ? 'rgba(20, 40, 62, 0.78)' : 'rgba(154, 178, 168, 0.42)';
      rCtx.beginPath();
      rCtx.moveTo(0, horizonY);
      rCtx.quadraticCurveTo(rW * 0.24, horizonY - 48, rW * 0.5, horizonY - 12);
      rCtx.quadraticCurveTo(rW * 0.76, horizonY - 52, rW, horizonY - 14);
      rCtx.lineTo(rW, horizonY); rCtx.closePath(); rCtx.fill();

      const lake = rCtx.createLinearGradient(0, horizonY, 0, rH);
      if (isNight) { lake.addColorStop(0, '#182D44'); lake.addColorStop(1, '#0E1C2E'); }
      else { lake.addColorStop(0, '#E4DACE'); lake.addColorStop(0.5, '#C2D6D8'); lake.addColorStop(1, '#A4C0C6'); }
      rCtx.fillStyle = lake; rCtx.fillRect(0, horizonY, rW, rH - horizonY);

      for (let i = 0; i < 8; i++) {
        const ry = horizonY + 10 + i * 11;
        const rw = Math.max(8, 34 - i * 2.5 + Math.sin(waterPhase * 2 + i) * 5);
        rCtx.fillStyle = isNight ? 'rgba(248, 228, 182, 0.16)' : 'rgba(255, 248, 228, 0.36)';
        rCtx.beginPath(); rCtx.roundRect(ox - rw / 2, ry, rw, 2.5, 2); rCtx.fill();
      }

      if (ritualAnim) {
        ritualAnim.t++;
        const p = Math.min(ritualAnim.t / ritualAnim.duration, 1);
        const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;

        if (ritualAnim.type === 'boat') {
          const bx = rW * 0.20 + ease * (rW * 0.62);
          const by = horizonY + 38 - ease * 26 + Math.sin(waterPhase * 2.1) * 3.2;
          const sc = 1.0 - ease * 0.54;
          const al = p < 0.72 ? 1 : Math.pow((1 - p) / 0.28, 1.3);
          rCtx.save();
          rCtx.translate(bx, by); rCtx.scale(sc, sc); rCtx.globalAlpha = Math.max(0, al);
          rCtx.strokeStyle = isNight ? 'rgba(244, 214, 154, 0.34)' : 'rgba(255, 255, 255, 0.68)';
          rCtx.lineWidth = 1.3;
          rCtx.beginPath(); rCtx.ellipse(0, 15, 34 + p * 26, 6, 0, 0, Math.PI * 2); rCtx.stroke();
          const g = rCtx.createRadialGradient(0, -4, 3, 0, -4, 48);
          g.addColorStop(0, 'rgba(252, 214, 144, 0.58)'); g.addColorStop(1, 'rgba(0,0,0,0)');
          rCtx.fillStyle = g; rCtx.beginPath(); rCtx.arc(0, -4, 48, 0, Math.PI * 2); rCtx.fill();
          rCtx.fillStyle = '#FFF9EE';
          rCtx.beginPath();
          rCtx.moveTo(-32, 4); rCtx.lineTo(32, 4); rCtx.lineTo(20, 15); rCtx.lineTo(-20, 15);
          rCtx.closePath(); rCtx.fill();
          rCtx.fillStyle = '#F2E5D2';
          rCtx.beginPath();
          rCtx.moveTo(-14, 4); rCtx.lineTo(0, -22); rCtx.lineTo(14, 4);
          rCtx.closePath(); rCtx.fill();
          rCtx.restore();
        } else if (ritualAnim.type === 'stardust') {
          if (p < 0.24) {
            rCtx.save();
            rCtx.globalAlpha = 1 - p / 0.24;
            rCtx.fillStyle = '#FFF7EA';
            rCtx.beginPath(); rCtx.roundRect(rW * 0.5 - 84, rH * 0.56 - 20, 168, 40, 14); rCtx.fill();
            rCtx.fillStyle = '#5B4B3E'; rCtx.font = '12px "PingFang TC", sans-serif'; rCtx.textAlign = 'center';
            rCtx.fillText(ritualAnim.text, rW * 0.5, rH * 0.56 + 4);
            rCtx.restore();
          }
          for (const sp of rParticles) {
            sp.phase += 0.025;
            sp.x += sp.vx + Math.sin(sp.phase) * 0.28;
            sp.y += sp.vy;
            const fadeIn = Math.min(1, p / 0.14);
            const fadeOut = Math.max(0, 1 - Math.max(0, (p - 0.18) / 0.82));
            rCtx.save();
            rCtx.globalAlpha = fadeIn * fadeOut;
            rCtx.fillStyle = sp.hue; rCtx.shadowBlur = 10; rCtx.shadowColor = sp.hue;
            rCtx.beginPath(); rCtx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); rCtx.fill();
            rCtx.restore();
          }
        } else if (ritualAnim.type === 'lantern') {
          const lx = rW * 0.5 + Math.sin(p * 6.5) * 26;
          const ly = rH * 0.72 - ease * (rH * 0.66);
          const sc = 1.0 - ease * 0.48;
          const al = p < 0.76 ? 1 : Math.pow((1 - p) / 0.24, 1.3);
          rCtx.save();
          rCtx.globalAlpha = Math.max(0, al * 0.28 * (1 - p));
          rCtx.fillStyle = '#F8CA82';
          rCtx.beginPath(); rCtx.ellipse(lx, horizonY + 26, 22, 6, 0, 0, Math.PI * 2); rCtx.fill();
          rCtx.restore();
          rCtx.save();
          rCtx.translate(lx, ly); rCtx.scale(sc, sc); rCtx.globalAlpha = Math.max(0, al);
          const lg = rCtx.createRadialGradient(0, 0, 4, 0, 0, 62);
          lg.addColorStop(0, 'rgba(255, 222, 148, 0.88)');
          lg.addColorStop(0.5, 'rgba(238, 154, 108, 0.28)');
          lg.addColorStop(1, 'rgba(0,0,0,0)');
          rCtx.fillStyle = lg; rCtx.beginPath(); rCtx.arc(0, 0, 62, 0, Math.PI * 2); rCtx.fill();
          const body = rCtx.createLinearGradient(0, -24, 0, 18);
          body.addColorStop(0, '#F0A478'); body.addColorStop(0.6, '#F8D290'); body.addColorStop(1, '#FFF6D4');
          rCtx.fillStyle = body;
          rCtx.beginPath();
          rCtx.moveTo(-17, -21); rCtx.quadraticCurveTo(0, -30, 17, -21);
          rCtx.lineTo(12, 17); rCtx.lineTo(-12, 17); rCtx.closePath(); rCtx.fill();
          rCtx.restore();
        }

        if (p >= 1 && !ritualAnim.completed) {
          ritualAnim.completed = true;
          ritualAnim = null;
          const q = COMFORT_QUOTES[Math.floor(Math.random() * COMFORT_QUOTES.length)];
          document.getElementById('ritual-whisper').textContent = q;
        }
      } else {
        rCtx.save();
        rCtx.fillStyle = isNight ? 'rgba(246, 240, 226, 0.65)' : 'rgba(84, 72, 58, 0.65)';
        rCtx.font = '13px "Songti TC", "Noto Serif TC", serif';
        rCtx.textAlign = 'center';
        rCtx.fillText('湖面很安靜，慢慢把心事交給風與水', rW / 2, rH * 0.42);
        rCtx.restore();
      }
    }
    requestAnimationFrame(animateRitualLoop);
  }

  document.getElementById('btn-release-worry').addEventListener('click', () => {
    const input = document.getElementById('worry-input');
    const text = input.value.trim();
    if (!text) { showToast('先寫下一點點心裡的話，再放流吧'); input.focus(); return; }
    input.value = '';
    state.releasedCount += 1; state.glimmer += 1;
    saveState(); renderCounters(); AudioEngine.chimeRelease();
    document.getElementById('ritual-whisper').textContent = '慢慢地看著它飄遠、變輕、化作微光……';
    startWorryRitual(text, selectedRitual);
    showToast('心事已緩緩放流，轉化為 +1 微光');
  });

  // ================================================================
  // 8. INIT
  // ================================================================
  applyAtmosphere();
  renderSoundBtn();
  renderCounters();
  renderPlant();
  renderTerrariumDecos();
  renderHabits();
  renderMoodGrid();
  renderPaletteAndHistory();

  resizeJarCanvas();
  syncPhysOrbs();
  if (state.orbs.length) {
    const last = state.orbs[state.orbs.length - 1];
    highlightedOrbId = last.id;
    showOrbMemory(last);
  }

  window.addEventListener('resize', () => { resizeJarCanvas(); resizeRitualCanvas(); });
  requestAnimationFrame(animateJarLoop);
  requestAnimationFrame(animateRitualLoop);
})();
