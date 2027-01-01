/* theme-addon.js : 24 themes (7 3D, 1 Kaanch, 1 Aurora), Manual + Auto (daily), 14 effects (Off / Auto). Naam wale chip par tap karo. */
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
    ['Kaanch',   0, '#eef7ff', '#ffffff', '#e8f3ff', '#ffffff', '#1d4ed8', '#0e7490', '#06183a', '#3f567a', 0, 1],
    // naye 3D (list ke aakhir me, taaki purani pasand na badle)
    ['Lava',     1, '#160b08', '#26130e', '#351b13', '#5c2f20', '#d9480f', '#c2255c', '#fff0e8', '#cfa99a', 1],
    ['Mint',     0, '#e8faf3', '#ffffff', '#e2f6ed', '#b5e3cf', '#047857', '#0369a1', '#0c2b20', '#466b5c', 1],
    ['Galaxy',   1, '#0d0821', '#1a1138', '#25194c', '#43307d', '#7c4dff', '#c026d3', '#f1ecff', '#b3a6d9', 1]
  ];

  const SKEY = 'siTheme';
  let st = { auto: false, pick: 0 };
  try { Object.assign(st, JSON.parse(localStorage.getItem(SKEY)) || {}); } catch (e) {}
  if (!T[st.pick]) st.pick = 0;
  const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(st)); } catch (e) {} };

  const dayNo = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
  const current = () => {
    const base = st.auto ? dayNo() % T.length : st.pick;
    if (!st.dn) return base;
    const h = new Date().getHours();
    return h >= 18 || h < 6 ? 6 : T[base][1] ? 0 : base;   // raat: Midnight, din: halka theme
  };

  /* ── effects: theme se alag setting ── */
  const FX = ['Snow', 'Rain', 'Petals', 'Bubbles', 'Stars', 'Fireflies', 'Leaves', 'Hearts', 'Confetti', 'Balloons', 'Blizzard', 'Diya', 'Fireworks', 'Holi'];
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
  const MU = ['Shanti', 'Bansuri', 'Piano', 'Santoor', 'Lofi', 'Baarish', 'Sitar', 'Harp', 'Ghanti', 'Jhula', 'Tabla', 'Yaman', 'Bhairav', 'Marimba', 'Samundar', 'Chidiya', 'Veena', 'Jaltarang'];
  const MUI = ['🕉️', '🪈', '🎹', '🎶', '🎧', '🌧️', '🪕', '🎼', '🔔', '🧸', '🥁', '🌙', '🌅', '🪵', '🌊', '🐦', '🪷', '💧'];
  if (!(st.mu === 'auto' || st.mu === 'off' || MU[st.mu])) st.mu = 'off';
  if (!(st.vol >= 0 && st.vol <= 1)) st.vol = .4;
  const muNow = () => st.mu === 'auto' ? dayNo() % MU.length : st.mu === 'off' ? -1 : st.mu;
  let ac = null, out = null, timer = 0, track = -1, next = 0, step = 0, tapped = false;

  /* ── saaz: goonj (reverb), pad, bass, taal ── */
  let bus = null, noiseBuf = null, nodes = [], loops = [];
  const hz = n => 261.63 * Math.pow(2, n / 12);          // 0 = Sa (C)
  const any = a => a[Math.floor(Math.random() * a.length)];

  function env(at, len, vol, att, pan, dest) {
    const g = ac.createGain();
    g.gain.setValueAtTime(.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + att);
    g.gain.exponentialRampToValueAtTime(.0001, at + len);
    if (pan && ac.createStereoPanner) {
      const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(dest || bus);
    } else g.connect(dest || bus);
    return g;
  }
  function osc(f, at, len, type, to, detune) {
    const o = ac.createOscillator();
    o.type = type; o.frequency.value = f; o.detune.value = detune || 0;
    o.connect(to); o.start(at); o.stop(at + len + .05);
    return o;
  }
  const tone = (f, at, len, type, vol, att, pan) => osc(f, at, len, type, env(at, len, vol, att, pan));
  function filter(type, freq, dest) {
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.connect(dest); return f;
  }
  // taar wala saaz: shuru me chamak, phir naram
  function pluck(n, at, len, vol, pan, bright = 6) {
    const f = hz(n), lp = filter('lowpass', f * bright, env(at, len, vol, .006, pan));
    lp.frequency.setValueAtTime(f * bright, at);
    lp.frequency.exponentialRampToValueAtTime(f * 1.5, at + len * .6);
    osc(f, at, len, 'sawtooth', lp); osc(f, at, len, 'triangle', lp, 5);
  }
  function flute(n, at, len, vol, pan) {
    const f = hz(n), g = env(at, len, vol, Math.min(.12, len / 3), pan);
    const o = osc(f, at, len, 'sine', g), l = ac.createOscillator(), d = ac.createGain();
    l.frequency.value = 5; d.gain.setValueAtTime(0, at); d.gain.linearRampToValueAtTime(f * .008, at + len * .6);
    l.connect(d).connect(o.frequency); l.start(at); l.stop(at + len + .05);
    tone(f * 2, at, len * .8, 'sine', vol * .12, .1, pan);
  }
  function piano(n, at, len, vol, pan) {
    const f = hz(n);
    [[1, 1, 'triangle'], [2, .3, 'sine'], [3, .1, 'sine']].forEach(([m, v, t]) => tone(f * m, at, len / m, t, vol * v, .005, pan));
  }
  function bell(n, at, len, vol, pan) {
    [1, 2.76, 5.4].forEach((m, i) => tone(hz(n) * m, at, len / (i + 1), 'sine', vol / (i * 2 + 1), .004, pan));
  }
  function pad(chord, at, len, vol = .022) {
    const lp = filter('lowpass', 900, env(at, len + .6, vol, len * .35));
    chord.forEach(n => [-7, 7].forEach(d => osc(hz(n), at, len + .6, 'sawtooth', lp, d)));
  }
  const bass = (n, at, len, vol = .16) => { tone(hz(n - 24), at, len, 'sine', vol, .02); tone(hz(n - 12), at, len * .6, 'triangle', vol * .2, .02); };
  // tanpura: Pa, Sa, Sa, neeche wala Sa
  const drone = (step, at, gap) => pluck([-5, 0, 0, -12][step % 4], at, gap * 3.5, .05, step % 2 ? .3 : -.3, 9);

  function noise() {
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ac.createBufferSource(); s.buffer = noiseBuf; return s;
  }
  function hit(at, len, type, freq, vol, att = .002) {
    const s = noise(); s.connect(filter(type, freq, env(at, len, vol, att))); s.start(at, Math.random()); s.stop(at + len + .05);
  }
  function drum(at, from, to, len, vol) {
    const o = tone(from, at, len, 'sine', vol, .003);
    o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + len * .7);
  }
  const kick = at => drum(at, 130, 45, .3, .28);
  const hat = (at, v = .035) => hit(at, .05, 'highpass', 7000, v);
  const snare = at => hit(at, .16, 'bandpass', 1800, .09);
  const dha = at => { drum(at, 150, 90, .35, .2); drum(at, 420, 390, .12, .08); };
  const na = at => { drum(at, 400, 380, .16, .11); hit(at, .03, 'highpass', 3000, .03); };
  // lagatar chalne wali awaaz (baarish, samundar)
  function wash(at, freq, vol, swell) {
    const s = noise(), g = ac.createGain();
    s.loop = true; g.gain.value = vol; s.connect(filter('lowpass', freq, g)); g.connect(bus); s.start(at); loops.push(s);
    if (swell) {
      const l = ac.createOscillator(), d = ac.createGain();
      l.frequency.value = swell; d.gain.value = vol * .8; l.connect(d).connect(g.gain); l.start(at); loops.push(l);
    }
  }

  /* ── apni banayi dhunein ('.' = rukna) ── */
  const tune = x => x.split(' ').map(n => n === '.' ? null : +n);
  const M = {
    flute: tune('7 . 9 12 . . 9 7 4 . . . 2 4 7 . 9 . 7 4 2 . 0 . . . . . 4 7 9 . 12 14 12 . 9 . . . 7 9 7 4 2 . 4 . 0 . . . . .'),
    piano: tune('16 . 19 . 23 21 19 . 16 . 12 . 14 16 . . 17 . 16 . 14 12 11 . 12 . . . 7 . . .'),
    santoor: tune('12 14 16 19 16 14 12 9 12 . 16 19 21 19 16 . 14 16 19 21 24 21 19 16 14 . 12 . 9 12 . .'),
    lofi: tune('. . 12 . 16 . 14 . . . 11 . 9 . . . . . 12 . 14 . 16 19 . . 16 . 14 . . .'),
    sitar: tune('0 2 4 7 . 9 7 4 7 . 9 12 11 9 7 . 4 7 4 2 0 . -1 0 2 4 2 . 0 . . .'),
    jhula: tune('12 . 16 19 . 16 17 . 14 . . . 11 . 14 17 . 14 16 . 12 . . .'),
    tabla: tune('0 . . 7 . . 9 7 4 . 2 . 0 . . .'),
    yaman: tune('-1 2 4 . 6 . 4 2 4 6 9 . 11 . 9 . 6 7 6 4 2 . 4 . -1 . 2 . 0 . . .'),
    bhairav: tune('0 . 1 . 4 . . 5 7 . 8 . 7 . 5 4 . . 5 4 1 . . . 0 . . . . . . .'),
    marimba: tune('12 19 16 19 12 19 16 19 14 21 17 21 14 21 17 21 11 19 14 19 11 19 14 19 12 19 16 24 19 16 12 .'),
    veena: tune('0 . 4 7 . 9 7 . 12 . 9 7 4 . 2 . 4 7 4 2 0 . . . -5 . -3 . 0 . . .'),
    jaltarang: tune('12 16 19 . 21 19 16 . 14 17 21 . 19 . 16 . 12 . 14 16 19 . 24 . 21 19 16 14 12 . . .')
  };
  // 4 chord ke set, har track ka mood alag
  const CH = {
    soft: [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 5]],
    pop: [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0]],
    lofi: [[2, 5, 9, 12], [-5, -1, 2, 5], [0, 4, 7, 11], [-3, 0, 4, 7]]
  };
  const chordAt = (set, step, per) => set[Math.floor(step / per) % set.length];
  const play = (mel, step, fn) => { const n = mel[step % mel.length]; if (n !== null) fn(n); };

  // har track: ek step bajao, agle step tak ke second lautao
  const PLAY = [
    at => { const c = chordAt(CH.soft, step, 2); pad(c, at, 4, .03); bass(c[0], at, 4, .1); if (step % 2) bell(c[2] + 12, at + 1.5, 4, .05, .4); return 4; },   // Shanti
    at => { if (step % 2 === 0) drone(step / 2, at, .7); play(M.flute, step, n => flute(n, at, .75, .15)); if (step % 16 === 0) pad([0, 7, 12], at, 6); return .36; },   // Bansuri
    at => { const c = chordAt(CH.soft, step, 8); piano(c[[0, 1, 2, 3, 2, 1, 2, 1][step % 8]] - 12, at, 1.4, .09, -.3); play(M.piano, step, n => piano(n, at, 1.8, .13, .25)); if (step % 8 === 0) { bass(c[0], at, 2.4, .1); pad(c, at, 2.6, .012); } return .32; },   // Piano
    at => { play(M.santoor, step, n => { pluck(n, at, 1.1, .08, .2, 10); pluck(n, at + .09, .7, .035, -.2, 10); }); if (step % 4 === 0) drone(step / 4, at, .6); if (step % 8 === 4) dha(at); if (step % 8 === 0) na(at); return .22; },   // Santoor
    at => { const c = chordAt(CH.lofi, step, 8), b = step % 8; if (b === 0) { pad(c, at, 2.8, .028); c.forEach((n, i) => piano(n, at + i * .025, 2, .05)); bass(c[0], at, 1.2); } if (b === 5) bass(c[0], at, .5); if (b === 0 || b === 5) kick(at); if (b === 2 || b === 6) snare(at); hat(at + (step % 2 ? .05 : 0), step % 2 ? .02 : .035); play(M.lofi, step, n => piano(n, at, 1, .07, .3)); return .36; },   // Lofi
    at => { if (step === 0) wash(at, 1800, .11); hit(at + Math.random() * .2, .04, 'bandpass', any([2500, 3500, 4500]), .06); const c = chordAt(CH.soft, step / 16 | 0, 1); if (step % 16 === 0) pad(c, at, 4.5, .018); if (step % 5 === 0) piano(any(c) + 12, at, 3, .08, any([-.4, .4])); return .28; },   // Baarish
    at => { if (step % 2 === 0) drone(step / 2, at, .6); play(M.sitar, step, n => { pluck(n, at, 1.3, .11, 0, 12); pluck(n + 12, at, .5, .025, .3, 8); }); if (step % 8 === 0) dha(at); if (step % 8 === 4) na(at); return .28; },   // Sitar
    at => { const c = chordAt(CH.pop, step, 8), i = step % 8; pluck([c[0], c[1], c[2], c[0] + 12, c[1] + 12, c[2] + 12, c[1] + 12, c[2]][i], at, 2.2, .08, (i - 3.5) / 7, 4); if (i === 0) { pad(c, at, 2, .014); bass(c[0], at, 2, .09); } return .24; },   // Harp
    at => { const c = chordAt(CH.soft, step, 4); bell(any(c) + 12, at, 3.5, .09, any([-.5, 0, .5])); if (step % 4 === 0) { pad(c, at, 6, .02); bell(0, at, 6, .07); } return any([.8, 1.2, 1.6]); },   // Ghanti
    at => { const c = chordAt(CH.pop, step, 6); play(M.jhula, step, n => bell(n, at, 1.6, .08)); if (step % 6 === 0) { bass(c[0], at, 1.4, .11); pad(c, at, 2.2, .016); } else if (step % 2 === 0) piano(c[1], at, .9, .05); return .38; },   // Jhula
    at => { const b = step % 16; [dha, dha, na, na, dha, na, null, na, na, na, na, na, dha, na, dha, na][b]?.(at); if (b === 14) na(at + .11); play(M.tabla, step, n => pluck(n + 12, at, .9, .05, .25, 7)); if (step % 8 === 0) drone(step / 8, at, 1); return .22; },   // Tabla
    at => { if (step % 2 === 0) drone(step / 2, at, .9); play(M.yaman, step, n => flute(n, at, 1.1, .13)); if (step % 16 === 0) pad([0, 4, 7, 11], at, 7, .014); return .5; },   // Yaman
    at => { if (step % 2 === 0) drone(step / 2, at, 1.1); play(M.bhairav, step, n => flute(n, at, 1.5, .13)); if (step % 16 === 0) { pad([0, 7], at, 9, .025); bell(12, at, 6, .05); } return .6; },   // Bhairav
    at => { const c = chordAt([[0, 4, 7], [2, 5, 9], [-5, -1, 2], [0, 4, 7]], step, 8); play(M.marimba, step, n => { tone(hz(n), at, .45, 'sine', .15, .004, -.2); tone(hz(n) * 4, at, .08, 'sine', .035, .002); }); if (step % 4 === 0) { bass(c[0], at, .5); kick(at); } if (step % 4 === 2) snare(at); hat(at, .02); return .21; },   // Marimba
    at => { if (step === 0) wash(at, 650, .2, .11); const c = chordAt(CH.soft, step, 2); pad(c, at, 5, .016); if (step % 2) flute(any(c) + 12, at + 1, 2.5, .06, .4); return 5; },   // Samundar
    at => { if (step === 0) wash(at, 500, .025, .07); const f = any([2200, 2600, 3100]), p = any([-.7, -.2, .3, .7]); for (let i = 0; i < any([2, 3, 4]); i++) { const o = tone(f, at + i * .12, .1, 'sine', .05, .01, p); o.frequency.exponentialRampToValueAtTime(f * any([.8, 1.3]), at + i * .12 + .09); } if (step % 4 === 0) pad(chordAt(CH.soft, step, 4), at, 5, .016); return any([.7, 1.2, 1.8]); },   // Chidiya
    at => { if (step % 2 === 0) drone(step / 2, at, .8); play(M.veena, step, n => { pluck(n - 12, at, 2.2, .12, -.15, 8); pluck(n, at + .02, 1.2, .03, .25, 6); }); if (step % 16 === 0) pad([0, 7, 12], at, 6, .014); return .4; },   // Veena
    at => { play(M.jaltarang, step, n => { tone(hz(n), at, 1.4, 'sine', .11, .006, any([-.4, 0, .4])); tone(hz(n) * 2.32, at, .3, 'sine', .025, .003); }); if (step % 8 === 0) pad(chordAt(CH.soft, step, 8), at, 3, .016); return .3; }   // Jaltarang
  ];

  // goonj wala raasta: saaz → bus → (seedha + reverb) → compressor → volume
  function build() {
    out = ac.createGain(); out.gain.value = level(); out.connect(ac.destination);
    const comp = ac.createDynamicsCompressor(), rv = ac.createConvolver(), wet = ac.createGain();
    const len = Math.floor(ac.sampleRate * 2.2), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    rv.buffer = ir; wet.gain.value = .35;
    bus = ac.createGain(); bus.gain.value = 1.2;
    bus.connect(comp); bus.connect(rv); rv.connect(wet).connect(comp); comp.connect(out);
    nodes = [bus, rv, wet, comp];
  }

  function stopMu() {
    clearInterval(timer); timer = 0; track = -1;
    loops.forEach(s => s.stop()); loops = [];
    nodes.forEach(n => n.disconnect()); nodes = [];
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
      build();
      ac.resume();
      timer = setInterval(tick, 200);
      tick();
    }
  }
  // ── voice command: mic-addon se window.siMusicCmd(text) bulao; true = command music ka tha
  const MU_HI = ['शांति', 'बांसुरी', 'पियानो', 'संतूर', 'लोफी', 'बारिश', 'सितार', 'हार्प', 'घंटी', 'झूला', 'तबला', 'यमन', 'भैरव', 'मरिम्बा', 'समंदर', 'चिड़िया', 'वीणा', 'जलतरंग'];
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
  const ALT = { bansoori: 1, baansuri: 1, flute: 1, barish: 5, baarish: 5, sitaar: 6, ghanta: 8, jhoola: 9, tabala: 10, samundar: 14, samudra: 14, ocean: 14, chidiya: 15, birds: 15, beena: 16, jaltrang: 17 };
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
    if (typeof showToast === 'function') showToast(vol ? 'Volume ' + Math.round(st.vol * 100) + '%' : st.mu === 'off' ? 'Music off' : 'Music ' + MU[muNow()], 'blue');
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
#thPop{scrollbar-width:none;box-sizing:border-box;position:fixed;z-index:8001;display:none;width:min(340px,calc(100vw - 20px));overflow-y:auto;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:14px;box-shadow:0 16px 44px rgba(0,0,0,.28);padding:12px}
#thBack.on,#thPop.on{display:block}
#thPop::-webkit-scrollbar{display:none}
.th-seg{display:grid;grid-template-columns:1fr 1fr;background:var(--surface2);border-radius:12px;padding:3px;margin-bottom:10px}
.th-seg button{height:38px;border:0;border-radius:9px;background:none;color:var(--muted);font:700 12.5px 'Inter',sans-serif;cursor:pointer}
.th-seg button.on{background:var(--accent);color:#fff}
.th-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}
.th-sw{border:2px solid var(--border);border-radius:12px;background:none;color:var(--text);padding:4px;font:600 11px 'Inter',sans-serif;cursor:pointer}
.th-sw.on{border-color:var(--accent)}
.th-pv{display:block;height:36px;border-radius:7px;margin-bottom:4px}
.th-two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.th-two>div{min-width:0}
.th-two .th-h{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.th-onoff{display:grid;grid-template-columns:1fr 1fr;gap:5px}
.th-onoff .th-sw{height:34px}
.th-onoff .th-sw.on{background:var(--accent);color:#fff}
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

/* extra */
html.th-font body,html.th-font body :not(i,svg,svg *,[class*="fa-"],.fa){font-family:var(--thf)!important}
.app-shell,.login-card{zoom:var(--thz,1)}
html:is(.th-c1,.th-c2,.th-c3,.th-c4,.th-c5,.th-c6,.th-c7) :is(.item-card,.info-box,.form-card,.lg-card,.notif-row,.gp-it,.card,.foot-card){border-radius:var(--thr)!important}
html.th-c1{--thr:24px}html.th-c2{--thr:2px}html.th-c3{--thr:8px}html.th-c4{--thr:16px}html.th-c5{--thr:18px}html.th-c6{--thr:10px}html.th-c7{--thr:14px}
html.th-c3 :is(.item-card,.info-box,.form-card,.lg-card,.notif-row,.gp-it,.card,.foot-card){padding:8px!important;margin-bottom:4px!important}
html.th-c4 :is(.item-card,.info-box,.form-card,.lg-card,.notif-row,.gp-it,.card,.foot-card){padding:20px!important;margin-bottom:12px!important}
.th-an{position:fixed;inset:0;z-index:2147483000;pointer-events:none;display:grid;place-items:center}
.th-an span{grid-area:1/1;font:800 20px system-ui,sans-serif}
.th-an1 span{width:130px;height:130px;border-radius:50%;background:#15803d;color:#fff;font-size:76px;display:grid;place-items:center;animation:thPop 1.4s both}
.th-an2 span{width:10px;height:14px;animation:thBurst 1.3s ease-out both}
.th-an3 span{color:#15803d;background:#fff;border:6px double #15803d;border-radius:10px;padding:10px 22px;font-size:38px;animation:thStamp 1.4s both}
.th-an4 span{width:110px;height:110px;border:5px solid #0ea5e9;border-radius:50%;animation:thRing 1s ease-out both}
.th-an4 span:last-child{width:auto;height:auto;border:0;border-radius:24px;background:#0369a1;color:#fff;padding:10px 20px;animation:thPop 1.4s both}
.th-an5 span:first-child{font-size:80px;animation:thFly 1.4s ease-in both}
.th-an5 span:last-child{margin-top:150px;background:var(--accent);color:#fff;border-radius:24px;padding:8px 16px;animation:thPop 1.4s both}
.th-an7 span:first-child{font-size:90px;animation:thThumb 1.4s both}
.th-an7 span:last-child{margin-top:160px;background:#15803d;color:#fff;border-radius:24px;padding:8px 18px;animation:thPop 1.4s both}
@keyframes thThumb{0%{transform:scale(0) rotate(-45deg)}30%{transform:scale(1.25) rotate(12deg)}45%,80%{transform:scale(1) rotate(0);opacity:1}100%{opacity:0}}
.th-hi{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:8002;pointer-events:none;background:linear-gradient(135deg,var(--accent),var(--accent2));box-shadow:0 8px 24px color-mix(in srgb,var(--accent) 35%,transparent);color:#fff;border-radius:30px;padding:11px 20px;font-weight:700;white-space:nowrap;animation:thHi 3.5s both}
@keyframes thPop{0%{transform:scale(0)}25%{transform:scale(1.15)}35%,80%{transform:scale(1);opacity:1}100%{opacity:0}}
@keyframes thBurst{to{transform:translate(var(--x),var(--y)) rotate(540deg);opacity:0}}
@keyframes thStamp{0%{transform:scale(3) rotate(-25deg);opacity:0}25%,80%{transform:scale(1) rotate(-10deg);opacity:1}100%{opacity:0}}
@keyframes thRing{from{transform:scale(.2)}to{transform:scale(3);opacity:0}}
@keyframes thFly{0%{transform:translateY(120px)}35%{transform:translateY(0)}100%{transform:translateY(-70vh);opacity:0}}
@keyframes thHi{0%,100%{opacity:0;translate:0 -20px}12%,85%{opacity:1;translate:0 0}}
@media(prefers-reduced-motion:reduce){.th-an2 span{display:none}.th-an span,.th-hi{animation-duration:.01s;animation-iteration-count:1;animation-fill-mode:none}}

.th-name{width:100%;box-sizing:border-box;margin-top:8px;padding:10px;font-size:16px;border-radius:10px;border:1px solid var(--border);background:var(--surface);color:var(--text)}
.th-hi2{top:35%;white-space:pre-line;text-align:center;font-size:19px;line-height:2;border-radius:22px;padding:22px 30px;width:max-content;max-width:90vw}
.th-hi3{left:auto;right:12px;top:auto;bottom:90px;transform:none;border-radius:14px 14px 0 14px;animation-name:thSide}
.th-hi4{background:linear-gradient(90deg,#be185d,#6d28d9)}
.th-hi5{border-radius:8px;background:var(--surface);color:var(--text);border:2px solid var(--accent);min-width:240px;min-height:44px}
.th-hi7{top:auto;bottom:calc(18px + env(safe-area-inset-bottom,0px));width:calc(100vw - 28px);max-width:420px;box-sizing:border-box;border-radius:16px;text-align:center;white-space:normal;animation-name:thUp}
@keyframes thUp{0%,100%{opacity:0;translate:0 60px}12%,85%{opacity:1;translate:0 0}}
@keyframes thSide{0%,100%{opacity:0;translate:120% 0}12%,85%{opacity:1;translate:0 0}}

/* input ka placeholder: chhota aur saada */
input::placeholder,textarea::placeholder,#searchWrap #searchBox::placeholder{font-size:13px!important;font-weight:400!important;font-style:normal!important;letter-spacing:normal!important;text-transform:none!important}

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
/* naye card style */
html.th-c5 :is(.item-card,.info-box,.form-card,.lg-card,.notif-row,.gp-it,.card,.foot-card){border-color:var(--accent)!important;box-shadow:0 0 0 1px color-mix(in srgb,var(--accent) 35%,transparent),0 4px 18px color-mix(in srgb,var(--accent) 40%,transparent)!important}
html.th-c6 :is(.item-card,.info-box,.form-card,.lg-card,.notif-row,.gp-it,.card,.foot-card){border-left:6px solid var(--accent)!important;box-shadow:0 3px 10px rgba(0,0,0,.12)!important}
html.th-c7 :is(.item-card,.info-box,.form-card,.lg-card,.notif-row,.gp-it,.card,.foot-card){border:4px double var(--accent)!important}

/* naye save animation */
.th-an8 span:first-child{font-size:100px;animation:thSpin 1.4s both}
.th-an8 span:last-child{margin-top:170px;background:#a16207;color:#fff;border-radius:24px;padding:8px 18px;animation:thPop 1.4s both}
.th-an9 span{font-size:30px;animation:thBurst 1.2s ease-out both}
.th-an10 span{width:9px;height:9px;border-radius:50%;animation:thBurst .9s ease-out both}
.th-an11 span{background:linear-gradient(135deg,#15803d,#0f766e);color:#fff;border-radius:18px;padding:30px 36px;font-size:30px;box-shadow:0 14px 30px rgba(0,0,0,.3);animation:thFlip 1.4s both}
@keyframes thSpin{0%{transform:scale(0) rotateY(0)}45%,80%{transform:scale(1) rotateY(720deg);opacity:1}100%{opacity:0}}
@keyframes thFlip{0%{transform:perspective(600px) rotateY(-180deg) scale(.4);opacity:0}35%,80%{transform:perspective(600px) rotateY(0) scale(1);opacity:1}100%{opacity:0}}
/* naye greeting */
.th-hi8{top:28%;background:#0b0b1f;border:2px solid #22d3ee;box-shadow:0 0 14px #22d3ee,inset 0 0 12px #22d3ee;text-shadow:0 0 8px #f0f,0 0 16px #f0f;font-size:18px;width:max-content;max-width:90vw;box-sizing:border-box;white-space:normal;text-align:center;animation-name:thNeon}
.th-hi9{left:12px;top:auto;bottom:90px;transform:none;white-space:pre-line;max-width:80vw;border-radius:18px 18px 18px 3px;animation-name:thUp}
.th-hi10{top:40%;padding:22px 26px;border-radius:16px;width:max-content;max-width:90vw;box-sizing:border-box;white-space:normal;text-align:center;box-shadow:0 6px 0 rgba(0,0,0,.35),0 18px 32px rgba(0,0,0,.3);animation-name:thTurn}
.th-hi11{left:0;top:0;transform:none;width:100%;box-sizing:border-box;border-radius:0 0 26px 26px;padding:calc(20px + env(safe-area-inset-top,0px)) 16px 20px;text-align:center;white-space:normal;font-size:18px;animation-name:thDrop}
@keyframes thNeon{0%,6%,100%{opacity:0}4%,9%,85%{opacity:1}}
@keyframes thTurn{0%,100%{opacity:0;rotate:x 90deg}15%,85%{opacity:1;rotate:x 0deg}}
@keyframes thDrop{0%,100%{translate:0 -100%}12%,85%{translate:0 0}}
@media(prefers-reduced-motion:reduce){.th-an9 span,.th-an10 span{display:none}}
`;
  document.head.appendChild(css);

  document.body.appendChild(cv);
  size();
  document.body.insertAdjacentHTML('beforeend', '<div id="thBack"></div><div id="thPop" role="dialog" aria-label="Theme"></div>');
  const back = document.getElementById('thBack'), pop = document.getElementById('thPop');
  let shown = -1;

  /* ══ extra: akshar, save animation, card, awaaz-vibration, greeting, din/raat ══ */
  const FONTS = [['App default', ''], ['Poppins', 'Poppins'], ['Nunito', 'Nunito'], ['Roboto Slab', 'Roboto Slab'], ['Baloo', 'Baloo 2'], ['Quicksand', 'Quicksand'],
    ['Merriweather', 'Merriweather'], ['Oswald', 'Oswald'], ['Ubuntu', 'Ubuntu'], ['Kalam', 'Kalam'], ['Comfortaa', 'Comfortaa'], ['Hind', 'Hind']];
  const SIZES = [['Small', .92], ['Normal', 1], ['Large', 1.08], ['Extra large', 1.16]];
  const CARDS = ['App default', 'Rounded', 'Sharp', 'Compact', 'Spacious', 'Glow', 'Side stripe', 'Double line'];
  const ANIMS = ['Off', 'Tick', 'Confetti', 'Stamp', 'Ripple', 'Rocket', 'Random', 'Thumbs up', 'Trophy', 'Hearts', 'Fireworks', 'Flip'];
  Object.entries({ font: 0, size: 1, card: 0, anim: 1, snd: 1, vib: 1, greet: 1, say: 0 }).forEach(([k, v]) => { if (st[k] === undefined) st[k] = v; });

  function extras() {
    const root = document.documentElement, f = (FONTS[st.font] || FONTS[0])[1];
    if (f) {
      const id = 'thF' + st.font;
      if (!document.getElementById(id)) document.head.insertAdjacentHTML('beforeend', `<link id="${id}" rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${f.replace(/ /g, '+')}:wght@400;700&display=swap">`);
      root.style.setProperty('--thf', `'${f}', system-ui, sans-serif`);
    }
    root.classList.toggle('th-font', !!f);
    CARDS.forEach((_, i) => root.classList.toggle('th-c' + i, i > 0 && st.card === i));
    root.style.setProperty('--thz', (SIZES[st.size] || SIZES[1])[1]);
  }

  /* awaaz aur vibration */
  let fxAc = null;
  function feel(kind) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (st.snd && AC) {
      fxAc = fxAc || new AC(); fxAc.resume();
      const N = { tap: [[520, 0]], save: [[660, 0], [990, .09]], del: [[440, 0], [250, .1]], err: [[180, 0], [170, .17]] }[kind];
      N.forEach(([f, d]) => {
        const o = fxAc.createOscillator(), g = fxAc.createGain(), t = fxAc.currentTime + d, len = kind === 'tap' ? .05 : .15;
        o.type = kind === 'err' ? 'square' : 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(kind === 'tap' ? .07 : .18, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
        o.connect(g).connect(fxAc.destination); o.start(t); o.stop(t + len + .02);
      });
    }
    if (st.vib && navigator.vibrate) navigator.vibrate({ tap: 12, save: 45, del: [60, 50, 60], err: [150, 80, 150] }[kind]);
  }
  document.addEventListener('click', e => {
    const b = e.isTrusted && e.target.closest && e.target.closest('button,[role="button"]');
    if (!b) return;
    const t = [b.id, b.textContent, b.title, b.getAttribute('aria-label'), b.getAttribute('data-a')].join(' ');
    feel(/delete|remove|clear|hatao|🗑/i.test(t) ? 'del' : 'tap');   // save ki awaaz save hone par
  }, true);

  /* save animation */
  let lastAnim = 0;
  function animate(n) {
    if (n === 6) n = any([1, 2, 3, 4, 5, 7, 8, 9, 10, 11]);
    if (!n) return;
    const box = document.createElement('div');
    box.className = 'th-an th-an' + n;
    const bit = (txt, css) => { const s = document.createElement('span'); s.textContent = txt; s.style.cssText = css || ''; box.appendChild(s); };
    if (n === 1) bit('✓');
    if (n === 2) for (let i = 0; i < 36; i++) bit('', `--x:${Math.cos(i) * (60 + i * 4)}px;--y:${Math.sin(i) * (60 + i * 4)}px;background:hsl(${i * 47},85%,55%)`);
    if (n === 3) bit('SAVED ✓');
    if (n === 4) { for (let i = 0; i < 3; i++) bit('', `animation-delay:${i * .18}s`); bit('Saved'); }
    if (n === 5) { bit('🚀'); bit('Sending'); }
    if (n === 7) { bit('👍'); bit('Saved'); }
    if (n === 8) { bit('🏆'); bit('Saved'); }
    if (n === 9) for (let i = 0; i < 18; i++) bit('💖', `--x:${(i % 6 - 2.5) * 55}px;--y:${-160 - (i % 5) * 45}px;animation-delay:${(i % 4) * .08}s`);
    if (n === 10) [[-90, -130], [100, -50], [-20, 110]].forEach(([px, py], j) => { for (let i = 0; i < 14; i++) bit('', `translate:${px}px ${py}px;--x:${Math.cos(i * .449) * 80}px;--y:${Math.sin(i * .449) * 80}px;background:hsl(${j * 120 + 20},90%,55%);animation-delay:${j * .2}s`); });
    if (n === 11) bit('✓ Saved');
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 1500);
  }
  function saved() {
    if (Date.now() - lastAnim < 1500) return;
    lastAnim = Date.now();
    feel('save'); animate(st.anim);
  }
  // save sach me hua tabhi: data badla ho
  const snap = sn => {
    try {
      return JSON.stringify([typeof physList !== 'undefined' ? physList : 0, typeof currentItem !== 'undefined' && currentItem ? currentItem.location : 0,
        sn !== undefined && typeof itemMaster !== 'undefined' ? (itemMaster.find(i => String(i.sn) === String(sn)) || {}).location : 0]);
    } catch (e) { return ''; }
  };
  ['savePhys', 'updateLocation', 'saveNotifItem'].forEach(name => {
    const real = window[name];
    if (typeof real !== 'function') return;
    window[name] = function (...args) {
      const sn = name === 'saveNotifItem' ? args[0] : undefined, before = snap(sn);
      const out = real.apply(this, args);
      if (snap(sn) !== before) saved();
      return out;
    };
  });
  const realToast = window.showToast;
  if (typeof realToast === 'function') window.showToast = function (msg, color, ...rest) {
    const out = realToast.call(this, msg, color, ...rest);
    if (color === 'red') feel('err');
    else if (msg === 'Saved to ZCAP list' || (color === 'green' && /save|add ho|updated|shifted|moved to|UOM:/i.test(msg))) saved();
    return out;
  };

  /* baaki save wali jagah: jahan hara toast nahi aata */
  const after = (name, fn) => {
    const real = window[name];
    if (typeof real === 'function') window[name] = function (...args) { return fn.call(this, real, args); };
  };
  // ZCAP: Mail popup se Mailed, aur Uploaded me shift (Cancel par nahi)
  after('zcMove', async function (real, args) {
    const busy = zc.moving, out = await real.apply(this, args);
    if (!busy && zc.moving) saved();
    return out;
  });
  // Ledger aur stock upload safal, Print ke baad "Printed ho gaya"
  ['lgFinishSuccess', 'stockFinishSuccess', 'bpMarkDone'].forEach(name => after(name, function (real, args) {
    const out = real.apply(this, args); saved(); return out;
  }));
  // Bin done (ek row nikalti hai; "clear printed" list bhejta hai, us par nahi)
  after('slideOut', function (real, args) {
    if (!Array.isArray(args[0]) && String(args[0]?.id).startsWith('brow-')) saved();
    return real.apply(this, args);
  });
  // Stock alert save / on-off (haath se ya mic ke "OK" ke baad)
  after('pushLevels', function (real, args) {
    const out = real.apply(this, args); saved(); return out;
  });
  // Received list se sticker / shift
  after('logAct', function (real, args) {
    if (/^Import /.test(args[1])) saved();
    return real.apply(this, args);
  });

  /* greeting: app khulne par ek baar, 5 style */
  const HIS = ['Off', 'Top pill', 'Big card', 'Side slide', 'Party', 'Typing', 'Random', 'Bottom bar', 'Neon sign', 'Chat bubble', '3D flip', 'Top banner'];
  function showHi(name) {
    const h = new Date().getHours(), part = h < 12 ? 0 : h < 17 ? 1 : 2;
    const text = ['Good morning', 'Good afternoon', 'Good evening'][part] + ', ' + name + ' Ji';
    const n = st.greet === 6 ? any([1, 2, 3, 4, 5, 7, 8, 9, 10, 11]) : st.greet;
    document.querySelectorAll('.th-hi').forEach(x => x.remove());
    const d = document.createElement('div'); d.className = 'th-hi th-hi' + n;
    d.textContent = n === 2 ? ['🌅', '☀️', '🌙'][part] + '\n' + text + '\nHave a great day' : n === 4 ? '🎉 ' + text + ' 🎉' : n === 9 ? '👋 ' + text + '\nHave a great day' : n === 11 ? ['🌅', '☀️', '🌙'][part] + ' ' + text : text;
    if (n === 5) {   // ek-ek akshar
      const all = Array.from(text); let i = 0; d.textContent = '';
      const t = setInterval(() => { d.textContent += all[i++]; if (i >= all.length) clearInterval(t); }, 60);
    }
    document.body.appendChild(d); setTimeout(() => d.remove(), 3500);
    if (n === 4) animate(2);
    if (st.say && window.speechSynthesis) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-IN'; speechSynthesis.speak(u); }
  }
  const hiName = () => {
    const el = document.getElementById('meN');
    return String(st.gname || '').trim() || (el && el.textContent.trim()) || (typeof userName !== 'undefined' && userName ? String(userName).split(' ')[0] : '');
  };
  function greet() {
    if (!st.greet || window.top !== window || !chip || chip.classList.contains('hide')) return;
    try { if (sessionStorage.getItem('thHi')) return; } catch (e) {}
    const name = hiName();
    if (!name) return;
    try { sessionStorage.setItem('thHi', '1'); } catch (e) {}
    showHi(name);
  }
  [1500, 5000, 12000].forEach(ms => setTimeout(greet, ms));

  // har option ke icon (naam wali list ke kram me)
  const ICO = {
    font: '📱 🅿️ 🟢 🤖 🎈 ⚡ 📰 🗜️ 🟠 ✍️ 🔵 🕉️', size: '🔹 🔷 🔶 🟦', anim: '🚫 ✅ 🎉 📮 🌊 🚀 🎲 👍 🏆 💖 🎆 🔄',
    card: '📱 🔵 🔲 🗜️ ↔️ 🌟 📑 🖼️', snd: '🔇 🔊', vib: '📴 📳', greet: '🚫 💊 🪪 ➡️ 🥳 ⌨️ 🎲 ⬇️ 💡 💬 🔃 🚩', say: '🤐 🗣️', dn: '🚫 🌗'
  };
  const ico = (key, i) => ICO[key].split(' ')[i];

  function extraMenu() {
    const grid = (title, key, names) => `<div class="th-h">${title}</div><div class="th-grid">${names.map((n, i) => `<button type="button" class="th-sw${st[key] === i ? ' on' : ''}" data-k="${key}" data-v="${i}">${ico(key, i)}<br>${n}</button>`).join('')}</div>`;
    const two = (...list) => `<div class="th-two">${list.map(([title, key]) => `<div><div class="th-h">${title}</div><div class="th-onoff">${['Off', 'On'].map((n, i) => `<button type="button" class="th-sw${st[key] === i ? ' on' : ''}" data-k="${key}" data-v="${i}" aria-label="${title} ${n}" aria-pressed="${st[key] === i}">${ico(key, i)} ${n}</button>`).join('')}</div></div>`).join('')}</div>`;
    return grid('🔤 Font style', 'font', FONTS.map(f => f[0])) + grid('🔠 Font size', 'size', SIZES.map(s => s[0])) +
      grid('✨ Save animation', 'anim', ANIMS) + grid('🃏 Card style', 'card', CARDS) +
      two(['🔔 Button sound', 'snd'], ['📳 Vibration', 'vib']) +
      grid('👋 Greeting', 'greet', HIS) +
      '<input type="text" class="th-name" maxlength="30" placeholder="Name for greeting (empty = login name)" aria-label="Name for greeting">' +
      two(['🗣️ Spoken greeting', 'say'], ['🌗 Auto day / night', 'dn']);
  }

  /* ── mic ball ke design: [naam, size px, rang, andar ka CSS] ── */
  const BALLS = [
    ['Default', 84, 'linear-gradient(135deg,#4affc2,#258dff,#a56bff,#fa4b9d)', ''],
    ['Sona', 96, 'radial-gradient(circle at 35% 30%,#fff7c2,#fbbf24 45%,#b45309)', 'box-shadow:0 0 22px #fbbf24aa'],
    ['Neon', 72, 'radial-gradient(circle,#020617 52%,#22d3ee 62%,#020617 72%,#f0abfc 86%,#020617)', 'box-shadow:0 0 18px #22d3ee'],
    ['Galaxy', 104, 'radial-gradient(circle at 25% 35%,#fff 0 2%,transparent 4%),radial-gradient(circle at 70% 65%,#fff 0 2%,transparent 4%),radial-gradient(circle at 65% 25%,#fff 0 1%,transparent 3%),radial-gradient(circle at 40% 40%,#7c3aed,#1e1b4b 60%,#020617)', 'box-shadow:0 0 24px #7c3aed99'],
    ['Football', 90, 'radial-gradient(circle,#111 0 17%,transparent 18%),radial-gradient(circle at 50% 0,#111 0 15%,transparent 16%),radial-gradient(circle at 98% 36%,#111 0 15%,transparent 16%),radial-gradient(circle at 80% 92%,#111 0 15%,transparent 16%),radial-gradient(circle at 20% 92%,#111 0 15%,transparent 16%),radial-gradient(circle at 2% 36%,#111 0 15%,transparent 16%),#f8fafc', 'box-shadow:inset -8px -10px 18px #0006'],
    ['Aag', 92, 'radial-gradient(circle at 50% 75%,#fff7ae 0 12%,#fbbf24 28%,#f97316 48%,#dc2626 70%,#450a0a)', 'box-shadow:0 -6px 26px #f97316cc'],
    ['Dharti', 96, 'radial-gradient(ellipse at 30% 35%,#22c55e 0 18%,transparent 20%),radial-gradient(ellipse at 68% 60%,#16a34a 0 22%,transparent 24%),radial-gradient(ellipse at 70% 18%,#4ade80 0 10%,transparent 12%),radial-gradient(circle at 35% 30%,#7dd3fc,#0369a1 60%,#082f49)', 'box-shadow:inset -10px -10px 20px #0008,0 0 16px #38bdf8aa'],
    ['Crystal', 88, 'conic-gradient(from 30deg,#e0f2fe,#a5b4fc,#f0abfc,#fef9c3,#a7f3d0,#e0f2fe)', 'box-shadow:inset 0 0 18px #fff,0 0 22px #c4b5fdcc']
  ];
  const face = g => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'>${g}</svg>`)}") center/contain no-repeat`;
  const eyes = (y, c = '#1f2937') => `<g fill='${c}'><circle cx='36' cy='${y}' r='6'/><circle cx='64' cy='${y}' r='6'/></g><g fill='#fff'><circle cx='38' cy='${y - 2}' r='2'/><circle cx='66' cy='${y - 2}' r='2'/></g>`;
  BALLS.push(
    ['Billi', 96, face(`<path fill='#f59e0b' d='M12 45L14 4L42 22zM88 45L86 4L58 22z'/><path fill='#fda4af' d='M19 30L19 14L33 23zM81 30L81 14L67 23z'/><circle cx='50' cy='57' r='40' fill='#fbbf24'/>${eyes(50)}<path fill='#fb7185' d='M44 63h12l-6 7z'/><path stroke='#78350f' stroke-width='2' fill='none' d='M50 70q-6 9-12 2M50 70q6 9 12 2M30 66L6 61M30 72L8 76M70 66l24-5M70 72l22 4'/>`), ''],
    ['Doggy', 96, face(`<circle cx='50' cy='52' r='40' fill='#d6a26e'/><path fill='#7c4a21' d='M20 16C-2 20 0 66 14 70S30 40 32 20zM80 16c22 4 20 50 6 54S70 40 68 20z'/><ellipse cx='50' cy='70' rx='23' ry='18' fill='#fef3c7'/>${eyes(46)}<ellipse cx='50' cy='62' rx='9' ry='6' fill='#1f2937'/><path fill='#fb7185' d='M43 76h14q0 16-7 16t-7-16z'/>`), ''],
    ['Insaan', 96, face(`<circle cx='13' cy='56' r='8' fill='#f2b78f'/><circle cx='87' cy='56' r='8' fill='#f2b78f'/><circle cx='50' cy='54' r='39' fill='#fcc9a0'/><path fill='#2b1a12' d='M11 50C8 14 36 4 56 8c24 2 36 20 33 42C80 36 74 30 68 24 52 36 30 38 18 34z'/>${eyes(54)}<path stroke='#9f1239' stroke-width='4' stroke-linecap='round' fill='none' d='M36 72q14 12 28 0'/>`), ''],
    ['Panda', 96, face(`<g fill='#111827'><circle cx='20' cy='22' r='16'/><circle cx='80' cy='22' r='16'/></g><circle cx='50' cy='55' r='40' fill='#f9fafb'/><g fill='#111827'><ellipse cx='34' cy='50' rx='13' ry='15'/><ellipse cx='66' cy='50' rx='13' ry='15'/><ellipse cx='50' cy='69' rx='7' ry='5'/></g>${eyes(50, '#000')}<g fill='none' stroke='#fff'><circle cx='36' cy='50' r='7'/><circle cx='64' cy='50' r='7'/></g><path stroke='#111827' stroke-width='3' fill='none' d='M40 78q10 9 20 0'/>`), '']
  );
  const dots = '<g fill=\'#fff\'><circle cx=\'22\' cy=\'30\' r=\'1.6\'/><circle cx=\'78\' cy=\'24\' r=\'2\'/><circle cx=\'82\' cy=\'70\' r=\'1.4\'/><circle cx=\'26\' cy=\'76\' r=\'2\'/><circle cx=\'52\' cy=\'12\' r=\'1.2\'/></g>';
  const LIVE = BALLS.length;        // yahan se 4 live ball (canvas, awaaz par react)
  BALLS.push(
    ['Aurora', 96, 'conic-gradient(#4affc2,#258dff,#b56bff,#ff5fa8,#4affc2)', ''],
    ['Jugnu', 96, 'radial-gradient(circle,#fbffd0 12%,#dcff66 22%,#14321f 70%)', ''],
    ['Surya tara', 96, 'radial-gradient(circle,#fff0a8 30%,#ffb938 55%,#b45309)', ''],
    ['Paani boond', 96, 'radial-gradient(circle at 35% 30%,#fff,#8ffff0 30%,#0d7f99)', '']
  );
  const ballCss = document.createElement('style');
  ballCss.textContent = BALLS.map(([, px, bg, css], n) => {
    const o = `html[data-ball="${n}"] #voOrb`;
    // Default ka design wahi, sirf size chhota; baaki me purani lehrein band
    return `${o}{width:calc(${px}px * var(--bsz,1));height:calc(${px}px * var(--bsz,1))}` + (n ? `${o} i{background:${bg};border:0;${css}}${o} i:before,${o} i:after,${o} b{display:none}` : '');
  }).join('') + 'html[data-orb="0"] #voOrb{visibility:hidden;pointer-events:none}';
  document.head.appendChild(ballCss);
  /* ── live ball: sirf chuna hua design banta hai ── */
  const liveCss = document.createElement('style');
  liveCss.textContent = [0, 1, 2, 3].map(k => {
    const o = `html[data-ball="${LIVE + k}"] #voOrb`;
    return `${o}{filter:none}${o}:before,${o}:after,${o} i,${o} b{display:none}${o} canvas{display:block}`;
  }).join('') + '#voOrb canvas{display:none;position:absolute;left:-50%;top:-50%;width:200%;height:200%;pointer-events:none}';
  document.head.appendChild(liveCss);
  (() => {
    const TAU = Math.PI * 2, cv = document.createElement('canvas');
    cv.width = cv.height = 360;
    const g = cv.getContext('2d');
    let level = 0;
    const dot = (x, y, r, c, blur) => { g.shadowColor = g.fillStyle = c; g.shadowBlur = blur; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    const shape = (r, f) => { g.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU, q = r * f(a); g.lineTo(180 + Math.cos(a) * q, 180 + Math.sin(a) * q); } g.closePath(); };
    const DRAW = [
      (t, l) => ['#4affc2', '#258dff', '#b56bff', '#ff5fa8'].forEach((c, i) => {
        shape(66 + i * 5 + l * 30, a => 1 + Math.sin(a * (3 + i) + t * (2 + i)) * (.04 + l * .2));
        g.strokeStyle = g.shadowColor = c; g.shadowBlur = 22; g.lineWidth = 6; g.stroke();
      }),
      (t, l) => {
        for (let i = 0; i < 40; i++) {
          const a = i * 2.4 + t * (.3 + (i % 5) * .12), r = 12 + (i * 37 % 60) + l * 80 * Math.abs(Math.sin(i + t * 3));
          dot(180 + Math.cos(a) * r, 180 + Math.sin(a * 1.3) * r, 3 + (i % 4) + l * 3, '#dcff66', 18);
        }
        dot(180, 180, 20 + l * 22, '#fbffd0', 50);
      },
      (t, l) => {
        g.lineWidth = 7; g.lineCap = 'round';
        for (let i = 0; i < 24; i++) {
          const a = i / 24 * TAU + t * .4, r = 76 + l * 85 * Math.abs(Math.sin(i * 1.7 + t * 6)) + (i % 2) * 14;
          g.strokeStyle = g.shadowColor = '#ffb938'; g.shadowBlur = 16; g.beginPath();
          g.moveTo(180 + Math.cos(a) * 54, 180 + Math.sin(a) * 54); g.lineTo(180 + Math.cos(a) * r, 180 + Math.sin(a) * r); g.stroke();
        }
        dot(180, 180, 50 + l * 18, '#fff0a8', 45);
      },
      (t, l) => {
        shape(80 + l * 26, a => 1 + Math.sin(a * 3 + t * 3) * (.05 + l * .14) + Math.sin(a * 5 - t * 4) * (.03 + l * .1));
        const f = g.createRadialGradient(150, 148, 4, 180, 180, 115);
        f.addColorStop(0, '#fff'); f.addColorStop(.25, '#8ffff0'); f.addColorStop(1, '#0d7f99');
        g.fillStyle = f; g.shadowColor = '#55f0d0'; g.shadowBlur = 35; g.fill();
      }
    ];
    function frame(ms) {
      const k = +document.documentElement.dataset.ball - LIVE, orb = document.getElementById('voOrb');
      if (!DRAW[k] || !orb || !orb.offsetWidth) return setTimeout(() => requestAnimationFrame(frame), 500);
      if (cv.parentNode !== orb) orb.appendChild(cv);
      const t = ms / 1000;
      const want = orb.classList.contains('talk') ? .6 + .4 * Math.abs(Math.sin(t * 9) * Math.sin(t * 4.3)) : 0;
      level += (want - level) * .2;
      g.clearRect(0, 0, 360, 360); g.save(); DRAW[k](t, level); g.restore();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  })();
  const ballMenu = () => `<div class="th-h" style="display:flex;justify-content:space-between;align-items:center">🔮 Mic Ball<button type="button" data-orbt="1" role="switch" aria-checked="${!!st.orb}" aria-label="Ball dikhao" style="width:36px;height:20px;padding:2px;border:0;border-radius:10px;background:${st.orb ? '#22c55e' : '#64748b'}"><span style="display:block;width:16px;height:16px;border-radius:50%;background:#fff;margin-left:${st.orb ? 16 : 0}px"></span></button></div><div class="th-grid">${BALLS.map(([name, , bg], n) =>
    `<button type="button" class="th-sw${(st.ball || 0) === n ? ' on' : ''}" data-ball="${n}" aria-pressed="${(st.ball || 0) === n}"><span style="display:block;width:30px;height:30px;margin:0 auto 4px;border-radius:50%;background:${bg.replace(/"/g, '&quot;')}"></span>${name}</button>`).join('')}</div>
    <div class="th-h">↔️ Ball size: <b class="th-bn">${st.bsize || 100}%</b></div>
    <input type="range" class="th-bsize" style="width:100%" min="60" max="160" step="10" value="${st.bsize || 100}" aria-label="Ball size">`;

  function apply() {
    extras();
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
    root.dataset.orb = st.orb ? 1 : 0;
    root.dataset.ball = BALLS[st.ball] ? st.ball : 0;
    root.style.setProperty('--bsz', (st.bsize || 100) / 100);
    runFx();
    runMu();
  }

  function draw() {
    const i = current();
    pop.innerHTML =
      `<div class="th-seg"><button type="button" data-m="0" class="${st.auto ? '' : 'on'}">🎨 Manual</button><button type="button" data-m="1" class="${st.auto ? 'on' : ''}">🔄 Auto (daily)</button></div>
      <div class="th-grid">${T.map((t, k) => `<button type="button" class="th-sw${k === i ? ' on' : ''}" data-i="${k}" aria-pressed="${k === i}"><span class="th-pv${t[10] ? ' p3d' : ''}" style="background:linear-gradient(180deg,${t[6]} 0 30%,${t[2]} 30% 65%,${t[3]} 65%)"></span>${t[0]}</button>`).join('')}</div>
      <div class="th-h">🎇 Effect</div>
      <div class="th-grid">${[['off', '🚫', 'Off'], ['auto', '🔄', 'Auto']].concat(FX.map((n, k) => [k, FXI[k], n])).map(f => `<button type="button" class="th-sw${st.fx === f[0] ? ' on' : ''}" data-fx="${f[0]}" aria-pressed="${st.fx === f[0]}">${f[1]}<br>${f[2]}</button>`).join('')}</div>
      ${st.fx === 'auto' ? `<p class="th-note">Today’s effect: <b>${FX[fxNow()]}</b> · Tomorrow: <b>${FX[(fxNow() + 1) % FX.length]}</b></p>` : ''}
      <div class="th-h">🎵 Music</div>
      <div class="th-grid">${[['off', '🔇', 'Off'], ['auto', '🔄', 'Auto']].concat(MU.map((n, k) => [k, MUI[k], n])).map(f => `<button type="button" class="th-sw${st.mu === f[0] ? ' on' : ''}" data-mu="${f[0]}" aria-pressed="${st.mu === f[0]}">${f[1]}<br>${f[2]}</button>`).join('')}</div>
      <input type="range" class="th-vol" min="0" max="1" step="0.05" value="${st.vol}" aria-label="Music volume">
      ${st.mu === 'auto' ? `<p class="th-note">Today’s music: <b>${MU[muNow()]}</b> · Tomorrow: <b>${MU[(muNow() + 1) % MU.length]}</b></p>` : ''}
      <p class="th-note">${st.auto ? `Today: <b>${T[i][0]}</b> · Tomorrow: <b>${T[(i + 1) % T.length][0]}</b>` : 'Your chosen theme stays.'}</p>` + ballMenu() + extraMenu();
    pop.querySelector('.th-name').value = st.gname || '';
  }

  function place() {
    const r = chip.getBoundingClientRect(), s = document.querySelector('.app-shell').getBoundingClientRect();
    const top = Math.max(10, r.bottom + 8);
    pop.style.top = top + 'px';
    pop.style.right = Math.max(10, window.innerWidth - s.right) + 'px';
    pop.style.maxHeight = (window.innerHeight - top - 10) + 'px';
  }

  // kuch na karo to menu khud band; phone ka back button bhi sirf menu band kare
  const IDLE = 10000;                 // 10 second
  let idle = 0, pushed = false, skip = 0;
  const arm = () => {
    clearTimeout(idle);
    if (!pop.classList.contains('on')) return;
    const typing = document.activeElement && document.activeElement.classList.contains('th-name');
    idle = setTimeout(() => close(), typing ? IDLE * 3 : IDLE);
  };
  function close(fromBack) {
    clearTimeout(idle);
    back.classList.remove('on'); pop.classList.remove('on'); chip?.setAttribute('aria-expanded', 'false');
    if (pushed) {
      pushed = false;
      if (fromBack !== true) { skip++; history.back(); }   // apni history entry hata do
    }
  }
  const open = () => {
    draw(); place(); back.classList.add('on'); pop.classList.add('on'); chip.setAttribute('aria-expanded', 'true');
    if (!pushed) try { history.pushState(Object.assign({}, history.state, { thPop: 1 }), ''); pushed = true; } catch (e) {}
    arm();
  };
  window.addEventListener('popstate', e => {
    if (skip) { skip--; e.stopImmediatePropagation(); }
    else if (pushed) { e.stopImmediatePropagation(); close(true); }
  }, true);
  ['pointerdown', 'pointermove', 'pointerup', 'touchmove', 'scroll', 'wheel', 'input', 'keydown', 'focusin']
    .forEach(ev => pop.addEventListener(ev, arm, { capture: true, passive: true }));
  const toggle = () => pop.classList.contains('on') ? close() : open();

  if (chip) {
    chip.setAttribute('role', 'button');
    chip.setAttribute('tabindex', '0');
    chip.setAttribute('aria-label', 'Change theme');
    chip.addEventListener('click', toggle);
    chip.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  }
  back.addEventListener('click', () => close());
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  window.addEventListener('resize', () => { size(); if (pop.classList.contains('on')) place(); });

  pop.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.k !== undefined) {
      st[b.dataset.k] = +b.dataset.v;
      if (b.dataset.k === 'anim') animate(st.anim);
      if (b.dataset.k === 'greet' && st.greet) showHi(hiName() || 'friend');
      if (b.dataset.k === 'snd' || b.dataset.k === 'vib') feel('save');
    }
    else if (b.dataset.fx !== undefined) st.fx = /^\d+$/.test(b.dataset.fx) ? +b.dataset.fx : b.dataset.fx;
    else if (b.dataset.mu !== undefined) { tapped = true; st.mu = /^\d+$/.test(b.dataset.mu) ? +b.dataset.mu : b.dataset.mu; }
    else if (b.dataset.orbt !== undefined) st.orb = st.orb ? 0 : 1;
    else if (b.dataset.ball !== undefined) st.ball = +b.dataset.ball;
    else if (b.dataset.i !== undefined) Object.assign(st, { auto: false, pick: +b.dataset.i, dn: 0 });
    else {
      const auto = b.dataset.m === '1';
      if (!auto && st.auto) st.pick = current();
      st.auto = auto;
    }
    save(); apply();
    const y = pop.scrollTop;
    draw();                       // menu khula rahe, scroll wahi rahe
    pop.scrollTop = y;
    arm();
  });

  pop.addEventListener('input', e => {
    if (e.target.classList.contains('th-name')) { st.gname = e.target.value; save(); return; }
    if (e.target.classList.contains('th-bsize')) {
      st.bsize = +e.target.value;
      pop.querySelector('.th-bn').textContent = st.bsize + '%';
      document.documentElement.style.setProperty('--bsz', st.bsize / 100);
      save(); return;
    }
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
