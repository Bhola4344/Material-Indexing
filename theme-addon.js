/* theme-addon.js : 16 themes, Manual + Auto (daily). Naam wale chip par tap karo. */
(function () {
  'use strict';
  const chip = document.getElementById('meChip');
  if (!chip) return;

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
    ['AMOLED',   1, '#000000', '#0c0c0e', '#17171b', '#2a2a31', '#6366f1', '#0891b2', '#f4f4f5', '#a1a1aa'],
    ['Lavender', 0, '#faf5fc', '#ffffff', '#f5ebf9', '#e8d6f0', '#9333ea', '#c026d3', '#2e1638', '#75607f'],
    ['Coral',    0, '#fff4f2', '#ffffff', '#ffeae6', '#fad3cc', '#d9432f', '#c2410c', '#3d1a15', '#85605a'],
    ['Indigo',   1, '#0f0e24', '#19183a', '#232150', '#363470', '#7c6cf0', '#3b82f6', '#ecebff', '#aaa8d4'],
    ['Wine',     1, '#180a10', '#26121a', '#341924', '#522a39', '#db2777', '#e11d48', '#fbeaf0', '#c29aa8']
  ];

  const SKEY = 'siTheme';
  let st = { auto: false, pick: 0 };
  try { Object.assign(st, JSON.parse(localStorage.getItem(SKEY)) || {}); } catch (e) {}
  if (!T[st.pick]) st.pick = 0;
  const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(st)); } catch (e) {} };

  const dayNo = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
  const current = () => st.auto ? dayNo() % T.length : st.pick;

  const css = document.createElement('style');
  css.textContent = `
#meChip{cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none}
#meChip::after{content:'▾';font-size:10px}
@media(max-width:400px){#meChip{display:flex!important;padding:3px 6px 3px 3px}#meN{display:none}}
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
`;
  document.head.appendChild(css);

  document.body.insertAdjacentHTML('beforeend', '<div id="thBack"></div><div id="thPop" role="dialog" aria-label="Theme"></div>');
  const back = document.getElementById('thBack'), pop = document.getElementById('thPop');
  let shown = -1;

  function apply() {
    const i = current(), t = T[i], dark = !!t[1], root = document.documentElement;
    KEYS.forEach((k, n) => root.style.setProperty('--' + k, t[n + 2]));
    root.style.setProperty('--green', dark ? '#10b981' : '#059669');
    root.style.setProperty('--red', dark ? '#ef4444' : '#dc2626');
    root.style.setProperty('--amber', dark ? '#d97706' : '#b45309');
    root.classList.toggle('th-dark', dark);
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = t[6];
    shown = i;
  }

  function draw() {
    const i = current();
    pop.innerHTML =
      `<div class="th-seg"><button type="button" data-m="0" class="${st.auto ? '' : 'on'}">🎨 Manual</button><button type="button" data-m="1" class="${st.auto ? 'on' : ''}">🔄 Auto (daily)</button></div>
      <div class="th-grid">${T.map((t, k) => `<button type="button" class="th-sw${k === i ? ' on' : ''}" data-i="${k}" aria-pressed="${k === i}"><span class="th-pv" style="background:linear-gradient(180deg,${t[6]} 0 30%,${t[2]} 30% 65%,${t[3]} 65%)"></span>${t[0]}</button>`).join('')}</div>
      <p class="th-note">${st.auto ? `Aaj: <b>${T[i][0]}</b> · Kal: <b>${T[(i + 1) % T.length][0]}</b>` : 'Chuna hua theme hi rahega.'}</p>`;
  }

  function place() {
    const r = chip.getBoundingClientRect(), s = document.querySelector('.app-shell').getBoundingClientRect();
    const top = Math.max(10, r.bottom + 8);
    pop.style.top = top + 'px';
    pop.style.right = Math.max(10, window.innerWidth - s.right) + 'px';
    pop.style.maxHeight = (window.innerHeight - top - 10) + 'px';
  }

  const close = () => { back.classList.remove('on'); pop.classList.remove('on'); chip.setAttribute('aria-expanded', 'false'); };
  const open = () => { draw(); place(); back.classList.add('on'); pop.classList.add('on'); chip.setAttribute('aria-expanded', 'true'); };
  const toggle = () => pop.classList.contains('on') ? close() : open();

  chip.setAttribute('role', 'button');
  chip.setAttribute('tabindex', '0');
  chip.setAttribute('aria-label', 'Theme badlo');
  chip.addEventListener('click', toggle);
  chip.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  back.addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  window.addEventListener('resize', () => { if (pop.classList.contains('on')) place(); });

  pop.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.i !== undefined) st = { auto: false, pick: +b.dataset.i };
    else {
      const auto = b.dataset.m === '1';
      if (!auto && st.auto) st.pick = current();
      st.auto = auto;
    }
    save(); apply(); draw();
  });

  // auto mode: raat 12 ke baad ya app dobara kholne par naya theme
  const check = () => { if (current() !== shown) { apply(); if (pop.classList.contains('on')) draw(); } };
  setInterval(check, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });

  apply();
})();
