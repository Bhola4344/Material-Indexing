/* recall-addon.js : memory drill for rare (slow / non moving) items. Everything stays in localStorage. */
(function () {
  if (!sessionStorage.getItem('loggedIn')) return;
  const SK = 'recallSet', DK = 'recallData', GAP = [1, 3, 7, 21], DAY = 864e5, $ = id => document.getElementById(id);
  const ld = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k)) || {}); } catch (e) { return d; } };
  const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const S = ld(SK, { on: true, days: 1, mode: 'time', time: '11:00', n: 5, dead: false });
  const D = ld(DK, { st: {}, next: 0, snz: 0, dk: '' });
  const t0 = Date.now(), today = () => new Date().toDateString(), esc = s => lmEsc(s), L = ['A', 'B', 'C', 'D'];
  let touch = Date.now(), R = null, showSet = false;
  ['pointerdown', 'keydown', 'touchstart'].forEach(e => document.addEventListener(e, () => { touch = Date.now(); }, { passive: true, capture: true }));

  // next popup time: a days ahead, fixed time or random (10:00 - 17:00)
  function sched(a) {
    const d = new Date(); d.setDate(d.getDate() + a);
    let h, m;
    if (S.mode === 'random') { const x = 600 + Math.floor(Math.random() * 420); h = Math.floor(x / 60); m = x % 60; }
    else [h, m] = S.time.split(':').map(Number);
    d.setHours(h, m, 0, 0);
    return d.getTime();
  }
  const save = () => { sv(SK, S); D.next = D.dk === today() ? sched(S.days) : sched(0); sv(DK, D); };

  // only Slow / Non (and Dead if enabled) items that have stock + location and are due for review
  const stk = i => i && lmHasStock(i) && parseFloat(i.curr_stock) > 0;
  function pick(n) {
    const now = Date.now(), ks = S.dead ? ['sl', 'nm', 'dd'] : ['sl', 'nm'];
    return movList.filter(m => ks.includes(m.k)).map(m => ({ m, it: movItem(m.sap) }))
      .filter(x => stk(x.it) && String(x.it.location || '').trim() && !(D.st[x.m.sap] && D.st[x.m.sap].d > now))
      .sort((a, b) => a.m.last - b.m.last).slice(0, n).map(x => build(x.it, x.m));
  }
  function build(it, m) {
    const U = i => String(i.location || '').trim().toUpperCase(), loc = U(it);
    const same = itemMaster.filter(i => i.sn !== it.sn && U(i) === loc);
    const fast = same.find(i => { const x = movList.find(y => y.sap === String(i.sap).trim()); return x && x.k === 'fa'; });
    const an = fast || same.find(stk) || same[0];
    const all = [...new Set(itemMaster.map(U).filter(Boolean))].filter(l => l !== loc), o = [loc];
    while (o.length < 4 && all.length) o.push(all.splice(Math.floor(Math.random() * all.length), 1)[0]);
    for (let k = o.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [o[k], o[j]] = [o[j], o[k]]; }
    return { sap: m.sap, name: it.name, cat: m.k, days: Math.floor((Date.now() - m.last) / DAY), loc, an: an ? an.name : '', anFast: !!fast, o };
  }

  // ---------- styles ----------
  const st = document.createElement('style');
  st.textContent = `
.rc-btn{width:34px;height:34px;border-radius:10px;background:var(--surface2);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:16px;padding:0;flex-shrink:0;-webkit-tap-highlight-color:transparent}
.rc-btn:active{border-color:var(--accent);background:rgba(37,99,235,.06)}
#rcBk{position:fixed;inset:0;z-index:9600;display:none;align-items:stretch;justify-content:center;padding:10px 0 0;background:rgba(15,23,42,.55);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}
.rc-bx{width:100%;max-width:600px;height:100%;display:flex;flex-direction:column;overflow:hidden;background:var(--surface);border:1px solid var(--border);border-bottom:0;border-radius:14px 14px 0 0;box-shadow:0 -8px 30px rgba(15,23,42,.25);animation:rcUp .3s cubic-bezier(.2,.9,.3,1.1);font-size:13px}
@keyframes rcUp{from{transform:translateY(24px) scale(.97);opacity:0}to{transform:none;opacity:1}}
.rc-bx button{font-family:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.rc-stripe{height:5px;background:linear-gradient(90deg,var(--accent),var(--accent2))}
.rc-h{display:flex;align-items:center;gap:10px;margin-bottom:14px}
.rc-lg{width:36px;height:36px;border-radius:11px;background:linear-gradient(135deg,var(--accent),var(--accent2));display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 4px 10px rgba(37,99,235,.28);flex-shrink:0}
.rc-tt{flex:1;min-width:0}
.rc-tt b{display:block;font-size:15px;font-weight:700;letter-spacing:-.2px}
.rc-tt span{font-size:11.5px;color:var(--muted)}
.rc-i{width:34px;height:34px;border-radius:10px;border:1px solid var(--border);background:var(--surface2);color:var(--muted);font-size:14px;flex-shrink:0}
.rc-i:active{border-color:var(--accent);color:var(--accent)}
.rc-i.on{background:var(--accent);border-color:var(--accent);color:#fff}
.rc-pg{display:flex;gap:5px;margin-bottom:6px}
.rc-pg i{flex:1;height:5px;border-radius:3px;background:var(--border);transition:background .3s}
.rc-pg i.d{background:var(--green)}.rc-pg i.x{background:var(--red)}.rc-pg i.c{background:var(--accent)}
.rc-cn{display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--muted);margin-bottom:12px}
.rc-cat{font-size:10.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;padding:3px 10px;border-radius:20px}
.rc-cat.s{background:rgba(180,83,9,.12);color:var(--amber);border:1px solid rgba(180,83,9,.25)}
.rc-cat.n{background:rgba(234,88,12,.1);color:#ea580c;border:1px solid rgba(234,88,12,.25)}
.rc-cat.d{background:rgba(220,38,38,.1);color:var(--red);border:1px solid rgba(220,38,38,.25)}
.rc-card{position:relative;border:1.5px solid #C5EBD9;border-radius:12px;padding:16px 14px 12px;margin:10px 0 14px}
.rc-cap{position:absolute;top:-9px;left:12px;background:var(--surface);padding:0 6px;font-size:10px;font-weight:600;letter-spacing:.5px;text-transform:uppercase;color:var(--green)}
.rc-nm{font-size:15px;font-weight:600;line-height:1.4;margin-bottom:10px}
.rc-ch{display:flex;flex-wrap:wrap;gap:6px}
.rc-pill{display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 11px;border-radius:20px;font-size:11px;font-weight:700;white-space:nowrap}
.rc-pill.sap{font-family:'JetBrains Mono',monospace;font-weight:600;color:var(--accent2);background:rgba(8,145,178,.08);border:1.5px solid rgba(8,145,178,.4)}
.rc-pill.dy{color:var(--amber);background:rgba(180,83,9,.08);border:1.5px solid rgba(180,83,9,.35)}
.rc-q{font-size:14px;font-weight:700;margin-bottom:10px;display:flex;align-items:center;gap:6px}
.rc-hb{width:100%;height:40px;margin-bottom:12px;border-radius:10px;border:1.5px dashed rgba(37,99,235,.5);background:rgba(37,99,235,.05);color:var(--accent);font-weight:700;font-size:13px}
.rc-hb:active{background:rgba(37,99,235,.12)}
.rc-an{display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:10px;background:rgba(37,99,235,.07);border:1.5px solid rgba(37,99,235,.3);margin-bottom:12px;line-height:1.45;animation:rcUp .25s}
.rc-an i{font-style:normal;font-size:18px}
.rc-an small{display:block;font-size:10.5px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--accent)}
.rc-op{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.rc-op button{position:relative;display:flex;align-items:center;gap:8px;height:54px;padding:0 10px;border-radius:12px;border:1.5px solid var(--border);background:var(--surface);color:var(--text);font:600 14px 'JetBrains Mono',monospace;text-align:left;transition:transform .12s,border-color .2s,background .2s}
.rc-op button:active:not(:disabled){transform:scale(.96);border-color:var(--accent)}
.rc-op button:disabled{opacity:1;cursor:default}
.rc-op b{width:26px;height:26px;border-radius:50%;background:var(--surface2);border:1px solid var(--border);color:var(--muted);display:flex;align-items:center;justify-content:center;font:700 11px 'Inter',sans-serif;flex-shrink:0}
.rc-op span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rc-op button.ok{background:rgba(5,150,105,.1);border-color:var(--green);color:var(--green)}
.rc-op button.ok b{background:var(--green);border-color:var(--green);color:#fff}
.rc-op button.bad{background:rgba(220,38,38,.08);border-color:var(--red);color:var(--red);animation:rcShake .3s}
.rc-op button.bad b{background:var(--red);border-color:var(--red);color:#fff}
@keyframes rcShake{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
.rc-rs{display:flex;gap:10px;align-items:center;margin-top:14px;padding:12px;border-radius:12px;border:1.5px solid var(--c);background:color-mix(in srgb,var(--c) 8%,var(--surface));animation:rcUp .25s}
.rc-rs.ok{--c:var(--green)}.rc-rs.no{--c:var(--red)}
.rc-rs .ic{width:34px;height:34px;border-radius:50%;background:var(--c);color:#fff;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:800;flex-shrink:0}
.rc-rs strong{display:block;color:var(--c);font-size:13.5px}
.rc-rs span{font-size:12px;color:var(--muted);line-height:1.4}
.rc-go{width:100%;height:48px;margin-top:12px;border:0;border-radius:14px;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;font-weight:700;font-size:14px;box-shadow:0 8px 20px rgba(37,99,235,.3)}
.rc-go:active{transform:scale(.98)}
.rc-sk{display:flex;gap:8px;margin-top:14px}
.rc-sk button{flex:1;height:38px;border-radius:10px;border:1px solid var(--border);background:var(--surface2);color:var(--muted);font-weight:700;font-size:12.5px}
.rc-sk button:active{border-color:var(--accent);color:var(--accent)}
.rc-e{padding:30px 10px 14px;text-align:center;color:var(--muted);line-height:1.6}
.rc-e .big{font-size:42px;line-height:1;margin-bottom:10px}
.rc-e b{display:block;color:var(--text);font-size:16px;margin-bottom:4px}
.rc-sc{text-align:center;padding:12px 0 16px}
.rc-sc .ring{width:104px;height:104px;border-radius:50%;margin:0 auto 12px;display:flex;align-items:center;justify-content:center;background:conic-gradient(var(--green) calc(var(--p)*1%),var(--border) 0)}
.rc-sc .ring div{width:84px;height:84px;border-radius:50%;background:var(--surface);display:flex;flex-direction:column;align-items:center;justify-content:center}
.rc-sc .ring b{font:700 24px 'JetBrains Mono',monospace;line-height:1}
.rc-sc .ring span{font-size:10px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--muted);margin-top:3px}
.rc-sc p{font-size:14px;font-weight:600}
.rc-ls{border:1px solid var(--border);border-radius:12px;overflow:hidden}
.rc-ls div{display:flex;align-items:center;gap:8px;padding:9px 10px;border-top:1px solid var(--border)}
.rc-ls div:first-child{border-top:0}
.rc-ls .m{width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#fff;flex-shrink:0}
.rc-ls .m.ok{background:var(--green)}.rc-ls .m.no{background:var(--red)}
.rc-ls .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.rc-ls .n{font-size:11px;font-weight:700;color:var(--muted);white-space:nowrap}
.rc-set{display:flex;flex-direction:column;gap:8px}
.rc-r{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--border);border-radius:12px;background:var(--surface2)}
.rc-r div{min-width:0}
.rc-r b{display:block;font-size:13px;font-weight:600}
.rc-r small{display:block;font-size:11px;color:var(--muted);margin-top:1px}
.rc-r select,.rc-r input[type=time]{height:36px;border:1.5px solid var(--border);border-radius:9px;padding:0 8px;background:var(--surface);color:var(--text);font:600 13px 'Inter',sans-serif;outline:0}
.rc-r select:focus,.rc-r input[type=time]:focus{border-color:var(--accent)}
.rc-sw{position:relative;width:42px;height:24px;flex-shrink:0}
.rc-sw input{opacity:0;width:0;height:0;position:absolute}
.rc-sw i{position:absolute;inset:0;background:#cbd5e1;border-radius:12px;transition:.2s;cursor:pointer}
.rc-sw i::after{content:'';position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:.2s}
.rc-sw input:checked+i{background:var(--green)}.rc-sw input:checked+i::after{transform:translateX(18px)}
.rc-sg{position:relative;display:grid;grid-template-columns:1fr 1fr;padding:3px;background:var(--surface);border:1px solid var(--border);border-radius:10px;--i:0}
.rc-sg::before{content:'';position:absolute;top:3px;bottom:3px;left:3px;width:calc(50% - 3px);border-radius:8px;background:var(--accent);transform:translateX(calc(var(--i)*100%));transition:transform .3s cubic-bezier(.34,1.3,.64,1)}
.rc-sg button{position:relative;z-index:1;height:30px;padding:0 12px;border:0;background:transparent;border-radius:8px;font-weight:700;font-size:12px;color:var(--muted);transition:color .25s}
.rc-sg button.on{color:#fff}
.rc-hn{font-size:11.5px;color:var(--muted);line-height:1.5;padding:2px 4px}
.rc-bx>.rc-stripe{flex-shrink:0}
.rc-h{padding:14px 16px 10px;margin-bottom:0;flex-shrink:0}
.rc-bd{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:4px 16px 14px;scrollbar-width:none}
.rc-bd::-webkit-scrollbar{display:none}
.rc-ft{flex-shrink:0;padding:10px 16px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--border);background:var(--surface);box-shadow:0 -6px 18px rgba(15,23,42,.06)}
.rc-ft .rc-go,.rc-ft .rc-sk{margin-top:0}
@media(max-width:380px){.rc-op{gap:8px}.rc-op button{font-size:13px;padding:0 8px}}
@media(max-height:640px){.rc-op button{height:46px}.rc-nm{font-size:14px}}`;
  document.head.appendChild(st);
  document.body.insertAdjacentHTML('beforeend', '<div id="rcBk"><div class="rc-bx" id="rcBx"></div></div>');
  const bx = $('rcBx'), gp = k => GAP[k] === 1 ? 'tomorrow' : 'in ' + GAP[k] + ' days';

  // ---------- views ----------
  function qHTML() {
    const q = R.q[R.i], c = q.cat === 'sl' ? ['s', 'Slow moving'] : q.cat === 'nm' ? ['n', 'Non moving'] : ['d', 'Dead stock'];
    let h = '<div class="rc-pg">' + R.q.map((_, k) => `<i class="${k < R.i ? (R.res[k].ok ? 'd' : 'x') : k === R.i ? (R.a ? (R.res[k].ok ? 'd' : 'x') : 'c') : ''}"></i>`).join('') + '</div>';
    h += `<div class="rc-cn"><span>Question ${R.i + 1} of ${R.q.length}</span><span class="rc-cat ${c[0]}">${c[1]}</span></div>`;
    h += `<div class="rc-card"><span class="rc-cap">Item</span><div class="rc-nm">${esc(q.name)}</div><div class="rc-ch"><span class="rc-pill sap">${esc(q.sap)}</span><span class="rc-pill dy">🕒 Last issued ${q.days} days ago</span></div></div>`;
    if (R.h && q.an) h += `<div class="rc-an"><i>💡</i><div><small>Anchor${q.anFast ? ' · fast moving' : ''}</small><b>${esc(q.an)}</b> is kept in the same bin</div></div>`;
    else if (!R.a && q.an) h += '<button class="rc-hb" data-a="hint">💡 Show anchor hint</button>';
    h += '<div class="rc-q">📍 Which bin is it kept in?</div><div class="rc-op">' + q.o.map((l, k) =>
      `<button data-a="o" data-l="${esc(l)}" class="${R.a ? (l === q.loc ? 'ok' : l === R.a ? 'bad' : '') : ''}"${R.a ? ' disabled' : ''}><b>${R.a && l === q.loc ? '✓' : R.a && l === R.a ? '✕' : L[k]}</b><span>${esc(l)}</span></button>`).join('') + '</div>';
    if (R.a) {
      const r = R.res[R.i];
      h += `<div class="rc-rs ${r.ok ? 'ok' : 'no'}"><div class="ic">${r.ok ? '✓' : '✕'}</div><div><strong>${r.ok ? 'Correct!' : 'Not quite. It is in ' + esc(q.loc)}</strong><span>${r.ok && r.hint ? 'Hint used, so the gap stays the same. ' : ''}Next review: ${gp(r.l)}</span></div></div>` +
        `<button class="rc-go" data-a="next">${R.i === R.q.length - 1 ? 'See result' : 'Next question'} →</button>`;
    } else h += '<div class="rc-sk"><button data-a="snz">⏰ Remind me later</button><button data-a="skip">Skip today</button></div>';
    return h;
  }
  function doneHTML() {
    const ok = R.res.filter(r => r.ok).length, p = Math.round(ok / R.q.length * 100);
    const msg = p === 100 ? 'Perfect memory! 🎉' : p >= 60 ? 'Nice work, keep it up' : 'Tough ones. They will come back soon';
    return `<div class="rc-sc"><div class="ring" style="--p:${p}"><div><b>${ok}/${R.q.length}</b><span>correct</span></div></div><p>${msg}</p></div><div class="rc-ls">` +
      R.q.map((q, k) => `<div><span class="m ${R.res[k].ok ? 'ok' : 'no'}">${R.res[k].ok ? '✓' : '✕'}</span><span class="t">${esc(q.name)}</span><span class="n">${gp(R.res[k].l)}</span></div>`).join('') +
      '</div><button class="rc-go" data-a="fin">Done</button>';
  }
  function setHTML() {
    const sel = (k, arr, f) => `<select data-k="${k}">${arr.map(v => `<option value="${v}"${S[k] == v ? ' selected' : ''}>${f(v)}</option>`).join('')}</select>`;
    const sw = k => `<label class="rc-sw"><input type="checkbox" data-k="${k}"${S[k] ? ' checked' : ''}><i></i></label>`;
    const row = (t, s, c) => `<div class="rc-r"><div><b>${t}</b>${s ? `<small>${s}</small>` : ''}</div>${c}</div>`;
    return '<div class="rc-set">' +
      row('Auto popup', 'Show the drill by itself', sw('on')) +
      row('How often', 'Gap between popups', sel('days', [1, 2, 3, 7], v => v === 1 ? 'Every day' : 'Every ' + v + ' days')) +
      row('Time of day', S.mode === 'time' ? 'Same time every time' : 'Any time 10:00 to 17:00', `<span class="rc-sg" style="--i:${S.mode === 'time' ? 0 : 1}"><button data-v="time" class="${S.mode === 'time' ? 'on' : ''}">Fixed</button><button data-v="random" class="${S.mode === 'random' ? 'on' : ''}">Random</button></span>`) +
      (S.mode === 'time' ? row('Show at', 'Popup appears after this time', `<input type="time" data-k="time" value="${S.time}">`) : '') +
      row('Questions', 'Per session', sel('n', [3, 5, 10], v => v)) +
      row('Dead stock', 'Include items idle for 365+ days', sw('dead')) +
      '<div class="rc-hn">The popup never opens right at app start. It waits 45 seconds, and only shows when you have not touched the screen for 20 seconds.</div></div>' +
      '<button class="rc-go" data-a="set">Save &amp; back</button>';
  }
  function rend() {
    const sub = showSet ? 'Settings' : 'Rare item memory drill';
    let c;
    if (showSet) c = setHTML();
    else if (!R || !R.q.length) c = '<div class="rc-e"><div class="big">🎉</div><b>All caught up</b>No items are due right now.<br>Upload a ledger or check back tomorrow.</div>';
    else if (R.i >= R.q.length) c = doneHTML();
    else c = qHTML();
    // Next / Done / Save and Remind / Skip buttons go to the fixed footer
    const k = c.search(/<button class="rc-go"|<div class="rc-sk">/);
    bx.innerHTML = '<div class="rc-stripe"></div><div class="rc-h"><div class="rc-lg">🧠</div><div class="rc-tt"><b>RECALL</b><span>' + sub + '</span></div>' +
      `<button class="rc-i${showSet ? ' on' : ''}" data-a="set" aria-label="Settings">⚙️</button><button class="rc-i" data-a="snz" aria-label="Close">✕</button></div>` +
      '<div class="rc-bd">' + (k < 0 ? c : c.slice(0, k)) + '</div>' +
      (k < 0 ? '' : '<div class="rc-ft">' + c.slice(k) + '</div>');
  }
  const hide = () => { $('rcBk').style.display = 'none'; document.body.style.overflow = ''; };
  const show = () => { showSet = false; $('rcBk').style.display = 'flex'; document.body.style.overflow = 'hidden'; rend(); };
  function answer(l) {
    const q = R.q[R.i], ok = l === q.loc, used = !!R.h, prev = (D.st[q.sap] || {}).l || 0;
    const nl = !ok ? 0 : used ? prev : Math.min(3, prev + 1);
    R.a = l; R.res[R.i] = { ok, hint: used, l: nl };
    D.st[q.sap] = { l: nl, d: Date.now() + GAP[nl] * DAY };
    try { navigator.vibrate && navigator.vibrate(ok ? 20 : [30, 40, 30]); } catch (e) {}
    sv(DK, D); rend();
    const rs = bx.querySelector('.rc-rs'); if (rs) rs.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function finish() { D.next = sched(S.days); D.dk = today(); D.snz = 0; sv(DK, D); }

  bx.addEventListener('click', e => {
    const t = e.target.closest('[data-a],[data-v]'); if (!t) return;
    if (t.dataset.v) { S.mode = t.dataset.v; save(); rend(); return; }
    const a = t.dataset.a;
    if (a === 'set') { showSet = !showSet; rend(); }
    else if (a === 'hint') { R.h = 1; rend(); }
    else if (a === 'o') answer(t.dataset.l);
    else if (a === 'next') { R.i++; R.a = null; R.h = 0; if (R.i >= R.q.length) finish(); rend(); }
    else if (a === 'skip') { D.next = sched(S.days); D.snz = 0; sv(DK, D); hide(); }
    else if (a === 'snz') { if (R && R.q.length && R.i < R.q.length) { D.snz = Date.now() + 4 * 36e5; sv(DK, D); } hide(); }
    else if (a === 'fin') hide();
  });
  bx.addEventListener('change', e => {
    const k = e.target.dataset.k; if (!k) return;
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (k === 'time' && !v) return;
    S[k] = (k === 'days' || k === 'n') ? +v : v;
    save();
    if (k === 'days') rend();
  });

  // ---------- when to show ----------
  const busy = () => document.querySelector('#scannerOverlay.open,#gpOv.show,.bp-back.open,.im-back.open,.lm-modal.open,.ph-sheet.open,#prmOv.on,#adminFrame') ||
    notifOpen || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
  function tick() {
    const now = Date.now();
    if (!S.on || !can('view') || !dataReady || !movList.length || document.visibilityState !== 'visible') return;
    if ($('rcBk').style.display === 'flex' || now - t0 < 45000 || now - touch < 20000 || now < D.next || now < D.snz || busy()) return;
    const q = pick(S.n);
    if (!q.length) { D.next = sched(1); sv(DK, D); return; }
    R = { q, i: 0, a: null, h: 0, res: [] };
    show();
  }
  setInterval(tick, 30000);

  // header button: open the drill any time
  if (can('view')) {
    const b = document.createElement('button');
    b.className = 'rc-btn'; b.textContent = '🧠'; b.setAttribute('aria-label', 'Recall drill');
    b.onclick = () => { R = { q: pick(S.n), i: 0, a: null, h: 0, res: [] }; show(); };
    document.querySelector('.user-area').prepend(b);
  }
})();
