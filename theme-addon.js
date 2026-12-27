/* theme-addon.js : 21 themes (4 3D, 1 Kaanch, 1 Aurora), Manual + Auto (daily), 14 effects (Off / Auto). Naam wale chip par tap karo. */
(function () {
  'use strict';
  const chip = document.getElementById('meChip');
  const login = document.querySelector('.login-card');   // login page: chip nahi, sirf chuna hua theme lagta hai
  if (!chip && !login) return;

  const KEYS = ['bg', 'surface', 'surface2', 'border', 'accent', 'accent2', 'text', 'muted'];
  // name, dark?, then colours in KEYS order
  const T = [
    ['Ocean',    0, '#f4f6f9', '#ffffff', '#f1f4f8', '#e2e8f0', '#2563eb', '#0891b2', '#1e293b', '#64748b'],
    ['Emerald',  0, '#eef8f3', '#ffffff', '#e8f4ee', '#cce7da', '#047857', '#0f766e', '#10291f', '#4f6f62'],
    ['Sunset',   0, '#fff5ee', '#ffffff', '#fff0e6', '#f5d9c6', '#c2410c', '#be185d', '#3b1f14', '#82604f'],
    ['Royal',    0, '#f5f3ff', '#ffffff', '#f0ecfe', '#ddd6fe', '#6d28d9', '#4338ca', '#231942', '#665d85'],
    ['Rose',     0, '#fff1f4', '#ffffff', '#ffebef', '#fbd0d9', '#be123c', '#a21caf', '#3f1220', '#855763'],
    ['Teal',     0, '#eef9fb', '#ffffff', '#e6f5f8', '#c8e7ee', '#0e7490', '#1d4ed8', '#0f2a33', '#51707a'],
    ['Midnight', 1, '#0b1220', '#141d2f', '#1c2740', '#2c3a58', '#3b82f6', '#0ea5c6', '#e6edf8', '#9aabc7'],
    ['Gold',     1, '#14110d', '#201c16', '#2b261d', '#453b2b', '#b7791f', '#c2680c', '#f6efe0', '#b9ad95'],
    ['Coffee',   0, '#f7f2ec', '#ffffff', '#f1e9df', '#e3d5c5', '#8b5a2b', '#a0522d', '#33241a', '#77675a'],
    ['Slate',    0, '#eef0f3', '#ffffff', '#e8ebef', '#d5dae1', '#334155', '#475569', '#111827', '#5b6472'],
    ['Forest',   1, '#0b1510', '#13221a', '#1a2e23', '#2a4535', '#16a34a', '#0d9488', '#e7f5ec', '#98b5a4'],
    ['Aurora',   1, '#1b2a6b', '#2c2a6e', '#3a3684', '#7d78b8', '#4f6bf0', '#0b7f8c', '#ffffff', '#d5d8f5', 0, 2],
    ['Lavender', 0, '#faf5fc', '#ffffff', '#f5ebf9', '#e8d6f0', '#9333ea', '#c026d3', '#2e1638', '#75607f'],
    ['Coral',    0, '#fff4f2', '#ffffff', '#ffeae6', '#fad3cc', '#d9432f', '#c2410c', '#3d1a15', '#85605a'],
    ['Indigo',   1, '#0f0e24', '#19183a', '#232150', '#363470', '#7c6cf0', '#3b82f6', '#ecebff', '#aaa8d4'],
    ['Wine',     1, '#180a10', '#26121a', '#341924', '#522a39', '#db2777', '#e11d48', '#fbeaf0', '#c29aa8'],
    // 3D themes: aakhri 1 = ubhre hue button aur card
    ['Crystal',  0, '#e9f1fb', '#ffffff', '#e8f0fc', '#bfd2ee', '#1d5fd1', '#0b85a8', '#14233b', '#566a86', 1],
    ['Candy',    0, '#fdf0fa', '#ffffff', '#fbe8f6', '#efc4e2', '#b5179e', '#6a3fd6', '#35102f', '#7d5575', 1],
    ['Neon',     1, '#090b16', '#141830', '#1d2242', '#343c70', '#5b5cf0', '#0e9fbd', '#eef0ff', '#a3a9d0', 1],
    ['Maharaja', 1, '#150c1c', '#24152f', '#321e40', '#543569', '#a8741a', '#8e3fb0', '#fbf1dd', '#c3adc9', 1],
    // Kaanch: aakhri 1 = transparent card
    ['Kaanch',   0, '#eef7ff', '#ffffff', '#e8f3ff', '#ffffff', '#1d4ed8', '#0e7490', '#06183a', '#3f567a', 0, 1]
  ];

  const SKEY = 'siTheme';
  let st = { auto: false, pick: 0 };
  try { Object.assign(st, JSON.parse(localStorage.getItem(SKEY)) || {}); } catch (e) {}
  if (!T[st.pick]) st.pick = 0;
  const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(st)); } catch (e) {} };

  const dayNo = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
  const current = () => st.auto ? dayNo() % T.length : st.pick;

  /* ── effects: theme se alag setting ── */
  const FX = ['Snow', 'Rain', 'Petals', 'Bubbles', 'Stars', 'Fireflies', 'Leaves', 'Hearts', 'Confetti', 'Balloons', 'Blizzard', 'Diya', 'Patakhe', 'Holi'];
  const FXI = ['❄️', '🌧️', '🌸', '🫧', '⭐', '✨', '🍂', '💖', '🎉', '🎈', '🌨️', '🪔', '🎆', '🎨'];
  if (!(st.fx === 'auto' || st.fx === 'off' || FX[st.fx])) st.fx = 'off';
  const fxNow = () => st.fx === 'auto' ? dayNo() % FX.length : st.fx === 'off' ? -1 : st.fx;

  const cv = document.createElement('canvas');
  cv.id = 'thFx';
  cv.setAttribute('aria-hidden', 'true');
  const cx = cv.getContext('2d');
  let bits = [], raf = 0, kind = -1, last = 0, W = 0, H = 0;

  const rnd = (a, b) => a + Math.random() * (b - a);
  // [kitne, size, neeche ki speed (px/sec, minus = upar)]
  const CFG = [[45, [1.5, 3.5], [25, 60]], [60, [10, 18], [380, 560]], [24, [4, 7], [30, 60]],
    [22, [4, 10], [-45, -20]], [40, [1, 2.5], [0, 0]], [20, [1.5, 3], [-8, 8]],
    [20, [6, 10], [35, 70]], [18, [5, 9], [-50, -25]], [45, [4, 7], [60, 120]], [10, [9, 14], [-45, -25]],
    [60, [1.5, 3.2], [30, 55]], [9, [8, 12], [-35, -18]], [5, [55, 95], [0, 0]], [20, [7, 15], [25, 55]]];
  const make = () => {
    const c = CFG[kind];
    return { x: rnd(0, W), y: rnd(0, H), r: rnd(...c[1]), v: rnd(...c[2]), p: rnd(0, 6.28), s: rnd(.5, 1.5) };
  };

  function size() {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * d; cv.height = H * d;
    cx.setTransform(d, 0, 0, d, 0, 0);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, .05);
    last = now;
    cx.clearRect(0, 0, W, H);
    const sc = document.getElementById('scannerOverlay');
    if (sc && sc.classList.contains('open')) return;      // camera ke upar effect nahi
    const t = T[current()], dark = !!t[1];
    bits.forEach(b => {
      b.p += dt * b.s;
      b.y += b.v * dt;
      if (kind === 0 || kind === 2 || kind === 6 || kind === 8) b.x += Math.sin(b.p) * 18 * dt;
      if (kind === 3 || kind === 7 || kind === 9) b.x += Math.sin(b.p * 2) * 10 * dt;
      if (kind === 10 || kind === 13) { b.y += b.v * (b.s - 1) * dt; b.x += Math.sin(b.p) * 12 * b.s * dt; }   // paas wale tez: 3D gehraai
      if (kind === 11) b.x += Math.sin(b.p) * 8 * dt;
      if (kind === 5) { b.x += Math.sin(b.p) * 22 * dt; b.y += Math.cos(b.p * 1.3) * 14 * dt; }
      if (b.y > H + 45) { b.y = -45; b.x = rnd(0, W); }
      if (b.y < -45) { b.y = H + 45; b.x = rnd(0, W); }
      if (b.x > W + 20) b.x = -20;
      if (b.x < -20) b.x = W + 20;

      cx.beginPath();
      cx.globalAlpha = .55;
      if (kind === 0) {                       // snow
        cx.fillStyle = dark ? '#ffffff' : '#7fa7d9';
        cx.arc(b.x, b.y, b.r, 0, 6.29); cx.fill();
      } else if (kind === 1) {                // rain
        cx.strokeStyle = dark ? '#9cc9ff' : '#4a7fc1'; cx.lineWidth = 1.2; cx.globalAlpha = .4;
        cx.moveTo(b.x, b.y); cx.lineTo(b.x - 1.5, b.y + b.r); cx.stroke();
      } else if (kind === 2) {                // petals
        cx.fillStyle = dark ? '#f9a8d4' : '#ec6fa9';
        cx.ellipse(b.x, b.y, b.r, b.r * .55, b.p, 0, 6.29); cx.fill();
      } else if (kind === 3) {                // bubbles
        cx.strokeStyle = t[6]; cx.lineWidth = 1.3; cx.globalAlpha = .4;
        cx.arc(b.x, b.y, b.r, 0, 6.29); cx.stroke();
      } else if (kind === 4) {                // stars
        cx.fillStyle = dark ? '#fff7d6' : '#d99a1e';
        cx.globalAlpha = .15 + .65 * Math.abs(Math.sin(b.p * 1.5));
        for (let k = 0; k < 8; k++) {
          const a = k * Math.PI / 4, q = k % 2 ? b.r * .6 : b.r * 2.2;
          cx.lineTo(b.x + Math.cos(a) * q, b.y + Math.sin(a) * q);
        }
        cx.fill();
      } else if (kind === 5) {                // fireflies
        cx.fillStyle = dark ? '#d9f99d' : '#b7860b';
        cx.globalAlpha = .12;
        cx.arc(b.x, b.y, b.r * 3, 0, 6.29); cx.fill();
        cx.beginPath();
        cx.globalAlpha = .3 + .5 * Math.abs(Math.sin(b.p * 2));
        cx.arc(b.x, b.y, b.r, 0, 6.29); cx.fill();
      } else if (kind === 6) {                // leaves
        cx.fillStyle = ['#d97706', '#b45309', '#c2410c', '#65a30d'][Math.floor(b.s * 10) % 4];
        const a = Math.sin(b.p) * 1.2, dx = Math.cos(a) * b.r, dy = Math.sin(a) * b.r;
        cx.moveTo(b.x - dx, b.y - dy);
        cx.quadraticCurveTo(b.x + dy, b.y - dx, b.x + dx, b.y + dy);
        cx.quadraticCurveTo(b.x - dy, b.y + dx, b.x - dx, b.y - dy);
        cx.fill();
      } else if (kind === 7) {                // hearts
        const r = b.r;
        cx.fillStyle = dark ? '#fb7185' : '#e11d48'; cx.globalAlpha = .45;
        cx.moveTo(b.x, b.y + r);
        cx.bezierCurveTo(b.x - r * 2, b.y - r * .4, b.x - r * .7, b.y - r * 1.5, b.x, b.y - r * .4);
        cx.bezierCurveTo(b.x + r * .7, b.y - r * 1.5, b.x + r * 2, b.y - r * .4, b.x, b.y + r);
        cx.fill();
      } else if (kind === 8) {                // confetti
        cx.fillStyle = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#a855f7'][Math.floor(b.s * 100) % 5];
        cx.globalAlpha = .65;
        cx.ellipse(b.x, b.y, b.r, b.r * Math.max(.12, Math.abs(Math.sin(b.p * 3)) * .5), b.p, 0, 6.29);
        cx.fill();
      } else if (kind === 10) {               // 3D snow: paas wale bade aur saaf, door wale dhundhle
        cx.fillStyle = dark ? '#ffffff' : '#6f9bd4';
        cx.globalAlpha = .2 + .4 * (b.s - .5);
        cx.arc(b.x, b.y, b.r * b.s * b.s, 0, 6.29); cx.fill();
      } else if (kind === 11) {               // diya
        const r = b.r * (.6 + b.s * .4);
        cx.fillStyle = '#f59e0b'; cx.globalAlpha = .1 + .05 * Math.sin(b.p * 9);
        cx.arc(b.x, b.y - r * .6, r * 1.8, 0, 6.29); cx.fill();
        cx.beginPath(); cx.globalAlpha = .75; cx.fillStyle = '#b45309';
        cx.ellipse(b.x, b.y, r, r * .65, 0, 0, 3.1416); cx.fill();
        cx.beginPath(); cx.fillStyle = '#fbbf24';
        const h = r * (1.2 + .2 * Math.sin(b.p * 11));
        cx.moveTo(b.x, b.y - h);
        cx.quadraticCurveTo(b.x + r * .5, b.y - r * .2, b.x, b.y - 1);
        cx.quadraticCurveTo(b.x - r * .5, b.y - r * .2, b.x, b.y - h);
        cx.fill();
      } else if (kind === 12) {               // patakhe: phatna, phailna, gayab
        const q = (b.p * .6) % 2.6, n = Math.floor(b.p * .6 / 2.6);
        if (n !== b.n) { b.n = n; b.x = rnd(W * .1, W * .9); b.y = rnd(H * .08, H * .55); }
        if (q < 1) {
          const R = b.r * (1 - (1 - q) * (1 - q));
          cx.fillStyle = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#ec4899'][(n + Math.floor(b.s * 10)) % 5];
          cx.globalAlpha = .7 * (1 - q);
          for (let k = 0; k < 16; k++) {
            const a = k * Math.PI / 8, d = R * (k % 2 ? .65 : 1);
            cx.moveTo(b.x, b.y);
            cx.arc(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d + q * q * 18, 2.2, 0, 6.29);
          }
          cx.fill();
        }
      } else if (kind === 13) {               // holi: gulaal
        const r = b.r * b.s;
        cx.fillStyle = ['#ec4899', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7'][Math.floor(b.s * 100) % 5];
        cx.globalAlpha = .16;
        cx.arc(b.x, b.y, r * 1.6, 0, 6.29); cx.fill();
        cx.beginPath(); cx.globalAlpha = .4;
        cx.arc(b.x, b.y, r * .7, 0, 6.29); cx.fill();
      } else {                                // balloons
        const col = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#ec4899'][Math.floor(b.s * 100) % 5];
        cx.fillStyle = cx.strokeStyle = col; cx.globalAlpha = .5; cx.lineWidth = 1;
        cx.ellipse(b.x, b.y, b.r, b.r * 1.25, 0, 0, 6.29); cx.fill();
        cx.beginPath();
        cx.moveTo(b.x, b.y + b.r * 1.25);
        cx.quadraticCurveTo(b.x + Math.sin(b.p * 3) * 6, b.y + b.r * 2.2, b.x, b.y + b.r * 3);
        cx.stroke();
      }
    });
    cx.globalAlpha = 1;
  }

  // off ho ya app peeche ho to animation band (battery bachti hai)
  function runFx() {
    const k = fxNow();
    if (k !== kind) {
      kind = k;
      bits = k < 0 ? [] : Array.from({ length: CFG[k][0] }, make);
    }
    if (k < 0 || document.hidden) {
      cancelAnimationFrame(raf); raf = 0;
      cx.clearRect(0, 0, W, H);
    } else if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  /* ── music: bina kisi audio file ke, browser khud bajata hai ── */
  const MU = ['Shanti', 'Bansuri', 'Piano', 'Santoor', 'Lofi', 'Baarish', 'Sitar', 'Harp', 'Ghanti', 'Jhula', 'Tabla', 'Yaman', 'Bhairav', 'Marimba', 'Samundar', 'Chidiya'];
  const MUI = ['🕉️', '🪈', '🎹', '🎶', '🎧', '🌧️', '🪕', '🎼', '🔔', '🧸', '🥁', '🌙', '🌅', '🪵', '🌊', '🐦'];
  if (!(st.mu === 'auto' || st.mu === 'off' || MU[st.mu])) st.mu = 'off';
  if (!(st.vol >= 0 && st.vol <= 1)) st.vol = .4;
  const muNow = () => st.mu === 'auto' ? dayNo() % MU.length : st.mu === 'off' ? -1 : st.mu;
  let ac = null, out = null, timer = 0, track = -1, next = 0, step = 0, tapped = false;

  function tone(f, at, len, type, vol, att) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + att);
    g.gain.exponentialRampToValueAtTime(.0001, at + len);
    o.connect(g).connect(out); o.start(at); o.stop(at + len + .05);
  }
  const hz = n => 261.63 * Math.pow(2, n / 12);          // 0 = Sa (C)
  const any = a => a[Math.floor(Math.random() * a.length)];
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
  const CHORDS = [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 5]];

  function rain(at, freq = 1400, vol = .12) {
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    src.loop = true; src.connect(f).connect(g).connect(out); src.start(at);
  }

  // har track: ek step bajao, agle step tak ke second lautao
  const PLAY = [
    at => { [-12, -5, 0].forEach(n => tone(hz(n), at, 7, 'sine', .12, 2.5)); tone(hz(any(PENTA)), at + 2, 4, 'sine', .05, 1.5); return 5; },
    at => { const len = any([.9, 1.3, 1.8]); tone(hz(any(PENTA)), at, len, 'sine', .16, .18); if (step % 6 === 0) tone(hz(-12), at, 6, 'triangle', .05, 2); return len * .9; },
    at => { const c = CHORDS[Math.floor(step / 8) % 4]; tone(hz(c[step % 4] + (step % 8 > 3 ? 12 : 0)), at, 1.8, 'triangle', .13, .01); return .42; },
    at => { const f = hz(any(PENTA) + 12); tone(f, at, .9, 'triangle', .09, .005); tone(f * 2, at, .4, 'sine', .03, .005); return any([.18, .18, .36, .54]); },
    at => { if (step % 4 === 0) CHORDS[(step / 4) % 4].forEach(n => tone(hz(n - 12), at, 3, 'sine', .07, .08)); tone(step % 2 ? 180 : 70, at, .14, 'sine', step % 2 ? .07 : .2, .005); return .75; },
    at => { if (step === 0) rain(at); return 1; },
    at => { const f = hz(any(PENTA)); tone(f, at, 1.4, 'sawtooth', .05, .005); tone(f * 1.006, at, 1.2, 'triangle', .07, .005); if (step % 8 === 0) tone(hz(-12), at, 4, 'sawtooth', .025, .5); return any([.3, .3, .6]); },   // Sitar
    at => { const c = CHORDS[Math.floor(step / 6) % 4], i = step % 6; tone(hz(c[[0, 1, 2, 3, 2, 1][i]]), at, 2.2, 'sine', .14, .01); return .3; },   // Harp
    at => { const f = hz(any([0, 7, 12])); [1, 2.76, 5.4].forEach((m, i) => tone(f * m, at, 4 - i, 'sine', .11 / (i + 1), .005)); return any([2, 3, 4]); },   // Ghanti
    at => { tone(hz([0, 4, 7, 4, 9, 7, 4, 2][step % 8] + 24), at, 1.2, 'sine', .08, .005); return .45; },   // Jhula
    at => { const b = step % 8, low = b === 0 || b === 3 || b === 4; tone(low ? 98 : 392, at, low ? .35 : .12, 'sine', low ? .22 : .1, .004); if (b % 4 === 2) tone(784, at + .15, .08, 'triangle', .05, .002); return .3; },   // Tabla
    at => { tone(hz(any([-1, 2, 4, 6, 7, 9, 11, 12])), at, 2, 'sine', .14, .25); if (step % 5 === 0) { tone(hz(-12), at, 7, 'sine', .08, 2); tone(hz(-5), at, 7, 'sine', .05, 2); } return 1.5; },   // Yaman
    at => { tone(hz(any([0, 1, 4, 5, 7, 8, 11, 12])), at, 2.4, 'triangle', .11, .4); if (step % 4 === 0) tone(hz(-12), at, 8, 'sine', .11, 2.5); return 1.9; },   // Bhairav
    at => { const f = hz([0, 7, 4, 9, 2, 7, 12, 4][step % 8]); tone(f, at, .5, 'sine', .18, .004); tone(f * 4, at, .09, 'sine', .04, .002); return .27; },   // Marimba
    at => { if (step === 0) rain(at, 500, .28); tone(hz(any(PENTA) - 12), at, 6, 'sine', .04, 3); return 4; },   // Samundar
    at => { const f = any([2200, 2600, 3100]); for (let i = 0; i < any([2, 3, 4]); i++) tone(f * (1 + i * .08), at + i * .11, .09, 'sine', .06, .01); return any([.7, 1.2, 2]); }   // Chidiya
  ];

  function stopMu() {
    clearInterval(timer); timer = 0; track = -1;
    if (out) { out.disconnect(); out = null; }
    if (ac) ac.suspend();
  }
  // mic sun raha ho to music dheema, taaki bola hua saaf sunai de
  const level = () => st.vol * (document.querySelector('#micBtn.live,.gp-mic.live') ? .12 : 1);
  function tick() {
    const sc = document.getElementById('scannerOverlay');
    if (sc && sc.classList.contains('open')) { if (ac.state === 'running') ac.suspend(); return; }   // scan ke time chup
    if (ac.state === 'suspended') ac.resume();
    if (muNow() !== track) return runMu();
    out.gain.setTargetAtTime(level(), ac.currentTime, .1);
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .6) { next += PLAY[track](next); step++; }
  }
  // admin iframe me nahi bajta (bahar wala page bajata hai), warna do baar sunai dega
  function runMu() {
    const k = muNow(), AC = window.AudioContext || window.webkitAudioContext;
    if (k < 0 || !tapped || document.hidden || window.top !== window || !AC) return stopMu();
    if (!ac) ac = new AC();
    if (k !== track) {
      stopMu();
      track = k; step = 0; next = 0;
      out = ac.createGain(); out.gain.value = level(); out.connect(ac.destination);
      ac.resume();
      timer = setInterval(tick, 200);
      tick();
    }
  }
  // ── voice command: mic-addon se window.siMusicCmd(text) bulao; true = command music ka tha
  const MU_HI = ['शांति', 'बांसुरी', 'पियानो', 'संतूर', 'लोफी', 'बारिश', 'सितार', 'हार्प', 'घंटी', 'झूला', 'तबला', 'यमन', 'भैरव', 'मरिम्बा', 'समंदर', 'चिड़िया'];
  const set = x => new Set(x.split(' '));
  const V = {
    music: set('music musik gaana gana gaane song songs dhun sangeet म्यूजिक म्यूज़िक गाना गाने धुन संगीत'),
    play: set('bajao baja bajado chalao chalado lagao lagado play बजाओ बजा चलाओ लगाओ'),
    vol: set('volume awaaz awaz aawaz आवाज आवाज़ वॉल्यूम'),
    off: set('band bandh off stop roko बंद रोको'),
    on: set('chalu on shuru start चालू शुरू'),
    auto: set('auto oto ऑटो'),
    next: set('next agla agli badlo badal change dusra naya अगला बदलो'),
    prev: set('previous pichla pichhla pichli पिछला'),
    up: set('badhao badha tez zyada up बढ़ाओ बढ़ा तेज'),
    down: set('kam dheere dheema down कम धीरे धीमा'),
    fill: set('karo kar kardo do de ko ki ka wala wali please plz bhai zara thoda the करो कर दो थोड़ा')
  };
  const ALT = { bansoori: 1, baansuri: 1, flute: 1, barish: 5, baarish: 5, sitaar: 6, ghanta: 8, jhoola: 9, tabala: 10, samundar: 14, samudra: 14, ocean: 14, chidiya: 15, birds: 15 };
  MU.forEach((n, i) => { ALT[n.toLowerCase()] = i; ALT[MU_HI[i]] = i; });
  window.siMusicCmd = text => {
    const words = String(text || '').toLowerCase().replace(/[.?!,।]/g, ' ').split(/\s+/).filter(Boolean);
    // ek bhi anjaan shabd ho to command nahi (item search na ruke)
    if (!words.every(w => w in ALT || Object.values(V).some(s => s.has(w)))) return false;
    const has = g => words.some(w => V[g].has(w));
    const name = words.find(w => w in ALT), k = name ? ALT[name] : -1;
    const music = has('music'), vol = has('vol');
    if (!(music || vol || (k >= 0 && has('play')))) return false;
    if (vol) {
      if (has('up')) st.vol = Math.min(1, st.vol + .2);
      else if (has('down')) st.vol = Math.max(0, st.vol - .2);
      else return false;
    }
    else if (has('off')) st.mu = 'off';
    else if (has('auto')) st.mu = 'auto';
    else if (k >= 0) st.mu = k;
    else if (has('next')) st.mu = (muNow() + 1) % MU.length;
    else if (has('prev')) st.mu = (Math.max(muNow(), 0) + MU.length - 1) % MU.length;
    else if (has('play') || has('on')) { if (st.mu === 'off') st.mu = 0; }
    else return false;
    tapped = true;
    if (out) out.gain.value = level();
    save(); runMu();
    if (typeof showToast === 'function') showToast(vol ? 'Volume ' + Math.round(st.vol * 100) + '%' : st.mu === 'off' ? 'Music band' : 'Music ' + MU[muNow()], 'blue');
    const p = document.getElementById('thPop');
    if (p && p.classList.contains('on')) draw();
    return true;
  };

  // browser bina tap ke awaaz nahi chalne deta
  ['click', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (!tapped) { tapped = true; runMu(); } }, true));

  const css = document.createElement('style');
  css.textContent = `
#meChip{cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none}
#meChip::after{content:'▾';font-size:10px}
@media(max-width:400px){#meChip:not(.hide){display:flex!important;padding:3px 6px 3px 3px}#meN{display:none}}
#thFx{position:fixed;inset:0;width:100%;height:100%;z-index:7999;pointer-events:none}
.th-h{font:700 12.5px 'Inter',sans-serif;margin:12px 0 7px}
#thBack{position:fixed;inset:0;z-index:8000;display:none;touch-action:none}
#thPop{position:fixed;z-index:8001;display:none;width:min(340px,calc(100vw - 20px));overflow-y:auto;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:14px;box-shadow:0 16px 44px rgba(0,0,0,.28);padding:12px}
#thBack.on,#thPop.on{display:block}
.th-seg{display:grid;grid-template-columns:1fr 1fr;background:var(--surface2);border-radius:12px;padding:3px;margin-bottom:10px}
.th-seg button{height:38px;border:0;border-radius:9px;background:none;color:var(--muted);font:700 12.5px 'Inter',sans-serif;cursor:pointer}
.th-seg button.on{background:var(--accent);color:#fff}
.th-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}
.th-sw{border:2px solid var(--border);border-radius:12px;background:none;color:var(--text);padding:4px;font:600 11px 'Inter',sans-serif;cursor:pointer}
.th-sw.on{border-color:var(--accent)}
.th-pv{display:block;height:36px;border-radius:7px;margin-bottom:4px}
.th-vol{width:100%;margin-top:9px;accent-color:var(--accent)}
.th-note{font-size:11.5px;color:var(--muted);line-height:1.5;margin-top:9px}

/* fixed blue shades ko theme ke rang par lao */
.btn-primary,.btn-dl{box-shadow:0 4px 14px color-mix(in srgb,var(--accent) 28%,transparent)}
.btn-primary:active{background:color-mix(in srgb,var(--accent) 80%,#000)}
.logo-badge{box-shadow:0 4px 10px color-mix(in srgb,var(--accent) 30%,transparent)}
#searchBox:focus{box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 15%,transparent)}
mark{background:color-mix(in srgb,var(--accent) 18%,transparent)}

/* sirf dark themes */
:where(html.th-dark) button,:where(html.th-dark) input,:where(html.th-dark) select,:where(html.th-dark) textarea{color:var(--text)}
html.th-dark{color-scheme:dark}
html.th-dark .sa-row.unset,html.th-dark .sw-row:not(:has(input:checked)){background:var(--surface2)}
html.th-dark .sa-chip.off{background:var(--surface2)}
html.th-dark .sa-f3 input{background:var(--surface);color:var(--text)}
html.th-dark .item-header,html.th-dark .sx-loc,html.th-dark .info-box.green{border-color:rgba(16,185,129,.45)}
html.th-dark .item-header>div:nth-of-type(2){background:rgba(16,185,129,.45)!important}
html.th-dark .info-box.red,html.th-dark .info-box.ds{border-color:rgba(239,68,68,.45)}
html.th-dark .info-box.de{border-color:rgba(59,130,246,.45)}

/* Kaanch: saaf transparent card, blur nahi (mobile par halka) */
html.th-glass body{background:radial-gradient(circle at 90% 12%,rgba(255,138,184,.55) 0 80px,transparent 150px),radial-gradient(circle at 0 55%,rgba(255,201,77,.55) 0 90px,transparent 170px),radial-gradient(circle at 85% 92%,rgba(79,220,196,.55) 0 100px,transparent 180px),linear-gradient(160deg,#e4f2ff,#d3e6ff) fixed!important}
html.th-glass .app-shell{background:transparent!important}
html.th-glass :is(.item-card,.info-box,.form-card,.lg-card,.notif-row){background:rgba(255,255,255,.28)!important;border-color:#fff!important;box-shadow:inset 0 0 12px rgba(255,255,255,.8),0 4px 12px rgba(20,50,110,.14)}

/* Aurora: pehla wala demo, gehra rang + dhundhla kaanch */
html.th-aurora body{background:radial-gradient(circle at 90% 8%,#ff5fa2 0 70px,transparent 72px),radial-gradient(circle at 0 48%,#ffb02e 0 65px,transparent 67px),radial-gradient(circle at 85% 92%,#2ee6d0 0 80px,transparent 82px),linear-gradient(150deg,#1b2a6b,#6a2c91 55%,#0b7f8c) fixed!important}
html.th-aurora .app-shell{background:transparent!important}
html.th-aurora :is(.item-card,.info-box,.form-card,.lg-card,.notif-row){background:rgba(255,255,255,.14)!important;border-color:rgba(255,255,255,.45)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 8px 24px rgba(0,0,0,.25)}
html.th-aurora :is(.item-card,.info-box,.form-card,.lg-card){-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}

/* login page */
html.th-login :is(.field-group input,.pw-wrap input,.modal-card,.mbtn-cancel){background:var(--surface);color:var(--text)}
html.th-login .field-group .icon{background:var(--surface2)}
html.th-login .mbtn-cancel:hover{background:var(--surface2)}
html.th-login input:-webkit-autofill{-webkit-box-shadow:0 0 0 1000px var(--surface) inset!important}
html.th-login #fpSpin circle{stroke:var(--primary)}
html.th-login.th-dark :is(.forgot-lnk,.create-acc-lnk,.eye-btn:hover){color:color-mix(in srgb,var(--accent) 45%,var(--text))}
html.th-login.th-glass .login-card{background:rgba(255,255,255,.35);border-color:#fff}
html.th-login.th-aurora .login-card{background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.45);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
html.th-login:is(.th-glass,.th-aurora) .bio-screen{background:transparent}
html.th-login.th-3d .login-btn{box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 3px 0 color-mix(in srgb,var(--accent) 45%,#000),0 6px 12px rgba(0,0,0,.2)}

/* admin page */
html.th-admin.th-dark :is(.seg-track,.dirty,.warn){background:var(--surface2)}
html.th-admin.th-dark .sw i,html.th-admin.th-dark .rsw:not([aria-checked="true"]){background:var(--border)}
html.th-admin.th-glass :is(.app-shell>header,.card,.foot-card){background:rgba(255,255,255,.28);border-color:#fff}
html.th-admin.th-aurora :is(.app-shell>header,.card,.foot-card){background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.45)}
html.th-admin.th-3d :is(.app-shell>header,.card,.foot-card){box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 2px 0 var(--border),0 10px 22px color-mix(in srgb,var(--accent) 16%,rgba(0,0,0,.14))}

html.th-admin.th-aurora .app-shell .out{background:rgba(255,255,255,.92)}

html.th-admin.th-aurora .app-shell :is(.chips button[aria-pressed="true"],.rrole button[aria-pressed="true"] b,.pill.admin,.tg-chev){color:#fff}
html.th-admin.th-aurora .app-shell :is(.chips button,.rrole button)[aria-pressed="true"]{border-color:#fff}

/* 3D themes */
html.th-3d body{background-image:radial-gradient(120% 60% at 50% 0,color-mix(in srgb,var(--accent) 16%,transparent),transparent 70%)}
html.th-3d :is(.btn,.btn-primary,.btn-dl,.bn-ib,.ph-b){box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 3px 0 color-mix(in srgb,var(--accent) 45%,#000),0 6px 12px rgba(0,0,0,.2);transition:translate .08s,box-shadow .08s}
html.th-3d :is(.btn,.btn-primary,.btn-dl,.bn-ib,.ph-b):active{translate:0 3px;box-shadow:inset 0 2px 4px rgba(0,0,0,.25),0 0 0 transparent}
html.th-3d :is(.item-card,.info-box,.form-card,.lg-card,.gp-it){box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 2px 0 var(--border),0 10px 22px color-mix(in srgb,var(--accent) 16%,rgba(0,0,0,.14))}
/* list ki row me andar wali shadow: halki aur scroll me atakti nahi */
html.th-3d :is(.notif-row,.dd-item){box-shadow:inset 0 1px 0 rgba(255,255,255,.14),inset 0 -3px 0 color-mix(in srgb,var(--accent) 22%,var(--border))}
html.th-3d .notif-tab.active{box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 3px 0 color-mix(in srgb,var(--accent) 45%,#000),0 6px 10px rgba(0,0,0,.18)}
html.th-3d .logo-badge{box-shadow:inset 0 2px 0 rgba(255,255,255,.35),inset 0 -3px 0 rgba(0,0,0,.25),0 5px 10px color-mix(in srgb,var(--accent) 40%,transparent)}
html.th-3d #searchBox{box-shadow:inset 0 3px 6px rgba(0,0,0,.14),0 1px 0 rgba(255,255,255,.2)}
html.th-3d #searchBox:focus{box-shadow:inset 0 3px 6px rgba(0,0,0,.14),0 0 0 3px color-mix(in srgb,var(--accent) 22%,transparent)}
html.th-3d #thPop{box-shadow:0 3px 0 var(--border),0 22px 50px rgba(0,0,0,.4)}
.th-pv.p3d{position:relative;box-shadow:inset 0 2px 0 rgba(255,255,255,.35),inset 0 -4px 0 rgba(0,0,0,.28),0 3px 6px rgba(0,0,0,.25)}
.th-pv.p3d::after{content:'3D';position:absolute;right:3px;bottom:5px;font:800 9px 'Inter',sans-serif;color:#fff;background:rgba(0,0,0,.55);border-radius:4px;padding:0 3px}
`;
  document.head.appendChild(css);

  document.body.appendChild(cv);
  size();
  document.body.insertAdjacentHTML('beforeend', '<div id="thBack"></div><div id="thPop" role="dialog" aria-label="Theme"></div>');
  const back = document.getElementById('thBack'), pop = document.getElementById('thPop');
  let shown = -1;

  function apply() {
    const i = current(), t = T[i], dark = !!t[1], root = document.documentElement;
    KEYS.forEach((k, n) => root.style.setProperty('--' + k, t[n + 2]));
    root.style.setProperty('--green', dark ? '#10b981' : '#059669');
    root.style.setProperty('--red', dark ? '#ef4444' : '#dc2626');
    root.style.setProperty('--amber', dark ? '#d97706' : '#b45309');
    if (login) {                                  // login page ke variable naam alag hain
      root.classList.add('th-login');
      const map = { card: t[3], primary: t[6], 'primary-dark': `color-mix(in srgb,${t[6]} 80%,#000)`,
        danger: dark ? '#ef4444' : '#dc2626', success: dark ? '#10b981' : '#059669' };
      Object.entries(map).forEach(([k, v]) => root.style.setProperty('--' + k, v));
    }
    root.classList.toggle('th-admin', !!document.getElementById('footCard'));
    root.classList.toggle('th-dark', dark);
    root.classList.toggle('th-3d', !!t[10]);
    root.classList.toggle('th-glass', t[11] === 1);
    root.classList.toggle('th-aurora', t[11] === 2);
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = t[6];
    shown = i;
    runFx();
    runMu();
  }

  function draw() {
    const i = current();
    pop.innerHTML =
      `<div class="th-seg"><button type="button" data-m="0" class="${st.auto ? '' : 'on'}">🎨 Manual</button><button type="button" data-m="1" class="${st.auto ? 'on' : ''}">🔄 Auto (daily)</button></div>
      <div class="th-grid">${T.map((t, k) => `<button type="button" class="th-sw${k === i ? ' on' : ''}" data-i="${k}" aria-pressed="${k === i}"><span class="th-pv${t[10] ? ' p3d' : ''}" style="background:linear-gradient(180deg,${t[6]} 0 30%,${t[2]} 30% 65%,${t[3]} 65%)"></span>${t[0]}</button>`).join('')}</div>
      <div class="th-h">Effect</div>
      <div class="th-grid">${[['off', '🚫', 'Off'], ['auto', '🔄', 'Auto']].concat(FX.map((n, k) => [k, FXI[k], n])).map(f => `<button type="button" class="th-sw${st.fx === f[0] ? ' on' : ''}" data-fx="${f[0]}" aria-pressed="${st.fx === f[0]}">${f[1]}<br>${f[2]}</button>`).join('')}</div>
      ${st.fx === 'auto' ? `<p class="th-note">Aaj ka effect: <b>${FX[fxNow()]}</b> · Kal: <b>${FX[(fxNow() + 1) % FX.length]}</b></p>` : ''}
      <div class="th-h">Music</div>
      <div class="th-grid">${[['off', '🔇', 'Off'], ['auto', '🔄', 'Auto']].concat(MU.map((n, k) => [k, MUI[k], n])).map(f => `<button type="button" class="th-sw${st.mu === f[0] ? ' on' : ''}" data-mu="${f[0]}" aria-pressed="${st.mu === f[0]}">${f[1]}<br>${f[2]}</button>`).join('')}</div>
      <input type="range" class="th-vol" min="0" max="1" step="0.05" value="${st.vol}" aria-label="Music volume">
      ${st.mu === 'auto' ? `<p class="th-note">Aaj ka music: <b>${MU[muNow()]}</b> · Kal: <b>${MU[(muNow() + 1) % MU.length]}</b></p>` : ''}
      <p class="th-note">${st.auto ? `Aaj: <b>${T[i][0]}</b> · Kal: <b>${T[(i + 1) % T.length][0]}</b>` : 'Chuna hua theme hi rahega.'}</p>`;
  }

  function place() {
    const r = chip.getBoundingClientRect(), s = document.querySelector('.app-shell').getBoundingClientRect();
    const top = Math.max(10, r.bottom + 8);
    pop.style.top = top + 'px';
    pop.style.right = Math.max(10, window.innerWidth - s.right) + 'px';
    pop.style.maxHeight = (window.innerHeight - top - 10) + 'px';
  }

  const close = () => { back.classList.remove('on'); pop.classList.remove('on'); chip?.setAttribute('aria-expanded', 'false'); };
  const open = () => { draw(); place(); back.classList.add('on'); pop.classList.add('on'); chip.setAttribute('aria-expanded', 'true'); };
  const toggle = () => pop.classList.contains('on') ? close() : open();

  if (chip) {
    chip.setAttribute('role', 'button');
    chip.setAttribute('tabindex', '0');
    chip.setAttribute('aria-label', 'Theme badlo');
    chip.addEventListener('click', toggle);
    chip.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  }
  back.addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  window.addEventListener('resize', () => { size(); if (pop.classList.contains('on')) place(); });

  pop.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.fx !== undefined) st.fx = /^\d+$/.test(b.dataset.fx) ? +b.dataset.fx : b.dataset.fx;
    else if (b.dataset.mu !== undefined) { tapped = true; st.mu = /^\d+$/.test(b.dataset.mu) ? +b.dataset.mu : b.dataset.mu; }
    else if (b.dataset.i !== undefined) Object.assign(st, { auto: false, pick: +b.dataset.i });
    else {
      const auto = b.dataset.m === '1';
      if (!auto && st.auto) st.pick = current();
      st.auto = auto;
    }
    save(); apply(); draw();
  });

  pop.addEventListener('input', e => {
    if (!e.target.classList.contains('th-vol')) return;
    st.vol = +e.target.value;
    if (out) out.gain.value = level();
    save();
  });

  // auto mode: raat 12 ke baad ya app dobara kholne par naya theme
  const check = () => { if (current() !== shown || fxNow() !== kind) { apply(); if (pop.classList.contains('on')) draw(); } };
  setInterval(check, 60000);
  // admin (iframe) ya dusre tab me theme badle to yahan bhi turant lage
  window.addEventListener('storage', e => {
    if (e.key !== SKEY) return;
    try { Object.assign(st, JSON.parse(e.newValue) || {}); } catch (err) { return; }
    apply();
    if (pop.classList.contains('on')) draw();
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); runFx(); runMu(); });

  apply();
})();
