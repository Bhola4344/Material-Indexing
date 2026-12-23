/* Main search aur Gate Pass search ke liye mic (voice search) addon */
(function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (document.getElementById('micBtn')) return;

  const style = document.createElement('style');
  style.textContent =
    '#micBtn{position:absolute;right:40px;top:50%;transform:translateY(-50%);width:30px;height:30px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--accent);display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .15s,color .15s}' +
    '#micBtn:active{transform:translateY(-50%) scale(.9)}#micBtn.live{color:var(--red)}#micBtn svg{width:19px;height:19px}' +
    '#searchWrap #clearSearch{right:74px}#searchWrap #searchBox{padding-right:74px}#searchWrap #searchBox:not(:placeholder-shown){padding-right:104px}#searchWrap #searchBox::placeholder{font-size:15px}' +
    '#gpOv .gp-sr button.gp-mic{right:42px;width:30px;padding:0}#gpOv .gp-sr button.gp-mic.live{color:var(--red)}#gpOv .gp-sr input{padding-right:80px}';
  document.head.appendChild(style);

  const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';

  const toast = m => { if (typeof showToast === 'function') showToast(m, 'red'); };

  /* ── sunne ke baad item master se milakar sahi karo ── */
  // yahan apne hisaab se jodo: 'jo galat likhta hai': 'sahi shabd'
  const ALIAS = { baring: 'bearing', wearing: 'bearing', belting: 'belt', walve: 'valve', wall: 'valve' };
  const FILL = new Set(['search', 'dikhao', 'dikha', 'chahiye', 'wala', 'wali', 'please', 'ka', 'ki', 'ke', 'hai', 'karo']);
  const NUM = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
    ek: 1, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, che: 6, chhe: 6, saat: 7, aath: 8, nau: 9,
    ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
    twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

  let cache = null;
  function data() {
    const list = typeof itemMaster !== 'undefined' ? itemMaster : [];
    if (cache && cache.list === list && cache.len === list.length) return cache;
    const vocab = new Map();
    const rows = list.map(i => {
      const name = String(i.name || '').toLowerCase();
      (name.match(/[a-z]{3,}/g) || []).forEach(w => vocab.set(w, (vocab.get(w) || 0) + 1));
      return { flat: name.replace(/[-\s\/]/g, ''), sap: String(i.sap) };
    });
    return (cache = { list, len: list.length, vocab, rows });
  }

  const has = (r, t) => r.flat.includes(t) || r.sap.includes(t);
  const sound = w => w[0] + w.slice(1).replace(/ph/g, 'f').replace(/ck|q|c/g, 'k').replace(/z/g, 's').replace(/w/g, 'v')
    .replace(/[aeiouyh]/g, '').replace(/(.)\1+/g, '$1');

  function dist(a, b) {
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const c = [i];
      for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      p = c;
    }
    return p[b.length];
  }

  // shabd master me nahi hai to sabse milta-julta shabd
  function fix(t, d) {
    if (/\d/.test(t) || t.length < 4 || d.rows.some(r => has(r, t))) return t;
    let best = t, top = 0;
    d.vocab.forEach((n, w) => {
      if (w[0] !== t[0] && sound(w) !== sound(t)) return;
      if (Math.abs(w.length - t.length) > 2) return;
      const e = dist(t, w), same = sound(w) === sound(t);
      if (e > (t.length >= 6 ? 2 : 1) && !(same && e <= 3)) return;
      const score = 100 - e * 20 + (same ? 15 : 0) + Math.min(n, 10);
      if (score > top) { top = score; best = w; }
    });
    return best;
  }

  // "six two zero five" → 6205, "s k f" → skf, "double zero" → 00
  function tokens(text, joinDigits) {
    const raw = text.toLowerCase().replace(/(\d),(?=\d)/g, '$1').replace(/[.?!,]+(\s|$)/g, ' ').split(/[\s\-]+/).filter(Boolean);
    const out = [];
    let prev = '', times = 1;
    for (let i = 0; i < raw.length; i++) {
      let w = raw[i], type = '';
      if (w === 'double' || w === 'triple') { times = w === 'double' ? 2 : 3; continue; }
      if (FILL.has(w)) continue;
      w = ALIAS[w] || w;
      if (w in NUM) {
        let n = NUM[w];
        if (n >= 20 && NUM[raw[i + 1]] > 0 && NUM[raw[i + 1]] < 10) n += NUM[raw[++i]];
        w = String(n); type = 'num';
      } else if (/^\d+$/.test(w)) type = joinDigits ? 'num' : '';
      else if (/^[a-z]$/.test(w)) type = 'abc';
      w = w.repeat(times); times = 1;
      if (type && type === prev) out[out.length - 1] += w; else out.push(w);
      prev = type;
    }
    return out;
  }

  // saare alternatives me se wo chuno jo master se sabse achha mile
  function pick(alts) {
    const d = data();
    let best = null;
    alts.forEach((a, rank) => [true, false].forEach(join => {
      const t = tokens(a, join).map(x => fix(x, d));
      if (!t.length) return;
      let most = 0, count = 0, row = null;
      d.rows.forEach(r => {
        const n = t.reduce((s, x) => s + (has(r, x) ? 1 : 0), 0);
        if (n > most) { most = n; count = 1; row = r; } else if (n && n === most) count++;
      });
      const score = (most / t.length) * 1000 + most * 100 + (count ? 10 : 0) - rank;
      if (!best || score > best.score) best = { score, t, most, row };
    }));
    if (!best) return '';
    // sab shabd ek saath na milein to jo milte hain wahi rakho
    const t = best.most && best.most < best.t.length ? best.t.filter(x => has(best.row, x)) : best.t;
    return t.join(' ');
  }

  /* ── SAP number: "3 series me 21843" → 3000021843, sirf "5065" → har series ── */
  // "series" ki koi bhi spelling: seris, seried, siris, sirij, serious, ceries...
  function isSeries(w) {
    if (/^(cities|siri)$/.test(w)) return true;
    // master ka apna shabd (jaise servo) series nahi maana jayega
    return /^(s|sh|c|z)[aeiouy]{1,2}r[a-z]{0,5}$/.test(w) && (w === 'series' || !data().vocab.has(w));
  }
  const SNUM = { do: '2', to: '2', tin: '3', tree: '3', free: '3', van: '1' };
  const SKIP = /\b(?:me|mein|main|may|mai|sap|code|number|item|no)\b/g;

  // sirf number wale bol → ek digit string, warna ''
  function digitsOf(text) {
    const t = tokens(text.toLowerCase().replace(SKIP, ' '), true);
    return t.length && t.every(x => /^\d+$/.test(x)) ? t.join('') : '';
  }

  function seriesOf(text) {
    const w = text.toLowerCase().replace(/(\d)(?=[a-z]{3})/g, '$1 ').replace(/([a-z]{3})(?=\d)/g, '$1 ').split(/[\s\-]+/);
    const at = w.findIndex(isSeries);
    if (at < 0) return null;
    let a = w.slice(0, at).join(' '), b = w.slice(at + 1).join(' ');
    if (!a.trim()) {                       // "series 5 me 11"
      const q = b.trim().split(/\s+/);
      a = q.shift() || '';
      b = q.join(' ');
    }
    const head = a.trim().split(/\s+/).map(w => SNUM[w] || w).join(' ');
    const pre = digitsOf(head), num = digitsOf(b);
    if (!/^[1-9]\d?$/.test(pre) || !num || pre.length + num.length > 10) return null;
    return { sap: pre + num.padStart(10 - pre.length, '0'), num };
  }

  // series (1 ya 2 digit) + zero + bola hua number
  function sameNumber(list, num) {
    const n = num.replace(/^0+(?=\d)/, '');
    return list.filter(i => {
      const sap = String(i.sap).trim();
      return sap.length === 10 && sap.endsWith(n) && /^[1-9]\d?0+$/.test(sap.slice(0, 10 - n.length));
    });
  }

  // number wala bol tha to yahin sambhal lo, warna false
  function numberSearch(alts, ui) {
    const list = typeof itemMaster !== 'undefined' ? itemMaster : [];
    if (!list.length) return false;
    const exists = sap => list.some(i => String(i.sap).trim() === sap);

    const ser = alts.map(seriesOf).filter(Boolean);
    if (ser.length) {
      const hit = ser.find(x => exists(x.sap));
      if (hit) { ui.openOne(hit.sap); say('SAP ' + hit.sap); return true; }
      ui.showList(sameNumber(list, ser[0].num), ser[0].sap);
      say(ser[0].sap + ' master me nahi hai');
      return true;
    }

    const nums = alts.map(digitsOf).filter(Boolean);
    if (!nums.length) return false;
    const full = nums.find(n => n.length === 10 && exists(n));
    if (full) { ui.openOne(full); say('SAP ' + full); return true; }

    // pehle wo andaaza jiska SAP ya description master me mile
    const look = n => {
      const bySap = sameNumber(list, n);
      const re = new RegExp('(^|\\D)' + n + '(\\D|$)');
      const byName = list.filter(i => !bySap.includes(i) && re.test(String(i.name)));
      return bySap.concat(byName);
    };
    const num = nums.find(n => look(n).length) || nums[0];
    const found = look(num);
    if (found.length === 1) { ui.openOne(String(found[0].sap).trim()); say('SAP ' + found[0].sap); }
    else { ui.showList(found, num); say(num + ': ' + found.length + ' item mile'); }
    return true;
  }

  const say = m => { if (typeof showToast === 'function') showToast(m, 'blue'); };

  /* ── series akeli bolo, phir number (ya "teen 518" ek saath) ── */
  const SERIES = { 2: '2|do|doh|dho|de|doo|two|to|too|tu', 3: '3|teen|tin|thin|three|tree|free', 5: '5|five|fiv|fife|paanch|panch',
    7: '7|seven|sev|sewan|saat|sat', 51: '51|ikyavan|ikyawan|ekyavan|ekaban|ekban|fifty one|five one' };
  const seriesCode = w => Object.keys(SERIES).find(c => new RegExp('^(?:' + SERIES[c] + ')$').test(w)) || '';
  const clean = t => t.toLowerCase().replace(/(\d),(?=\d)/g, '$1').replace(/[.?!,\-]+/g, ' ').replace(/\s+/g, ' ').trim();
  const toSap = (code, num) => num && code.length + num.length <= 10 ? { sap: code + num.padStart(10 - code.length, '0'), num } : null;

  // held = pehle boli hui series; needWord = akeli series ke saath "series" bolna zaroori (Gate Pass, warna wo qty hai)
  function voiceSeries(alts, held, needWord) {
    for (const a of alts) {                               // series + number ek saath
      const w = clean(a).split(' ');
      for (const k of [2, 1]) {
        const code = seriesCode(w.slice(0, k).join(' '));
        if (!code || w.length <= k) continue;
        const word = isSeries(w[k]);
        const rest = w.slice(k + (word ? 1 : 0)).filter(x => x !== 'dash' && x !== 'zero');
        const num = word ? digitsOf(rest.join(' ')) : rest.length === 1 && /^\d{2,}$/.test(rest[0]) ? rest[0] : '';
        const hit = toSap(code, num);
        if (hit) return hit;
      }
    }
    if (held && Date.now() - held.at < 12000) {           // series ke baad ab number
      for (const a of alts) { const hit = toSap(held.code, digitsOf(a)); if (hit) return hit; }
    }
    for (const a of alts) {                               // sirf series boli
      const w = clean(a).split(' ');
      const word = w.length > 1 && isSeries(w[w.length - 1]);
      if (needWord && !word) continue;
      const code = seriesCode((word ? w.slice(0, -1) : w).join(' '));
      if (code) return { wait: code };
    }
    return null;
  }

  function openSap(hit, ui) {
    const list = typeof itemMaster !== 'undefined' ? itemMaster : [];
    if (list.some(i => String(i.sap).trim() === hit.sap)) { ui.openOne(hit.sap); say('SAP ' + hit.sap); return; }
    ui.showList(sameNumber(list, hit.num), hit.sap);
    say(hit.sap + ' master me nahi hai');
  }

  // ek search box par mic lagao; showList batata hai ki number wali list kahan dikhani hai
  function addMic(box, scan, showList, setup) {
    const btn = document.createElement('button');
    btn.type = 'button';
    setup(btn);
    btn.setAttribute('aria-label', 'Speak to search');
    btn.innerHTML = MIC;
    scan.parentNode.insertBefore(btn, scan);

    const hint = box.placeholder;
    let rec = null, held = null;
    const type = v => { box.value = v; box.dispatchEvent(new Event('input', { bubbles: true })); };
    const ui = { showList, openOne: type };

    function done() {
      rec = null;
      btn.classList.remove('live');
      box.placeholder = hint;
    }

    function stop() {
      if (!rec) return;
      rec.onresult = rec.onerror = rec.onend = null;
      try { rec.abort(); } catch (e) {}
      done();
    }

    function start() {
      if (!SR) { toast('Is browser me voice search nahi chalta, Chrome me kholo'); return; }
      box.blur();
      rec = new SR();
      rec.lang = 'en-IN';
      rec.interimResults = true;
      rec.maxAlternatives = 5;
      rec.onresult = ev => {
        const res = ev.results[0];
        if (!res.isFinal) { box.placeholder = res[0].transcript; return; }
        const alts = Array.from(res, x => x.transcript.trim()).filter(Boolean);
        const hit = voiceSeries(alts, held);
        held = null;
        if (hit && hit.wait) {                            // number ke liye mic dobara chalu
          held = { code: hit.wait, at: Date.now() };
          say('Series ' + hit.wait + ', number bolo');
          rec.onend = () => { done(); start(); };
          return;
        }
        if (hit) return openSap(hit, ui);
        if (numberSearch(alts, ui)) return;
        const text = pick(alts);
        if (!text) return;
        type(text);
        if (typeof showToast === 'function') showToast('Suna: ' + alts[0] + (text !== alts[0].toLowerCase() ? ' → ' + text : ''), 'blue');
      };
      rec.onerror = ev => {
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') toast('Mic ki permission do');
        else if (ev.error === 'no-speech') toast('Awaaz nahi aayi, dobara bolo');
        else if (ev.error !== 'aborted') toast('Mic me dikkat: ' + ev.error);
      };
      rec.onend = done;
      try {
        rec.start();
        btn.classList.add('live');
        type('');
        box.placeholder = 'Sun raha hoon…';
      } catch (e) { done(); }
    }

    btn.addEventListener('click', () => { held = null; rec ? stop() : start(); });
    scan.addEventListener('click', stop);
    box.addEventListener('focus', stop);
    stop.start = () => { if (!rec) { held = null; start(); } };
    return stop;
  }

  /* ── main search ── */
  const box = document.getElementById('searchBox');
  const scan = document.getElementById('scanBtn');
  let stopMain = () => {};
  if (box && scan) {
    stopMain = addMic(box, scan, (items, query) => {
      box.value = query;
      document.getElementById('clearSearch').classList.add('visible');
      resetToEmptyState();
      openDropdown(items.slice(0, 25), query);
    }, btn => { btn.id = 'micBtn'; });

    // awaaz se search me box focus me nahi hota, isliye bahar tap par list yahan se band hoti hai
    document.addEventListener('pointerdown', e => {
      if (document.activeElement !== box && !e.target.closest('#dropdown,#searchWrap') && typeof closeDropdown === 'function') closeDropdown();
    });
  }

  /* ── mic auto-on setting (scanner ⚙️ me, "Auto-open on login" ke neeche) ── */
  const MOBILE = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent) || matchMedia('(hover: none) and (pointer: coarse)').matches;
  const AUTO = { main: ['micAutoMain', false, 'Mic auto-on: Main search'], gp: ['micAutoGp', true, 'Mic auto-on: Gate Pass'] };
  const autoOn = k => { const v = localStorage.getItem(AUTO[k][0]); return v === null ? AUTO[k][1] : v === 'true'; };

  const anchor = document.getElementById('autoOpenScannerToggle');
  let after = anchor && anchor.closest('.scan-settings-row');
  if (after) Object.keys(AUTO).forEach(k => {
    const row = document.createElement('div');
    row.className = 'scan-settings-row';
    row.innerHTML = '<span class="scan-settings-label">' + AUTO[k][2] + '</span><label class="scan-switch"><input type="checkbox"><span class="scan-slider"></span></label>';
    const input = row.querySelector('input');
    input.id = AUTO[k][0] + 'Toggle';
    input.checked = autoOn(k);
    input.addEventListener('change', () => localStorage.setItem(AUTO[k][0], input.checked ? 'true' : 'false'));
    after.after(row);
    after = row;
  });

  // main search: app khulne par ek baar; scanner khula ho to uske band hone ke baad
  if (box && scan && MOBILE && autoOn('main')) {
    const isOpen = (id, cls) => { const el = document.getElementById(id); return !!el && el.classList.contains(cls); };
    let ready = 0;
    const cancel = () => { clearInterval(wait); document.removeEventListener('pointerdown', touched, true); };
    const touched = e => { if (!e.target.closest('#scannerOverlay')) cancel(); };   // user kuch aur karne laga to auto mic nahi
    const wait = setInterval(() => {
      if (isOpen('gpOv', 'show') || box.value) return cancel();
      if (document.hidden || isOpen('scannerOverlay', 'open')) { ready = 0; return; }
      if (++ready < 3) return;
      cancel();
      stopMain.start();
    }, 400);
    document.addEventListener('pointerdown', touched, true);
  }

  /* ── gate pass search: item + qty + From/To, bol kar ──
     Indexing ko chhede bina: list ke row par click aur fields me value daal kar */
  const gp = document.getElementById('gpOv');
  const Q = gp && gp.querySelector('.gp-sr input');
  const SC = gp && gp.querySelector('.gp-sr button');
  const DD = document.querySelector('.gp-dd');
  if (Q && SC && DD) gatePass();

  function gatePass() {
    const $$ = s => Array.from(gp.querySelectorAll(s));
    const [FR, TO] = $$('.gp-s');
    let pending = null;   // search hua item, abhi add nahi: {qty, from, to}
    let last = null;      // abhi abhi add hua item
    let noAuto = false, snap = null, on = false, rec = null, quiet = 0;
    const hint = Q.placeholder;

    const rows = () => $$('.gp-it').map(el => {
      const [f, t] = el.querySelectorAll('.gp-rt select');
      return { el, sap: el.querySelector('.gp-sap').textContent.trim(), f, t, q: el.querySelector('.gp-q input') };
    });
    const set = (field, value, type) => { field.value = value; field.dispatchEvent(new Event(type, { bubbles: true })); };
    const results = () => DD.style.display === 'none' && !pending ? [] : Array.from(DD.querySelectorAll('.dd-item'));
    const tell = () => {
      const r = last && findLast();
      if (r) say(r.el.querySelector('.gp-n').textContent + ' · qty ' + r.q.value + ' · ' + r.f.value + ' → ' + r.t.value);
    };
    const findLast = () => { const all = rows(); return all[last.i] && all[last.i].sap === last.sap ? all[last.i] : all.find(r => r.sap === last.sap); };

    // dropdown me option ki value kuch bhi ho (N001 / "N001 - Main Store" / C34), sahi wala dhundo
    const NAMES = { N001: /N001|MAIN/i, N004: /N004|C[\s-]?34/i, N007: /N007|C[\s-]?3(?!\d)/i };
    function optionOf(sel, code) {
      const list = Array.from(sel.options);
      const o = list.find(x => (x.value + ' ' + x.text).toUpperCase().includes(code)) || list.find(x => NAMES[code].test(x.value + ' ' + x.text));
      return o ? o.value : null;
    }
    function setLoc(sel, code) {
      const val = optionOf(sel, code);
      if (val == null) { say(code + ' list me nahi mila'); return; }
      set(sel, val, 'change');
    }
    const codeOf = val => Object.keys(NAMES).find(c => NAMES[c].test(val)) || val;

    function apply(v) {
      let r = findLast();
      if (!r) return;
      const i = rows().findIndex(x => x.el === r.el);
      const again = () => rows()[i];      // change par list dobara ban sakti hai
      if (v.qty != null) { set(r.q, Math.round((last.base + v.qty) * 1000) / 1000, 'input'); r = again(); }
      const order = v.from && codeOf(r.t.value) === v.from ? ['to', 'from'] : ['from', 'to'];
      order.forEach(side => {
        if (!v[side]) return;
        setLoc(side === 'from' ? r.f : r.t, v[side]);
        r = again();
      });
      last.i = i;
    }

    // list par tap ho ya mic se click: add se pehle aur baad me
    DD.addEventListener('click', e => {
      if (!e.target.closest('.dd-item')) return;
      const v = pending || {};
      snap = { v, old: rows().map(r => +r.q.value), f: FR.value, t: TO.value };
      if (v.from) FR.value = optionOf(FR, v.from) ?? FR.value;
      if (v.to) TO.value = optionOf(TO, v.to) ?? TO.value;
    }, true);
    DD.addEventListener('click', () => {
      if (!snap) return;
      const { v, old, f, t } = snap;
      snap = null; FR.value = f; TO.value = t; pending = null;
      const now = rows();
      const i = now.length > old.length ? now.length - 1 : now.findIndex((r, k) => +r.q.value !== old[k]);
      if (i < 0) return;
      const r = now[i];
      last = { sap: r.sap, i, base: old[i] || 0, merged: i < old.length };
      apply(v);
      tell();
    });

    function gpList(items, query) {
      const q = String(query);
      const full = itemMaster;
      const exact = items.every(i => String(i.sap).includes(q) || String(i.name).includes(q));
      noAuto = !exact;                    // bola hua series wala SAP master me nahi
      try {
        itemMaster = items.slice(0, 25);
        set(Q, exact ? q : q.replace(/^[1-9]\d?0+/, ''), 'input');
      } finally { itemMaster = full; }
    }

    /* ── bola hua samajhna ── */
    const WORDS = { ...NUM, do: 2, paanch: 5, das: 10, dus: 10, pandrah: 15, bees: 20, pachis: 25, tees: 30, chalis: 40, pachas: 50, sau: 100 };
    const UNIT = 'nag|nug|pcs|pc|piece|pieces|peace|nos|qty|qt|quantity|set|chahiye';
    const N = '(\\d+(?:\\.\\d+)?|' + Object.keys(WORDS).join('|') + ')';
    const val = w => (w in WORDS ? WORDS[w] : +w);

    /* ── Gate Pass ke voice rules ── */
    // item search sirf inse: item / naya / new / add new / add naya / search naya
    const NEW = /\b(?:(?:add|ad|aid|and|ed|search|serch|sarch|surch)\s+(?:a\s+)?)?(?:new|neu|knew|naya|nayaa|nya|naiya|neya|niya|nia|nayi|naye)\b(?:\s+(?:items?|itam|aitem|aitam|iten|atom)\b)?|(?<!\b(?:pehla|dusra|doosra|teesra|tisra|thisra|chautha|first|second|third|ek|sab|all)\s)\b(?:item|itam|aitem|aitam|iten|atom)\b/g;
    // poora form saaf: clear / reset (akela bhi), delete / remove ke saath "all / sab / form" zaroori
    const CLR = '(?:clear|cleer|clare|clar|claer|cler|klear|kleer|klier|klar|clr|clia|cliar|kilear|klr|clean|reset|resett|re set|rest|re sit|resit|reeset|riset|risat|risit|resat|reshet)';
    const DEL = '(?:del|delt|dlt|delete|delet|dilit|dilet|delit|remove|hatao|hata)';
    const ALL = '(?:all|aal|ol|oll|hall|sab|sara|saara|pura|poora|form|from|farm|foram|forum|forn|fom|frm|foarm|phorm|foam|firm|only|onli|list)';
    const TAIL = '(?:\\s+(?:' + ALL + '|to|kar|karo|kardo|karde|kare|kr|do|de|dijiye|item|items))*';
    const CLEAR = new RegExp('^(?:ok\\s+)?(?:(?:' + ALL + '|item|items)\\s+)*(?:' + CLR + TAIL + '|' + DEL + TAIL + '\\s+' + ALL + TAIL + ')$');
    const ALL_DEL = new RegExp('^(?:ok\\s+)?(?:' + ALL + '\\s+)+(?:item\\s+|items\\s+)?' + DEL + TAIL + '$');
    const isClear = t => { const x = t.toLowerCase().replace(/[.?!,\-]+/g, ' ').replace(/\s+/g, ' ').trim(); return CLEAR.test(x) || ALL_DEL.test(x); };

    /* location sirf teen: N001 (main store), N004 (C34, sub store), N007 (C3) */
    const C = '\\b(?:c|see|sea|si)\\s*';
    const Z = '(?:(?:0|zero|oh|o|double|triple)\\s*)';
    const D = { N001: '(?:1|one|van|won)', N004: '(?:4|four|for)', N007: '(?:7|seven)' };
    const LOC = [
      ['N004', C + '(?:34|thirty\\s*four|three\\s*four|3\\s+4)\\b'],
      ['N007', C + '(?:3|three|tree)\\b'],
      ['N004', '\\bsu?[ab]\\s*store\\b'],
      ['N001', '\\b(?:(?:main|mein|men|bada)\\s*(?:store|stor)|main(?=\\s+(?:se|from|to)\\b))\\b']
    ];
    Object.keys(D).forEach(code => {
      LOC.push([code, '\\b(?:n|en|yen)\\s*' + Z + '*' + D[code] + '\\b']);
      LOC.push([code, '\\b(?:and|an|in|m)\\s*' + Z + '+' + D[code] + '\\b']);
    });
    // bina N ke "001", "double zero seven" (series wale bol me nahi, wahan ye item number hai)
    const BARE = Object.keys(D).map(code => [code, '\\b(?:00|zero\\s*zero|double\\s*(?:zero|o|0))\\s*' + D[code] + '\\b']);
    // from/to/se ke saath akela number bhi location hai
    const NEAR = { 1: 'N001', one: 'N001', 4: 'N004', four: 'N004', 34: 'N004', 3: 'N007', three: 'N007', 7: 'N007', seven: 'N007' };
    const UNIT_RE = new RegExp('^(?:' + UNIT + '|ke)$');

    function parse(text) {
      let s = ' ' + text.toLowerCase().replace(/[,?!\-]+|\.(?!\d)/g, ' ').replace(/\bform\b/g, 'from').replace(/(n\s*00[147])\s*(?:2|to|tu)\s*(?=n\s*0)/g, '$1 to ').replace(/\bthirty four\b/g, '34').replace(/\s+/g, ' ') + ' ';
      const v = { qty: null, from: '', to: '', add: false, fresh: false, cmd: '', pos: -1 };
      const series = s.split(' ').some(x => x && isSeries(x));
      (series ? LOC : LOC.concat(BARE)).forEach(([code, src]) => { s = s.replace(new RegExp(src, 'g'), ' @' + code + ' '); });

      const w = s.split(/\s+/).filter(Boolean), free = [];
      // "to" kabhi "2 / tu / too" sunai deta hai
      w.forEach((x, i) => {
        if (/^(2|two|tu|too)$/.test(x) && (w[i + 1] || '')[0] === '@' && (i === 0 || w[i - 1][0] === '@')) w[i] = 'to';
      });
      w.forEach((x, i) => {
        const prev = w[i - 1] || '', next = w[i + 1] || '', after = w[i + 2] || '';
        if (!(x in NEAR) || UNIT_RE.test(next) || (next && isSeries(next))) return;
        if (/^(from|to)$/.test(prev) || (prev === 'se' && (w[i - 2] || '')[0] === '@') || /^(se|from|ko|tak)$/.test(next) || (next === 'to' && (after[0] === '@' || after in NEAR))) w[i] = '@' + NEAR[x];
      });

      for (let i = 0; i < w.length; i++) {
        if (w[i][0] !== '@') continue;
        const code = w[i].slice(1), prev = w[i - 1], next = w[i + 1];
        let side = '';
        if (prev === 'from' || /^(se|from)$/.test(next)) side = 'from';
        else if (prev === 'to' || /^(ko|me|mein|main|tak|bhejna|bhejo)$/.test(next)) side = 'to';
        else if (next === 'to' && w.slice(i + 2).some(x => x[0] === '@')) side = 'from';
        if (side) v[side] = code; else free.push(code);
        if (/^(se|from|ko|me|mein|main|tak|to)$/.test(next)) w[i + 1] = '';
        if (/^(from|to)$/.test(prev)) w[i - 1] = '';
        w[i] = '';
      }
      free.forEach(code => {
        if (free.length > 1 && !v.from) v.from = code; else if (!v.to) v.to = code; else v.from = code;
      });
      s = ' ' + w.filter(Boolean).join(' ') + ' ';

      const take = re => { s = s.replace(re, (m, n) => { v.qty = val(n); return ' '; }); };
      take(new RegExp('\\b(?:qty|qt|quantity|qnty|q t y|cutie)\\s*' + N + '\\b(?:\\s*(?:' + UNIT + ')\\b)?'));
      if (v.qty == null) take(new RegExp('\\b(?=(?:\\d{1,3}|[a-z]+)\\b)' + N + '\\s*(?:' + UNIT + ')\\b'));

      // naya item bolne ke saare tareeke: ye item ka naam nahi hai
      const fresh = () => { v.fresh = true; return ' '; };
      s = s.replace(/\b(?:aik|eik)\b/g, 'ek');          // "ek" sirf qty hai
      s = s.replace(/\b(?:search|serch|sarch|surch)\b(?!\s+(?:a\s+)?(?:new|naya))/g, ' ');
      s = s.replace(NEW, fresh)
        .replace(/\bset\s+(?:karo|kar do|kardo|ho\s*(?:jaye|jaaye|jao|gaya))\b/g, ' ')
        .replace(/\b(?:(?:add|ad|aid)(?:\s+kar(?:o| do)?|\s+kardo)?|ok|okk|oke|okey|okay|haan|yes|done|(?:theek|thik|thick|sahi)(?:\s+hai)?)\b/g, () => { v.add = true; return ' '; })
        .replace(/\b(?:bhej(?:na|o| do)?|kar do|kardo|karo)\b/g, ' ');
      if (v.qty != null || v.from || v.to) s = s.replace(/\b(?:set|ho|jaye|jaaye|jao|location|store|kar|rakho|lagao|bhi|and|hai)\b/g, ' ');
      s = s.replace(/\s+/g, ' ').trim()
        .replace(/^(?:(?:aur|phir|fir|se|ko|to(?!\s+(?:ke\s+)?se))\b\s*)+|(?:\s*\b(?:aur|phir|fir|se|ko|to|me|mein|wala))+$/g, '').trim();

      if (/^(?:bas|band|band ho jao|stop|mic band)$/.test(s)) v.cmd = 'stop';
      else if (/^(?:nahi|nahin|no|galat|cancel|hatao|hata do|remove|delete)(?: hai)?$/.test(s)) v.cmd = 'cancel';
      else {
        const p = ['pehla|pehle|pahla|first|number (?:1|one|ek)', 'dusra|doosra|dusara|doosara|dusre|second|number (?:2|two|do)',
          'teesra|tisra|thisra|tisara|teesara|teesre|third|number (?:3|three|teen)', 'chautha|chotha|fourth|number (?:4|four|char)']
          .findIndex(x => new RegExp('^(?:' + x + ')(?: (?:wala|number|no|item|select))*$').test(s));
        if (p >= 0) v.pos = p;
      }
      // "1816 3 series" ko "3 series 1816"
      s = s.replace(/^(\d{3,})\s+(\d{1,2})\s*(?:ke\s+)?(?:series|seris|siris)$/, '$2 series $1');
      v.item = v.cmd || v.pos >= 0 ? '' : s;
      return v;
    }

    function choose(k) {
      const list = results();
      if (list[k]) list[k].click();
      else say('List me wo number nahi hai');
    }

    /* "person name amit kumar" → naam wala box */
    const PERSON = /^(?:(?:ok|add)\s+)?(?:person|persan|persen|parson|pearson|prson|pershan|purson)(?:s)?(?:\s*(?:ka|ke))?(?:\s*(?:name|nem|neme|naam|nam))?(?![a-z])\s*(.*)$/i;
    let waitName = false;   // sirf "person name" bola, naam agli baar aayega
    function personBox() {
      const all = $$('input').filter(x => !x.closest('.gp-sr,.gp-it') && /^(text|search)?$/.test(x.getAttribute('type') || ''));
      return all.find(x => /person|name|naam/i.test([x.id, x.name, x.className, x.placeholder, x.getAttribute('aria-label')].join(' '))) || all[0];
    }
    function setPerson(raw) {
      const name = raw.replace(/^(?:(?:is|hai|likho|likh do)\s+)+/i, '').replace(/(?:\s+(?:hai|likho|likh do|likh|set karo|karo|dalo|daal do))+$/i, '')
        .replace(/[.?!,]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b[a-z]/g, c => c.toUpperCase());
      waitName = !name;
      if (!name) return say('Naam bolo');
      const el = personBox();
      if (!el) return say('Naam wala box nahi mila');
      set(el, name, 'input');
      el.dispatchEvent(new Event('change', { bubbles: true }));
      say('Person: ' + name);
    }

    // form ke saare item hatao (From, To aur naam waise hi rehte hain)
    function clearAll() {
      const total = rows().length;
      for (let n = total; n > 0 && rows().length; n--) rows()[0].el.querySelector('[data-a="d"]').click();
      pending = last = held = null; waitName = waiting = false;
      set(Q, '', 'input');
      say(total ? 'Form clear ✓' : 'Form pehle se khali hai');
    }

    /* qty: "do", "eek", "qty 5", "1,00,000", "do hazar", "ek lakh" */
    const QW = { ...WORDS, eek: 1, aik: 1, doo: 2, doh: 2, two: 2, to: 2, too: 2, tin: 3, for: 4, cheh: 6, sat: 7,
      gyarah: 11, barah: 12, terah: 13, chaudah: 14, solah: 16, satrah: 17, atharah: 18, unnis: 19, pachaas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90 };
    const MULT = { sau: 100, so: 100, hundred: 100, hazar: 1000, hazaar: 1000, hajar: 1000, thousand: 1000, lakh: 100000, lac: 100000, lakhs: 100000, crore: 10000000 };
    function qtyOf(text) {
      const w = clean(text).replace(/^(?:(?:qty|qt|qnty|quantity|q t y|cutie)\s*)+/, '')
        .replace(new RegExp('(?:\\s+(?:' + UNIT + '|kar|karo|kar do|hai))+$'), '').split(' ').filter(Boolean);
      if (!w.length) return null;
      if (w.length > 1 && w.some(x => x === 'to' || x === 'too')) return null;   // "5 to 7" qty nahi
      if (w.length > 1 && w.every(x => QW[x] >= 0 && QW[x] < 10)) return +w.map(x => QW[x]).join('');
      let total = 0, cur = 0;
      for (const x of w) {
        if (/^\d{1,9}(\.\d+)?$/.test(x)) cur += +x;
        else if (x in MULT) { if (MULT[x] === 100) cur = (cur || 1) * 100; else { total += (cur || 1) * MULT[x]; cur = 0; } }
        else if (x in QW) cur += QW[x];
        else return null;
      }
      return total + cur;
    }

    let held = null;   // "teen series" bola, ab number aayega
    const listOpen = () => DD.style.display !== 'none' && !!DD.querySelector('.dd-item');
    const ui = { showList: gpList, openOne: x => set(Q, x, 'input') };

    // item sirf dikhao, select user khud karega; extra (qty/From/To) select hote hi lagega
    function search(run, extra) {
      const carry = pending && !listOpen() ? pending : {};
      pending = last = null; noAuto = false;
      run();
      pending = Object.assign(carry, extra);
      if (listOpen()) waiting = false;
    }

    /* "007", "07", "n zero 7", "jero 7", "n7" → n007; akela 1 / 4 / 7 = jaha maal ja raha hai (To) */
    const LOCNUM = { 1: '1', one: '1', 4: '4', four: '4', for: '4', 7: '7', seven: '7' };
    const ZLOC = /\b(?:(?:n|en|yen)\s*)?(?:(?:double\s*)?(?:0|o|oh|zero|jero|zeero|ziro|jiro)\s*){1,3}(1|4|7|one|four|for|seven)\b/gi;
    const NLOC = /\b(?:n|en|yen)\s*(1|4|7|one|four|seven)\b/gi;
    function asLocation(text) {
      const one = clean(text);
      if (/^(?:1|4|7|one|four|seven)$/.test(one)) return 'to n00' + LOCNUM[one];
      const to = (m, d) => ' n00' + LOCNUM[d.toLowerCase()] + ' ';
      // "4 to 7", "1 se 4" ya judkar suna "004007" = From aur To
      const pair = one.match(/^(1|4|7|one|four|seven)\s*(?:to|se|too|tu)\s*(1|4|7|one|four|for|seven)$/) || one.match(/^00?([147])\s*2?\s*00?([147])$/);
      if (pair) return 'n00' + LOCNUM[pair[1]] + ' to n00' + LOCNUM[pair[2]];
      return text.replace(ZLOC, to).replace(NLOC, to).replace(/\s+/g, ' ').trim();
    }

    function setExtra(extra) {
      // location turant upar wale From/To me bhi dikhe
      [[FR, extra.from], [TO, extra.to]].forEach(([sel, code]) => { if (code) sel.value = optionOf(sel, code) ?? sel.value; });
      if (listOpen()) { pending = Object.assign(pending || {}, extra); say(extra.qty != null ? 'Qty ' + extra.qty + ' · ab item select karo' : 'Ab item select karo'); }
      else if (last && findLast()) { apply(extra); tell(); }
      else {
        pending = Object.assign(pending || {}, extra);
        if (extra.from) setLoc(FR, extra.from);
        if (extra.to) setLoc(TO, extra.to);
        say(extra.qty != null ? 'Qty ' + extra.qty + ' yaad rakhi, ab item bolo' : 'From ' + FR.value + ' → To ' + TO.value);
      }
    }

    // agla item: "add new / ad ne / naya / new / na" ("na", "ne" sirf shuru me, warna wo aam shabd hain)
    const NEXT = /\b(?:add|ad|aid|and|ed)\s+(?:new|neu|nu|ne|na|naya)\b|\b(?:new|neu|knew|naya|nayaa|nya|naiya|neya|niya|nayi|naye)\b|^\s*(?:na|ne)\b/gi;
    let waiting = false;   // "naya" bol diya, ab item ka naam aana hai

    function handle(alts) {
      if (alts.some(isClear)) return clearAll();
      const person = alts.map(a => a.trim().match(PERSON)).find(Boolean);
      if (person) return setPerson(person[1]);
      if (/^(?:bas|band|stop|mic band)$/.test(clean(alts[0]))) return stop();
      if (waitName) return setPerson(alts[0]);

      const fresh = alts.some(a => a.search(NEXT) >= 0);
      if (fresh) {
        alts = alts.map(a => a.replace(NEXT, ' ').replace(/^\s*(?:items?|aitem)\b/i, ' ').trim()).filter(Boolean);
        waiting = true; pending = last = held = null;
        set(Q, '', 'input');
        if (!alts.length) return say('Item ka naam ya number bolo');
      }
      // form khali ho, "naya" bola ho ya list khuli ho tabhi item search
      const allowed = waiting || !rows().length || listOpen() || !!held;
      const blocked = () => say('Naya item ke liye "naya" ya "add new" bolo');

      const hit = voiceSeries(alts, held, true);
      held = null;
      if (hit && !allowed) return blocked();
      if (hit && hit.wait) { held = { code: hit.wait, at: Date.now() }; say('Series ' + hit.wait + ', number bolo'); return; }
      if (hit) return search(() => openSap(hit, ui), {});

      alts = alts.map(asLocation);
      for (const a of alts) {
        const q = qtyOf(a);
        if (q != null && q < 1e9) return setExtra({ qty: q });
      }

      const all = alts.map(parse);
      const weight = v => (v.qty != null) + !!v.from + !!v.to;
      const v = all.reduce((a, b) => (weight(b) > weight(a) ? b : a));
      const extra = {};
      if (v.qty != null) extra.qty = v.qty;
      if (v.from) extra.from = v.from;
      if (v.to) extra.to = v.to;
      if (v.from && v.to) [[FR, v.from], [TO, v.to]].forEach(([sel, code]) => { sel.value = optionOf(sel, code) ?? sel.value; });

      // location/qty ke saath bacha hua faltu shabd item nahi hai
      if (v.item && weight(v) && !/\d/.test(v.item)) {
        const d = data();
        if (!tokens(v.item, true).some(t => t.length > 2 && d.rows.some(r => has(r, fix(t, d))))) v.item = '';
      }
      if (!v.item) { if (weight(v)) setExtra(extra); return; }
      if (!allowed) return blocked();

      // baaki sab kuch item search, bilkul main search jaisa
      const texts = all.map(x => x.item).filter(Boolean);
      search(() => {
        if (numberSearch(texts, ui)) return;
        const t = pick(texts);
        if (t) { set(Q, t, 'input'); say('Suna: ' + alts[0]); }
      }, extra);
    }

    /* ── mic: ek baar dabao, "bas" bolne ya dobara dabane tak chalu ── */
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gp-mic';
    btn.setAttribute('aria-label', 'Speak to search');
    btn.innerHTML = MIC;
    SC.parentNode.insertBefore(btn, SC);

    // scanner se gap bilkul main search jitna: wahan ka naap lekar yahan lagao
    function alignMic() {
      const m = document.getElementById('micBtn'), s = document.getElementById('scanBtn'), box = btn.offsetParent;
      if (!box) return;
      const mid = el => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
      const gap = m && s && m.offsetWidth && s.offsetWidth ? mid(s) - mid(m) : 34;
      const br = box.getBoundingClientRect();
      const right = Math.round(br.right - (box.offsetWidth - box.clientWidth - box.clientLeft) - (mid(SC) - gap) - btn.offsetWidth / 2);
      btn.style.right = right + 'px';
      Q.style.paddingRight = (right + btn.offsetWidth + 6) + 'px';
    }
    window.addEventListener('resize', alignMic);

    function stop() {
      on = false;
      if (rec) { rec.onresult = rec.onerror = rec.onend = null; try { rec.abort(); } catch (e) {} rec = null; }
      btn.classList.remove('live');
      Q.placeholder = hint;
    }

    function listen() {
      if (!on) return;
      rec = new SR();
      rec.lang = 'en-IN';
      rec.interimResults = true;
      rec.maxAlternatives = 5;
      rec.onresult = ev => {
        const res = ev.results[0];
        if (!res.isFinal) { Q.placeholder = res[0].transcript; return; }
        quiet = 0;
        Q.placeholder = 'Sun raha hoon…';
        const alts = Array.from(res, x => x.transcript.trim()).filter(Boolean);
        if (alts.length) handle(alts);
      };
      rec.onerror = ev => {
        if (ev.error === 'no-speech') { if (++quiet >= 8) { stop(); say('Mic band ho gaya'); } return; }
        if (ev.error === 'aborted') return;
        stop();
        toast(ev.error === 'not-allowed' || ev.error === 'service-not-allowed' ? 'Mic ki permission do' : 'Mic me dikkat: ' + ev.error);
      };
      rec.onend = () => { rec = null; if (on) setTimeout(() => { if (on && !rec) listen(); }, 250); };
      try { rec.start(); } catch (e) { stop(); }
    }

    function start() {
      if (on || !SR) return;
      stopMain();
      Q.blur();
      on = true; quiet = 0;
      btn.classList.add('live');
      Q.placeholder = 'Sun raha hoon…';
      listen();
    }
    btn.addEventListener('click', () => {
      if (on) return stop();
      if (!SR) return toast('Is browser me voice search nahi chalta, Chrome me kholo');
      start();
    });
    // search box ya scan chhua to mic band
    let timer = 0, resume = false;
    const off = () => { clearTimeout(timer); resume = false; stop(); };
    SC.addEventListener('click', off);
    Q.addEventListener('pointerdown', off);
    Q.addEventListener('keydown', off);
    Q.addEventListener('input', e => { if (e.isTrusted) pending = null; });   // haath se likha to purani baat bhool jao
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { resume = on; stop(); }
      else if (resume && gp.classList.contains('show')) start();
    });
    document.addEventListener('pointerdown', e => {
      if (!e.target.closest('.gp-dd,.gp-sr')) DD.style.display = 'none';
    });
    // gate pass khulte hi mic chalu, band hote hi mic band
    let open = false;
    // auto mic sirf mobile me aur setting on ho tab; warna mic button dabane se
    function sync() {
      const now = gp.classList.contains('show');
      if (now) { requestAnimationFrame(alignMic); setTimeout(alignMic, 350); }
      if (now === open) return;
      open = now;
      if (open) { stopMain(); if (MOBILE && autoOn('gp')) timer = setTimeout(start, 400); }
      else { off(); pending = last = held = null; waitName = waiting = false; DD.style.display = 'none'; }
    }
    new MutationObserver(sync).observe(gp, { attributes: true, attributeFilter: ['class'] });
    sync();
  }
})();
