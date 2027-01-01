/* Main search aur Gate Pass search ke liye mic (voice search) addon */
(function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (document.getElementById('micBtn')) return;

/* ══ mobile keyboard: sirf tab khule jab haath se text box par tap ho ══ */
(() => {
  if (!(/Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent) || matchMedia('(hover: none) and (pointer: coarse)').matches)) return;
  const isText = el => !!el && (el.isContentEditable || el.tagName === 'TEXTAREA' ||
    (el.tagName === 'INPUT' && !/^(?:button|submit|reset|checkbox|radio|file|range|color|hidden|image)$/i.test(el.type)));
  let tapped = null, at = 0;
  document.addEventListener('pointerdown', e => {
    if (!e.isTrusted) return;
    const label = e.target.closest && e.target.closest('label');
    tapped = (label && label.control) || e.target;
    at = Date.now();
  }, true);
  const allowed = el => !isText(el) || el === document.activeElement || (el === tapped && Date.now() - at < 1500);
  const focus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (...a) { if (allowed(this)) return focus.apply(this, a); };
  [HTMLInputElement, HTMLTextAreaElement].forEach(C => {
    const select = C.prototype.select;
    C.prototype.select = function (...a) { if (allowed(this)) return select.apply(this, a); };
  });
})();

/* ══ save / undo bolne ke saare roop (har jagah yahi chalte hain) ══ */
const SAVE_W = '(?:save|sav|saves|saved|saev|seve|sev|shev|sef|seif|saif|safe|shave|sabe|सेव|सेफ)';
const SAVE_END = '(?:it|location|lokation|loc|form|karo|kar|kr|kro|car|kare|kardo|krdo|karde|karden|karen|karein|kariye|karna|kijiye|do|de|dena|dijiye|dijiyega|na|ji|please|plz|करो|कर|दो|दे|कीजिए)';
const SAVE_CMD = new RegExp('^(?:(?:ab|bhai|please|plz|ok|okay|haan|isko|ise|ye|yeh|location|lokation|loc|physical|stock|form|remark) )*' + SAVE_W + '(?: ?' + SAVE_END + ')*$');
const UNDO_CMD = /^(?:(?:ab|bhai|please|plz|ok|isko|ise|ye|yeh|save|location|physical|stock|last) )*(?:undo|un do|undoo|undu|andu|ando|and do|anddo|on do|unto|wapas|vapas|wapis|waapas|pehle jais[ae]|pahle jais[ae]|अंडू|अनडू|वापस)(?: ?(?:it|karo|kar|kr|car|kardo|karde|karen|do|de|dena|dijiye|lo|lao|le|aao|please|plz|करो|कर|दो))*$/;
const DRAFT = [];   // form me bola hua, jo abhi save nahi hua: {alive, back}

/* ══ apna confirmation popup (browser wale confirm() ki jagah) ══ */
let uCfmClose = null;
function uConfirm({ title, text = '', ok = 'Save karein', icon = '💾', danger = false }) {
  if (uCfmClose) uCfmClose(false);
  return new Promise(done => {
    const d = document.createElement('div');
    d.id = 'uCfm';
    d.innerHTML = '<style>#uCfm{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(15,10,40,.6);font-family:Inter,sans-serif}' +
      '#uCfm .bx{box-sizing:border-box;width:100%;max-width:360px;max-height:100%;overflow:auto;padding:22px 20px 18px;border-radius:22px;text-align:center;background:var(--surface,#fff);color:var(--text,#111827);box-shadow:0 20px 60px rgba(0,0,0,.35);animation:uCfmIn .18s ease-out}' +
      '#uCfm .ic{width:58px;height:58px;margin:0 auto 12px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:27px;background:rgba(99,102,241,.15)}' +
      '#uCfm h3{margin:0;font-size:18px;line-height:1.35}#uCfm p{margin:8px 0 0;font-size:14px;line-height:1.5;opacity:.75;white-space:pre-line;overflow-wrap:anywhere}' +
      '#uCfm .br{display:flex;gap:10px;margin-top:20px}#uCfm button{flex:1;min-height:46px;border-radius:14px;font:700 15px Inter,sans-serif;cursor:pointer;color:inherit;background:transparent;border:1px solid rgba(128,128,128,.35)}' +
      '#uCfm .ok{border-color:transparent;color:#fff;background:linear-gradient(135deg,#4f46e5,#9333ea)}#uCfm.dg .ok{background:#dc2626}#uCfm.dg .ic{background:rgba(220,38,38,.14)}' +
      '#uCfm button:focus-visible{outline:3px solid #a5b4fc;outline-offset:2px}@keyframes uCfmIn{from{opacity:0;transform:scale(.94)}}@media(prefers-reduced-motion:reduce){#uCfm .bx{animation:none}}</style>' +
      '<div class="bx" role="alertdialog" aria-modal="true" aria-labelledby="uCfmT"><div class="ic" aria-hidden="true"></div><h3 id="uCfmT"></h3><p></p>' +
      '<div class="br"><button type="button" class="no">Cancel</button><button type="button" class="ok"></button></div></div>';
    if (danger) d.className = 'dg';
    const q = x => d.querySelector(x);
    q('.ic').textContent = icon; q('h3').textContent = title; q('p').textContent = text; q('.ok').textContent = ok;
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(false); } };
    const close = v => { uCfmClose = null; document.removeEventListener('keydown', key, true); d.remove(); done(v); };
    uCfmClose = close;
    d.addEventListener('click', e => {
      e.stopPropagation();
      if (e.target === q('.ok')) close(true);
      else if (e.target === q('.no') || e.target === d) close(false);
    });
    document.addEventListener('keydown', key, true);
    document.body.appendChild(d);
    q(danger ? '.no' : '.ok').focus();
  });
}

/* ══ SAFETY GATE: awaaz se hone wala har save / delete pehle "OK / Yes" maangega ══ */
const GATE = (() => {
  const YES = /^(?:(?:ok|okay|okey|okk|o k|yes|yas|haan|han|ji|ओके|ओक|यस|हाँ|हां)(?: |$))+$/;
  const NO = /^(?:no|nahi|nahin|cancel|mat karo|rehne do|नहीं|कैंसल)$/;
  let wait = null, pass = false, lastVoice = 0, lastTouch = 0, cancelled = 0;
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, e => { if (e.isTrusted && !e.target.closest?.('#uCfm')) { lastTouch = Date.now(); wait = null; } }, true));
  const byVoice = () => !pass && lastVoice > lastTouch;
  // jis item par poocha tha, haan bolte waqt wahi item hona chahiye
  const where = () => String(typeof currentItem !== 'undefined' && currentItem ? currentItem.sn : '') + '|' +
    String(typeof PH !== 'undefined' && PH && document.getElementById('phSheet')?.classList.contains('open') ? PH.sn + ':' + PH.val : '');

  function ask(label, fn) {
    if (wait && wait.open) { wait.fns.push(fn); return true; }   // ek hi command ke kai kaam = ek hi sawaal
    const w = wait = { fns: [fn], till: Date.now() + 15000, at: where(), open: true };
    setTimeout(() => { w.open = false; }, 0);
    voice(label + '?');                 // "Yes" bolkar nahi, warna mic apni awaaz ko haan samajh lega
    say(label + '? OK ya Yes bolo');
    return true;
  }
  const norm = a => String(a).toLowerCase().replace(/[.?!,।]+/g, ' ').replace(/\s+/g, ' ').trim();
  // pehle 3 andaazon me haan ho (aur pehla "nahi" na ho)
  const isYes = alts => !NO.test(norm(alts[0])) && alts.slice(0, 3).some(a => YES.test(norm(a)));
  const answering = alts => !!wait && (isYes(alts) || NO.test(norm(alts[0])));

  // true = baat jawab thi, aage mat bhejo
  function hear(alts) {
    lastVoice = window.voHeardAt = Date.now();
    if (!wait) return saveOrUndo(alts) || dlPick(alts);
    const w = wait, t = norm(alts[0]);
    wait = null;
    if (Date.now() > w.till) return false;
    if (isYes(alts)) {
      if (where() !== w.at) { voice('Item badal gaya, isliye kuch nahi kiya'); return true; }
      pass = true;
      try { w.fns.forEach(f => f()); } finally { pass = false; }
      return true;
    }
    cancelled++;
    voice('Cancel kiya, kuch save ya delete nahi hua');
    return NO.test(t);   // koi aur command ho to wo chalne do
  }

  // 1) app ke save / delete function
  const FN = { saveAlertLevels: 'Alert save karun', toggleAlertOff: 'Alert on off karun',
    removeAlertLevels: 'Alert delete karun', submitNewItem: 'Naya item save karun',
    imRun: 'Selected items par kaam karun',
    clearPrintedBins: 'Printed bin delete karun', clrPhys: 'Physical entry delete karun', clrAllPhys: 'Saari physical entry delete karun',
    shfDel: 'Shifted entry delete karun', shfClear: 'Saari shifted list delete karun', stkDel: 'Sticker delete karun',
    stkClearDone: 'Printed sticker delete karun', stkShiftAll: 'Sab shift karun', deleteToolLink: 'Link delete karun',
    lcDo: 'Location safai save karun', mvDo: 'Location move karun', markBinDone: 'Bin done mark karun', physSelClear: null };
  Object.keys(FN).forEach(name => {
    const real = window[name];
    if (!FN[name] || typeof real !== 'function') return;
    window[name] = function (...args) {
      if (!byVoice()) return real.apply(this, args);
      ask(FN[name], () => real.apply(this, args));
    };
  });

  /* ══ location / physical: bolte hi save, "undo" bolte hi wapas ══ */
  const UNDO_FOR = 5 * 60 * 1000;      // itni der tak bolkar undo ho sakta hai
  const saves = [];
  const up = v => String(v || '').trim().toUpperCase();
  const itemBy = sn => itemMaster.find(i => String(i.sn) === String(sn));

  function remember(label, restore, chip = true) {
    const rec = { at: Date.now(), done: false };
    rec.run = () => {
      if (rec.done) return false;
      rec.done = true;
      const ok = restore();
      voice(ok ? 'Undo ho gaya: ' + label : 'Ye baad me badal chuka hai, undo nahi kiya');
      return ok;
    };
    saves.push(rec);
    if (saves.length > 20) saves.shift();
    if (chip && typeof undoChip === 'function') undoChip(label, () => { if (!rec.run()) throw new Error('changed'); });
  }

  // nayi location ke liye jo bin list me juda, use bhi wapas lo
  function binBack(locs, before) {
    locs.filter(Boolean).forEach(loc => {
      const old = before.find(p => p.loc === loc);
      if (old) return binRestore([old]);
      binOps[loc] = { type: 'remove', ts: Date.now() };
      binSend({ action: 'removeBin', loc });
      binPending = binPending.filter(p => p.loc !== loc);
      saveBinPendingStorage();
    });
  }

  function refresh(sn) {
    renderStats();
    if (typeof currentItem !== 'undefined' && currentItem && String(currentItem.sn) === String(sn)) {
      currentItem = itemBy(sn) || currentItem;
      renderItem();
    }
    if (typeof notifOpen !== 'undefined' && notifOpen) { renderTabBadges(); renderActiveNotifTab(); }
  }

  // teeno location save: item form, notification list, received list
  const LOC = {
    updateLocation: () => ({ it: currentItem, inp: document.getElementById('updateLocation') }),
    saveNotifItem: sn => ({ it: itemBy(sn), inp: document.getElementById('ninp-' + sn) }),
    imSaveLoc: r => ({ it: itemMaster.find(i => String(i.sap).trim() === r.sap), inp: document.getElementById('imL' + r.id), row: r })
  };
  Object.keys(LOC).forEach(name => {
    const real = window[name];
    if (typeof real !== 'function') return;
    window[name] = function (...args) {
      // haath se ho ya bolkar, har location save ka undo
      const { it, inp, row } = LOC[name](...args);
      const loc = up(inp && inp.value);
      if (!it || !loc) return real.apply(this, args);
      const sn = it.sn, old = it.location || '', sap = String(it.sap), title = it.name;
      const bins = binPending.map(p => ({ ...p }));
      // server ko bheji request pakdo, taaki undo uske BAAD hi jaye
      const net = window.fetch;
      let sent = Promise.resolve();
      window.fetch = function (url, ...rest) {
        const p = net.call(window, url, ...rest);
        if (String(url).includes('action=update&sn=')) sent = p.catch(() => {});
        return p;
      };
      let out;
      try { out = real.apply(this, args); } finally { window.fetch = net; }
      if (up(it.location) !== loc || up(old) === loc) return out;   // save hua hi nahi / kuch badla nahi
      remember('Location ' + loc, () => {
        const now = itemBy(sn);
        if (!now || up(now.location) !== loc) return false;
        now.location = old;
        pendingUpdates[sn] = { location: old, ts: Date.now() };
        sent.then(() => fetch(`${API}?action=update&sn=${sn}&location=${encodeURIComponent(old)}&update_by=${encodeURIComponent(userName)}`))
          .catch(() => showToast('Undo server par nahi gaya', 'red'));
        binBack([loc, up(old)], bins);
        logAct('i_loc', 'Location undo · ' + title, loc + '→' + old + ' · SAP ' + sap);
        if (row) { row.loc = old; imSave(); imRender(); }
        refresh(sn);
        return true;
      }, name !== 'updateLocation');   // item card ka Undo button app khud dikhata hai
      return out;
    };
  });

  const realPhys = window.savePhys;
  if (typeof realPhys === 'function') window.savePhys = function (...args) {
    const sheetBtn = document.getElementById('phSv');
    if (byVoice() && sheetBtn && sheetBtn.disabled) return say('Koi difference nahi, save karne ki zarurat nahi');
    const before = physList.slice(), sn = PH.sn;
    const out = realPhys.apply(this, args);
    const added = physList.find(p => !before.includes(p));
    const gone = before.find(p => !physList.includes(p));
    if (!added && !gone) return out;
    const id = (added || gone).id;
    const same = (a, b) => Number(a.phys) === Number(b.phys) && Number(a.sys) === Number(b.sys) && String(a.remark || '') === String(b.remark || '');
    remember('Physical ' + (added ? added.phys : 'entry hatayi'), () => {
      const now = physList.find(p => String(p.id) === String(id));
      if (added ? !now || !same(now, added) : !!now) return false;
      physList = physList.filter(p => String(p.id) !== String(id));
      if (gone) phRestore([gone]);
      else {
        physOps[id] = { type: 'remove', ts: Date.now() };
        binSend({ action: 'removePhys', id });
        phSaveLocal();
      }
      phPaint(); refresh(sn);
      return true;
    });
    return out;
  };

  // true = undo yahin ho gaya
  function saveOrUndo(alts) {
    const list = alts.slice(0, 3).map(norm);
    const gate = document.getElementById('gpOv')?.classList.contains('show');
    if (list.some(t => UNDO_CMD.test(t))) {
      // admin page ka undo chip
      const fr = document.getElementById('adminFrame'), chip = fr && fr.contentDocument && fr.contentDocument.querySelector('#undoWrap .uc:last-child');
      if (chip) { chip.click(); return true; }
      if (!gate) {
        // 1) pehle form me bhara hua (bina save) wapas
        while (DRAFT.length) { const d = DRAFT.pop(); if (d.alive()) { d.back(); voice('Undo ho gaya'); return true; } }
        // 2) phir aakhri save
        while (saves.length && saves[saves.length - 1].done) saves.pop();
        const last = saves[saves.length - 1];
        if (last && Date.now() - last.at < UNDO_FOR) { saves.pop(); last.run(); return true; }
      }
      alts.splice(0, alts.length, 'undo');   // baaki jagah ka undo
      return false;
    }
    // "isko save" learning khatam karne ka shabd hai, use mat chhedo
    const formOpen = document.getElementById('phSheet')?.classList.contains('open') || !!document.getElementById('updateLocation')?.getClientRects().length;
    if ((formOpen ? list : list.slice(0, 1)).some(t => SAVE_CMD.test(t)) && !/^(?:isko|ise) save$/.test(list[0])) alts.splice(0, alts.length, 'save');
    return false;
  }

  /* ══ Download tab: "with loc / no loc / backup" bolte hi option badle ══ */
  const LOCW = '(?:location|locations|lokation|lokeshan|locason|locetion|loc|lok|lock|log|look|lauk|लोकेशन|लोकेसन|लोक|लॉक)';
  const DL_WAYS = [
    ['without', 'No loc', '(?:no|know|now|nau|not|non|without|without the|with out|vidaut|widout|bina|bin|binaa|नो|विदाउट|बिना) ?' + LOCW + '|' + LOCW + ' (?:nahi|nahin|nhi|नहीं)(?: hai| h)?|khali ' + LOCW + '|missing ' + LOCW],
    ['with', 'With loc', '(?:with|vith|wit|wid|vid|विद|विथ) ?' + LOCW + '|' + LOCW + ' (?:wala|wale|wali|vala|vale|vali|sahit|ke sath|ke saath|hai|वाला|वाले|वाली)|(?:sath|saath) ' + LOCW],
    ['full', 'Backup', '(?:full |complete |pura |poora |pure |sara |saara |total )?(?:backup|back up|bakup|bekup|bek up|beckup|bakap|बैकअप|बेकअप)|(?:full|all|pura|poora|sara|saara|sab) (?:data|list|material|item|items)|full']
  ];
  const DL_EXTRA = /^(?:karo|kar|kardo|karde|do|de|dena|karen|karein|kijiye|select|selekt|chuno|switch|lagao|laga|lagado|pe|par|per|me|mein|tab|option|button|wala|wale|wali|vala|list|data|file|material|item|items|saman|please|plz|bhai|zara|jara|ab|dikhao|dikha|ka|ki|ke|करो|कर|दो|दे|पर|में|वाला|वाले|वाली|लिस्ट)$/;
  const DL_GET = /^(?:download|downlod|daunlod|donload|dowload|dawnload|utaro|nikalo|डाउनलोड)$/;

  // true = option badal diya
  function dlPick(alts) {
    const open = (id, c) => document.getElementById(id)?.classList.contains(c || 'open');
    if (['notifPanel', 'phSheet', 'scannerOverlay', 'mpBack', 'imBack', 'lcBack', 'bpBack'].some(i => open(i)) || open('gpOv', 'show')) return false;
    const body = document.getElementById('dlBarBody');
    const radio = v => document.querySelector('input[name="dlType"][value="' + v + '"]');
    // sirf tab jab Download tab saamne khula ho, warna search / baaki command waise hi chalein
    if (!body || body.classList.contains('collapsed') || !radio('with')?.closest('label')?.getClientRects().length) return false;
    for (const a of alts.slice(0, 3)) {
      let words = norm(a).split(' ');
      const get = words.some(w => DL_GET.test(w));
      words = words.filter(w => !DL_GET.test(w));
      // aage-peeche ke faltu shabd ek-ek karke hatao aur har baar milao
      for (;;) {
        const t = words.join(' ');
        const hit = DL_WAYS.find(x => new RegExp('^(?:' + x[2] + ')$').test(t));
        if (hit) {
          radio(hit[0]).click();
          if (get) { handleDownload(); voice(hit[1] + ' download ho raha hai'); }
          else voice(hit[1] + ' select kiya');
          return true;
        }
        if (words.length && DL_EXTRA.test(words[words.length - 1])) words.pop();
        else if (words.length && DL_EXTRA.test(words[0])) words.shift();
        else break;
      }
    }
    return false;
  }

  // 2) jo button function se nahi pakde jaate (Gate Pass, map editor, count send)
  const BTN = '.gp-rs,#meSave,#ccSend';
  document.addEventListener('click', e => {
    if (e.isTrusted || !byVoice()) return;
    const b = e.target.closest && e.target.closest(BTN);
    if (!b) return;
    // Gate Pass reset: bina sawal; button pehle "Sure?" banta hai, isliye doosra click bhi yahin se
    if (b.matches('.gp-rs')) return void setTimeout(() => { if (b.classList.contains('arm')) b.click(); }, 0);
    e.preventDefault(); e.stopImmediatePropagation();
    const what = b.matches('#ccSend') ? 'Count bhej dun' : 'Map save karun';
    ask(what, () => { if (b.isConnected) b.click(); else voice('List badal gayi, dobara bolo'); });
  }, true);

  return { ask, hear, byVoice, answering, waiting: () => !!wait && Date.now() < wait.till, cancels: () => cancelled };
})();

  const style = document.createElement('style');
  style.textContent =
    '#micBtn{position:absolute;right:40px;top:50%;transform:translateY(-50%);width:30px;height:30px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--accent);display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .15s,color .15s}' +
    '#micBtn:active{transform:translateY(-50%) scale(.9)}#micBtn.live{color:var(--red)}#micBtn svg{width:19px;height:19px}' +
    '#searchWrap #clearSearch{right:74px}#searchWrap #searchBox{padding-right:74px}#searchWrap #searchBox:not(:placeholder-shown){padding-right:104px}#searchWrap #searchBox::placeholder{font-size:15px}' +
    '#gpOv .gp-sr button.gp-mic{right:42px;width:30px;padding:0}#gpOv .gp-sr button.gp-mic.live{color:var(--red)}#gpOv .gp-sr input{padding-right:80px}' +
    '#zcMic{flex-shrink:0;width:30px;height:30px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--accent);display:flex;align-items:center;justify-content:center;cursor:pointer}' +
    '#zcMic:active{transform:scale(.9)}#zcMic.live{color:var(--red)}#zcMic svg{width:19px;height:19px}';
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
    let q = text.toLowerCase().replace(SKIP, ' ').trim();
    if (/\s/.test(q)) q = q.replace(/\b(?:do|doo)\b/g, '2').replace(/\b(?:shunya|sunya|jiro|ziro)\b/g, '0');
    const t = tokens(q, true);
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

  // say = sirf screen par; speak = bolkar bhi (sirf pooche hue sawaal ka jawab)
  const say = m => { if (typeof showToast === 'function') showToast(m, 'blue'); };
  // mic aakhri baar kab bol raha tha: uske 1 sec baad tak ki awaaz apni goonj maani jayegi
  let talkedAt = 0;
  setInterval(() => { if (window.speechSynthesis && speechSynthesis.speaking) talkedAt = Date.now(); }, 150);
  const voice = m => {
    say(m);
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(m);
    u.lang = 'hi-IN';
    speechSynthesis.speak(u);
  };

  /* ── series akeli bolo, phir number (ya "teen 518" ek saath) ── */
  const SERIES = { 1: '1|one|ek|van', 2: '2|do|doh|dho|de|doo|two|to|too|tu', 3: '3|teen|tin|thin|three|tree|free', 5: '5|five|fiv|fife|paanch|panch',
    7: '7|seven|sev|sewan|saat|sat', 51: '51|ikyavan|ikyawan|ekyavan|ekaban|ekban|fifty one|five one' };
  const seriesCode = w => Object.keys(SERIES).find(c => new RegExp('^(?:' + SERIES[c] + ')$').test(w)) || '';
  const clean = t => t.toLowerCase().replace(/(\d),(?=\d)/g, '$1').replace(/[.?!,\-]+/g, ' ').replace(/\s+/g, ' ').trim();
  const toSap = (code, num) => num && code.length + num.length <= 10 ? { sap: code + num.padStart(10 - code.length, '0'), num } : null;

  /* ══ series + number, bol-chaal me: "teen series barah sau paintalis", "one three time zero 12" ══ */
  const BNUM = {};
  ('zero|shunya|sunya|jiro|ziro,ek|one|van,do|two|to|doo,teen|tin|three|tree,char|chaar|four|for,paanch|panch|five,chhe|che|chah|chhah|six,saat|sat|seven,aath|aat|eight,nau|nine,' +
   'das|dus|ten,gyarah|gyara|eleven,barah|bara|baarah|twelve,terah|tera|thirteen,chaudah|chauda|fourteen,pandrah|pandra|fifteen,solah|sola|sixteen,satrah|satra|seventeen,atharah|athara|eighteen,unnis|unees|nineteen,' +
   'bees|bis|twenty,ikkis,bais,teis,chaubis,pachis|pacchis|pachees,chabbis,sattais,atthais,untis,tees|thirty,ikattis,battis,taintis,chautis,paintis|pentis,chattis,saintis,adtis,untalis,chalis|chaalis|forty,' +
   'iktalis,bayalis,taintalis,chavalis,paintalis|pentalis,chiyalis,saintalis,adtalis,unchas,pachas|pachaas|fifty,ikyavan|ikyawan|ekyavan,bavan,tirpan,chauvan,pachpan,chhappan,sattavan,atthavan,unsath,saath|sixty,' +
   'iksath,basath,tirsath,chausath,painsath,chiyasath,sadsath,adsath,unhattar,sattar|seventy,ikhattar,bahattar,tihattar,chauhattar,pachhattar,chihattar,satattar,athhattar,unasi,assi|eighty,' +
   'ikyasi,bayasi,tirasi,chaurasi,pachasi,chiyasi,sattasi,atthasi,navasi,nabbe|ninety,ikyanve,banve,tiranve,chauranve,pachanve,chiyanve,sattanve,atthanve,ninyanve')
    .split(',').forEach((g, n) => g.split('|').forEach(w => (BNUM[w] = n)));
  const SCODE = /^(?:1|2|3|5|7|51)$/;

  // number wale bol → digit string; koi anjaan shabd ho to ''
  function bolDigits(words) {
    const w = words.slice();
    let out = '';
    const val = x => /^\d+$/.test(x) ? x : x in BNUM ? String(BNUM[x]) : null;
    while (w.length) {
      let x = w.shift();
      if (x === 'double' || x === 'triple') { const v = val(w.shift() || ''); if (v === null) return ''; out += v.repeat(x === 'double' ? 2 : 3); continue; }
      let v = val(x);
      if (v === null) return '';
      if (/^(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)$/.test(x) && BNUM[w[0]] > 0 && BNUM[w[0]] < 10) v = String(+v + BNUM[w.shift()]);
      let big = 0, used = false;
      for (const [re, m] of [[/^(hazaar|hazar|hajar|thousand)$/, 1000], [/^(sau|so|soo|hundred)$/, 100]]) {
        if (re.test(w[0] || '')) { w.shift(); big += +v * m; used = true; v = val(w[0] || ''); if (v !== null) w.shift(); else v = '0'; }
      }
      out += used ? String(big + +v) : v;
    }
    return out;
  }

  // "3 time zero" / "teen baar zero" → "000"
  const zeros = t => t.replace(/\b(\w+) (?:time|times|taim|tim|baar|bar) (?:zero|jiro|ziro|shunya|sunya|0)s?\b/g,
    (m, n) => { const c = /^\d$/.test(n) ? +n : BNUM[n]; return c > 0 && c < 10 ? ' ZZ ' + '0'.repeat(c) + ' ' : m; });

  function bolSeries(alts) {
    for (const a of alts) {
      const w = zeros(clean(a)).split(' ').filter(x => x && !/^(wali|wala|vali|ka|ki|ke|me|mein|main|number|no|code|sap|item|dash|fir|phir|aur|dikhao|kholo|search|karo)$/.test(x));
      const codeOf = x => { const c = bolDigits(x); return SCODE.test(c) ? c : ''; };
      const at = w.findIndex(x => x !== 'ZZ' && (x === 'siriz' || isSeries(x)));
      let code = '', rest = [];
      if (at > 0) { code = codeOf(w.slice(0, at)); rest = w.slice(at + 1); }
      else if (at === 0) { const k = codeOf(w.slice(1, 3)) && w.length > 3 ? 2 : 1; code = codeOf(w.slice(1, 1 + k)); rest = w.slice(1 + k); }
      else { const z = w.indexOf('ZZ'); if (z > 0) { code = codeOf(w.slice(0, z)); rest = w.slice(z); } }
      const num = code && bolDigits(rest.filter(x => x !== 'ZZ')).replace(/^0+/, '');
      const hit = num && toSap(code, num);
      if (hit) return hit;
    }
    return null;
  }

  // held = pehle boli hui series; needWord = akeli series ke saath "series" bolna zaroori (Gate Pass, warna wo qty hai)
  function voiceSeries(alts, held, needWord) {
    const bol = bolSeries(alts);
    if (bol) return bol;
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

  // agla search: "add new / ad ne / naya / new / na" ("na", "ne" sirf shuru me)
  const NEXT = /\b(?:(?:add|ad|aid|and|ed|search|serch|sarch|find)\s+)?(?:new|neu|nyu|nue|naya|nayaa|nya|naiya|neya|niya|nayi|naye|knew)(?:\s+(?:items?|itam|aitem|aitam|iten|idem|itum|aitum|search|serch|sarch))?\b|\b(?:add|ad|aid|and|ed)\s+(?:nu|ne|na)\b|\b(?:next|nex|another|anadar|anather)(?:\s+(?:items?|itam|aitem|aitam|iten|one))?\b|^\s*(?:na|ne)\b/gi;
  const STOP = /^(?:bas|band|band karo|band ho jao|stop|stop mic|mic band|mic band karo|mic off|mic of|close mic|klose mic|mic close)$/;

  /* ══ bol-chaal ko seedha banao: tameez ke shabd hatao, kriya ke roop ek jaise ══ */
  const SOFT = [
    [/^(?:(?:hey|hello|hi|can you|could you|will you|i want to|i need to|let me) )+/, ''],
    [/^show me /, 'show '],
    [/^(?:(?:bhai|bhaiya|yaar|are|arey|suno|sun|achha|accha|acha|ok|okay|zara|jara|please|plz|ab|mujhe|mereko|muje) )+/, ''],
    [/(?: (?:please|plz|na|zara|jara))+$/, ''],
    [/\b(?:kar ?(?:dijiye|dijiyega|dena|dein|den|do)|kijiye|kijiyega|karna|karein|karen|kariye)\b/g, 'karo'],
    [/\b(?:dikha ?(?:dijiye|dijiyega|dena|do)|dikhaiye|dikhaye|dikhana|dikhado|dikha)\b/g, 'dikhao'],
    [/\b(?:khol ?(?:dijiye|dena|do)|kholiye|kholna|kholde)\b/g, 'kholo'],
    [/\b(?:bana ?(?:dijiye|dena|do)|banaiye|banaye|banade)\b/g, 'banao'],
    [/\bbana$/, 'banao'],
    [/\bgate ?pass (?:ka )?(?:form|parchi|slip)\b/g, 'gate pass']
  ];
  const soft = a => SOFT.reduce((t, [re, to]) => t.replace(re, to), clean(a)).trim() || clean(a);

  /* ── main search ke voice command: map, photo, sticker ── */
  const SNUMS = { ek: 1, one: 1, do: 2, doo: 2, two: 2, too: 2, to: 2, teen: 3, tin: 3, three: 3, char: 4, chaar: 4, four: 4, for: 4, paanch: 5, panch: 5, five: 5,
    che: 6, chhe: 6, six: 6, saat: 7, seven: 7, aath: 8, eight: 8, nau: 9, nine: 9, das: 10, dus: 10, ten: 10, gyarah: 11, barah: 12, bara: 12,
    pandrah: 15, fifteen: 15, bees: 20, bis: 20, twenty: 20, pachas: 50, fifty: 50, sau: 100, hundred: 100 };
  const TAILW = '(?:\\s+(?:kholo|khol|khol do|khol de|open|karo|kar do|dikhao|dikha|dikha do|dika|dika do|do|de))*';
  const VERB = '(?:(?:open|opan|opun|oppen|oven|show|sho|so|sow|view|see|check|chek)\\s+)?';
  const MAPW = '(?:map|maap|mapp|maps|mp|mep|mape|meyap|meap|myap|maip|location|lokation|locason)';
  const MAPC = new RegExp('^' + VERB + MAPW + TAILW + '$');
  const PHW = '(?:photo|photos|phot|phota|fotu|foto|fotos|poto|potos|pot|fot|view|viw|vew|vue|image|imej|imaje|emage|picture|pikchar|picher|pitcher)';
  const PHC = new RegExp('^' + VERB + PHW + '(?:\\s+' + PHW + ')?' + TAILW + '$');
  const STW = '(?:stickers?|stikers?|stickar|stikar|sticar|stiker|istiker|isticker|estiker|stick|stik|stic|stk|st|labels?|lebal|lable)';
  const STLEAD = /^(?:(?:make a|make|mek|meik|mac|add|create|creat|kriyate|print|prin|pirint|i want|give me)\s+)/;
  const STTAIL = /\s+(?:lagao|laga do|banao|bana do|add karo|add|karo|chahiye|nikalo|de do|de)$/;
  const STC = new RegExp('^(.*?)\\s*\\b' + STW + '\\b\\s*(.*)$');
  // mic "gate pass" ko jo jo sunta hai
  const GPG = '(?:gate|gates|get|gets|gait|geet|gat|gath|gaet|gayt|ghat|gad|kate|cate|cat|kat)';
  const GPP = '(?:pass|paas|paass|pas|pa|paa|pus|bass|bas|past|bus|path|paste|pars|parse|pos)';
  const GPC = new RegExp('^(?:(?:open|opan|opun|oppen|oven|show|start|go to|goto|new|naya|make|create|chalo)\\s+)?' + GPG + '\\s*' + GPP + '(?:\\s+(?:kholo|khol|khol do|khol de|open|open karo|karo|kar do|banao|bana do|banana hai|dikhao|chalu karo|par chalo|pe chalo|me jao))*$');
  const MAPX = /^(?:(?:close|klose|cloj|band)\s+map|map\s+(?:close|klose|band)(?:\s+(?:karo|kar do))?)$/;

  // "25", "twenty five", "das" → number; samajh na aaye to 0
  function numOf(text) {
    if (/^\d{1,3}$/.test(text)) return +text;
    const table = Object.assign({}, NUM, SNUMS);
    const w = text.split(' ');
    if (!w.every(x => x in table)) return 0;
    if (w.length === 1) return table[w[0]];
    return w.length === 2 && table[w[0]] >= 20 && table[w[1]] < 10 ? table[w[0]] + table[w[1]] : 0;
  }

  // "dus ka gate pass", "do ka gate pas bana", "25 nag ka getpass banao"
  const GPQ = new RegExp('^(?:(?:iska|isko|is ka|ye|is item ka)\\s+)?(.+?)\\s*(?:(?:nag|nug|pcs|pc|piece|pieces|peace|nos|qty|quantity|set)\\s*)?(?:(?:ka|ke|ki|kaa|ko|car)\\s+)?' + GPG + '\\s*' + GPP + '(?:\\s+(?:ban\\w*|bna\\w*|kar\\w*|do|de|dedo|hai|kaat\\w*|kato|nikal\\w*|chahiye|jaye|jaaye))*$');
  const GPN = { ...NUM, ...SNUMS, do: 2, to: 2, das: 10, dus: 10, dass: 10, duss: 10, gyarah: 11, barah: 12, terah: 13, chaudah: 14, solah: 16, satrah: 17, atharah: 18, unnis: 19, pachis: 25, pachees: 25, tees: 30, chalis: 40, saath: 60, sattar: 70, assi: 80, nabbe: 90 };
  const GPM = { sau: 100, so: 100, hundred: 100, hazar: 1000, hazaar: 1000, hajar: 1000, thousand: 1000, lakh: 100000, lac: 100000 };
  function gpQty(text) {
    let total = 0, cur = 0;
    for (const x of text.replace(/^(?:qty|quantity)\s+/, '').split(' ')) {
      if (/^\d+(\.\d+)?$/.test(x)) cur += +x;
      else if (x in GPM) { if (GPM[x] === 100) cur = (cur || 1) * 100; else { total += (cur || 1) * GPM[x]; cur = 0; } }
      else if (x in GPN) cur += GPN[x];
      else return 0;
    }
    return total + cur;
  }
  let gpWait = 0;
  function gatePassWithQty(qty) {
    clearInterval(gpWait);
    if (!gpAdd) return say('Gate Pass nahi mila');
    const box = document.getElementById('searchBox');
    const open = typeof dropdownEl !== 'undefined' && dropdownEl.classList.contains('open') && ddItems.length;
    // list me ek hi item hai to khud select karo
    if (open && ddItems.length === 1) { pickItem(0); return gatePassNow(currentItem, qty); }
    // kai item hain: chunne ka intezaar, phir Gate Pass
    if (open) {
      const at = Date.now();
      say('Pehle item chuno, qty ' + qty + ' yaad hai');
      gpWait = setInterval(() => {
        if (!dropdownEl.classList.contains('open') && currentItem && box.value === currentItem.name) { clearInterval(gpWait); gatePassNow(currentItem, qty); }
        else if (Date.now() - at > 30000) clearInterval(gpWait);
      }, 300);
      return;
    }
    // purana item galti se na chala jaye: box me wahi item hona chahiye
    const it = typeof currentItem !== 'undefined' && currentItem, v = box.value.trim();
    if (!it || !v || !(v === it.name || v === String(it.sap) || (/^\d+$/.test(v) && typeof padSAP === 'function' && padSAP(v) === String(it.sap)))) return say('Pehle item select karo');
    gatePassNow(it, qty);
  }
  function gatePassNow(it, qty, noMic) {
    const sap = String(it.sap).trim();
    openGatePass(noMic);
    let tries = 0;
    const timer = setInterval(() => {
      if (isOpen('gpOv', 'show')) { clearInterval(timer); gpAdd(sap, qty); }
      else if (++tries > 20) { clearInterval(timer); say('Gate Pass nahi khula'); }
    }, 150);
  }

  // item select ho to akela "gate" / "get" / "got" / "gate pass" bhi Gate Pass me wahi item daal de (qty baad me)
  const GPS = new RegExp('^(?:got|' + GPG + ')(?:\\s*' + GPP + ')?$');
  function itemSelected() {
    const box = document.getElementById('searchBox');
    const it = typeof currentItem !== 'undefined' && currentItem, v = box ? box.value.trim() : '';
    if (!it || !v || (typeof dropdownEl !== 'undefined' && dropdownEl.classList.contains('open'))) return false;
    return v === it.name || v === String(it.sap) || (/^\d+$/.test(v) && typeof padSAP === 'function' && padSAP(v) === String(it.sap));
  }

  /* ══ item select ho to search box par double click (system) / double tap (mobile) = Gate Pass me wahi item ══ */
  let dtAt = 0, dtItem = null, dtCount = 0, dtDone = 0;
  const onBox = e => e.isTrusted && e.target.id === 'searchBox';
  // pehle tap par hi item yaad rakho (tap se list khul jaye to bhi chale)
  document.addEventListener('pointerdown', e => {
    if (!onBox(e) || Date.now() - dtAt <= 500) return;
    dtAt = Date.now(); dtCount = 0;
    dtItem = itemSelected() ? currentItem : null;
  }, true);
  // mobile par dblclick har jagah nahi aata, isliye do click khud gino
  document.addEventListener('click', e => {
    if (!onBox(e) || !dtItem || Date.now() - dtAt > 700 || ++dtCount < 2) return;
    const it = dtItem;
    dtItem = null; dtDone = Date.now();
    e.preventDefault(); e.stopImmediatePropagation();
    clearInterval(gpWait);
    if (!gpAdd) return say('Gate Pass nahi mila');
    gatePassNow(it, undefined, true);
  }, true);
  // upar kaam ho gaya to browser ka apna dblclick app tak na jaye (Gate Pass do baar na khule)
  document.addEventListener('dblclick', e => {
    if (onBox(e) && Date.now() - dtDone < 600) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  /* ══ mobile: item select ho to search box ko dabaye rakho (long press) = Gate Pass me wahi item ══ */
  let lpTimer = 0, lpItem = null, lpDone = false, lpX = 0, lpY = 0;
  const lpStop = () => { clearTimeout(lpTimer); lpItem = null; };
  function lpFire() {
    const it = lpItem;
    lpStop();
    if (!it) return;
    lpDone = true; dtItem = null;
    clearInterval(gpWait);
    if (!gpAdd) return say('Gate Pass nahi mila');
    if (navigator.vibrate) navigator.vibrate(30);
    gatePassNow(it, undefined, true);
  }
  document.addEventListener('pointerdown', e => {
    lpStop(); lpDone = false;
    if (!onBox(e) || e.pointerType === 'mouse' || !itemSelected()) return;
    lpItem = currentItem; lpX = e.clientX; lpY = e.clientY;
    lpTimer = setTimeout(lpFire, 550);
  }, true);
  // ungli hil gayi (scroll) ya jaldi utha li to long press nahi
  document.addEventListener('pointermove', e => { if (lpItem && Math.hypot(e.clientX - lpX, e.clientY - lpY) > 12) lpStop(); }, true);
  ['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, lpStop, true));
  // long press par phone ka copy / paste menu na khule
  document.addEventListener('contextmenu', e => {
    if (e.target.id !== 'searchBox' || !(lpItem || lpDone)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    lpFire();
  }, true);
  // ungli uthane par click / keyboard na aaye
  document.addEventListener('touchend', e => { if (lpDone && e.cancelable) e.preventDefault(); lpDone = false; }, { capture: true, passive: false });

  const dtStyle = document.createElement('style');
  dtStyle.textContent = '#searchBox{touch-action:manipulation;-webkit-touch-callout:none}';   // double tap par zoom na ho
  document.head.appendChild(dtStyle);

  function oldCommand(alts) {
    for (const a of alts) {
      const t = clean(a);
      if (GPS.test(t) && itemSelected()) return { type: 'gpqty' };
      const g = t.replace(/₹\s*/g, '').replace(/(\d)(?=ka\b)/g, '$1 ').match(GPQ), n = g ? gpQty(g[1]) : 0;
      if (n) return { type: 'gpqty', qty: n };
      if (GPC.test(t)) return { type: 'gatepass' };
      if (MAPX.test(t)) return { type: 'mapclose' };
      if (MAPC.test(t)) return { type: 'map' };
      if (PHC.test(t)) return { type: 'photo' };
      const m = t.replace(STLEAD, '').replace(STTAIL, '').match(STC);
      if (m && !(m[1] && m[2])) {
        const w = m[1] || m[2];
        const qty = w ? numOf(w) : 1;
        if (qty) return { type: 'sticker', qty };
      }
    }
    return null;
  }

  // Gate Pass app me khali search box par double tap se khulta hai
  function openGatePass(noMic) {
    const box = document.getElementById('searchBox');
    if (!box || !document.getElementById('gpOv')) return say('Gate Pass nahi mila');
    if (box.value && typeof clearSearch === 'function') { clearSearch(); box.blur(); }
    box.dispatchEvent(new Event('dblclick', { bubbles: true }));
    setTimeout(() => { if (!noMic && isOpen('gpOv', 'show') && gpListen) gpListen(); }, 450);
  }

  // popup ruke to isi tab me kholo, extra tap nahi
  function photo() {
    const url = 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(currentItem.name);
    if (!window.open(url, '_blank')) location.assign(url);
  }

  function runCommand(c) {
    if (c.type === 'run') return c.fn();
    if (c.type === 'gatepass') return openGatePass();
    if (c.type === 'gpqty') return gatePassWithQty(c.qty);
    if (c.type === 'mapclose') {
      const m = document.getElementById('mpBack');
      if (m && m.classList.contains('open')) closeMap();
      return;
    }
    if (typeof currentItem === 'undefined' || !currentItem) return say('Pehle item select karo');
    if (c.type === 'map') return openMap();
    if (c.type === 'photo') return photo();
    if (typeof can === 'function' && !can('binprint')) return say('Sticker ki permission nahi hai');
    if (!document.getElementById('skR')) return say('Is screen par sticker add nahi ho sakta');
    const sap = String(currentItem.sap).trim(), before = stkFind(sap), old = before && before.qty;
    stkQn(c.qty);
    stkAdd();
    undoStack.push(() => (old ? stkQty(sap, old) : stkDel(sap)));
  }

  /* ══ saare naye command: [naam, 'bolne ke tareeke', kaam] ══ */
  const FILLER = /^(?:please|plz|zara|jara|bhai|mujhe|karo|kar|kr|de|do|dena|ko|ka|ki|me|mein|wala|wali)$/;
  const FIX = {};   // mic jo galat sunta hai → sahi shabd
  ('command:commands komand komands comand comands kamand cammand kommand|dikhao:dikha dikhav dikhaao dikhado dikaho dikao dika dekhao dikhana show so sow|' +
   'band:bandh bund bandd|close:klose cloj clos|open:opan opun oppen|list:lisht lis lit|stock:stok istok istock|item:aitem itam iten aitam|' +
   'location:lokation lokesan locason lokeshan|sticker:stikar istiker stiker sticar stickers|upar:uper oopar upper opar uppar|neeche:niche nich nichy nechay|' +
   'aur:or our|scroll:scrool school screw|upar:ooper apar|neeche:nichi niece|tab:tap tabs|moving:movie|thoda:thora toda tora thodaa|scroll:scrol skrol iskrol|scan:sken iskain skain|notification:notifikesan notifications|' +
   'download:daunlod donload downlod|upload:aplod uplod|moving:muving mooving mouing|physical:fizikal phisical fisical|shifted:sifted|clear:klear cler kliar|' +
   'saaf:saf|naya:nya|torch:tarch taarch|setting:seting settings|refresh:rifresh|help:halp|undo:andu|bin:been pin|alert:alart elert alerts')
    .split('|').forEach(g => { const [to, from] = g.split(':'); from.split(' ').forEach(f => (FIX[f] = to)); });
  const norm = t => clean(t).split(' ').map(w => FIX[w] || w).filter(w => w && !FILLER.test(w)).join(' ');

  const $id = i => document.getElementById(i);
  const isOpen = (i, c) => { const e = $id(i); return !!e && e.classList.contains(c || 'open'); };
  const item = () => (typeof currentItem !== 'undefined' && currentItem) || (say('Pehle item select karo'), null);
  const undoStack = [];
  const speak = m => voice(m);
  function closeTop() {
    if ($id('micHelp')) { $id('micHelp').remove(); return true; }
    if (isOpen('thPop', 'on')) { $id('thBack').click(); return true; }
    if (isOpen('scannerOverlay')) closeScanner();
    else if (isOpen('bpBack')) closeBinPrint();
    else if (isOpen('lcBack')) closeLocClean();
    else if (isOpen('mpBack')) closeMap();
    else if (isOpen('notifPanel')) window.voBall('#notifPanel .notif-close', () => closeNotif());
    else if (typeof addItemMode !== 'undefined' && addItemMode) cancelAddItem();
    else return false;
    return true;
  }
  function tab(name, sub) {
    if (!isOpen('notifPanel')) window.voBall('#bellBtn', () => toggleNotif());
    if (name) switchNotifTab(name);
    if (sub) stkTab(sub);
    undoStack.push(() => closeNotif());
  }
  function screen(fn) { fn(); undoStack.push(closeTop); }
  function mapBtn(id) { if (!isOpen('mpBack')) return say('Pehle map kholo'); $id(id).click(); }
  function remember() {
    const old = typeof currentItem !== 'undefined' && currentItem;
    if (old) undoStack.push(() => { ddItems = [old]; pickItem(0); });
  }
  function torch(on) {
    if (!isOpen('scannerOverlay')) return say('Pehle scanner kholo');
    if (on === undefined || !!torchOn !== on) toggleTorch();
  }
  /* ── scroll: jo screen saamne hai wahi chalegi ── */
  let lastDir = 0, auto = 0;
  const canScroll = e => e.scrollHeight > e.clientHeight + 5 && /auto|scroll|overlay/.test(getComputedStyle(e).overflowY);
  const biggest = root => Array.from(root.querySelectorAll('*'))
    .filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && canScroll(e))
    .sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)[0];
  function scroller() {
    for (const y of [0.5, 0.7, 0.3]) {
      let e = document.elementFromPoint(innerWidth / 2, innerHeight * y);
      while (e && e !== document.body && e !== document.documentElement) {
        if (canScroll(e)) return e;
        if (getComputedStyle(e).position === 'fixed') { const inner = biggest(e); if (inner) return inner; }
        e = e.parentElement;
      }
    }
    const page = document.scrollingElement;
    return page.scrollHeight > page.clientHeight + 5 ? page : biggest(document.body) || page;
  }
  const stopAuto = () => { clearInterval(auto); auto = 0; };
  document.addEventListener('pointerdown', stopAuto, true);
  function scroll(dir, far, run, small) {
    stopAuto();
    lastDir = dir;
    const el = scroller();
    if (run) { auto = setInterval(() => el.scrollBy(0, dir * pSpeed), 30); return; }
    el.scrollBy({ top: dir * (far ? el.scrollHeight : el.clientHeight * (small ? 0.35 : 0.7)), behavior: 'smooth' });
  }

  const SV = new Set('scroll upar neeche up down thoda aur more sabse bilkul top bottom jao jai chalo sa bahut pura poora karte raho chalte lagatar continue dheere page end karo kar do'.split(' '));
  const ORD = {};
  ['pehla pehle pehli pahla pahle pahela pahila pahala phela pela paila first frist furst fast fist farst ferst',
    'dusra dusre dusri doosra doosre doosri dusara doosara dosra dusraa second secand sekand secend sekend sacond',
    'teesra teesre teesri tisra tisre tisri thisra tisara teesara tesra third thard thrid thurd tird therd',
    'chautha chauthe chauthi choutha chouthe chouthi chotha chothe chothi chauta fourth forth forunth fourt fort phorth foorth',
    'fifth fift fith paanchwa paanchva panchwa panchva pachwa pachva panchvi paanchvi',
    'sixth sikth chhatha chatha chhata chhathi'].forEach((words, i) => words.split(' ').forEach(w => { ORD[w] = i; }));
  'last lost aakhri akhri aakhiri akhiri'.split(' ').forEach(w => { ORD[w] = -1; });
  const TABS = { stock: 'stock', location: 'stock', locations: 'stock', alerts: 'alert', bins: 'bin', 'bina location': 'stock', 'no location': 'stock', alert: 'alert', 'stock alert': 'alert', 'kam stock': 'alert', 'low stock': 'alert',
    bin: 'bin', moving: 'mov', 'moving item': 'mov', physical: 'phys', 'physical stock': 'phys', ginti: 'phys' };
  const SUBS = { sticker: 'sp', shifted: 'sh', shift: 'sh', 'bin print': 'bp' };
  const without = (words, list) => words.filter(w => !list.split(' ').includes(w));

  function pickRow(n) {
    const inGate = isOpen('gpOv', 'show');
    const list = Array.from(document.querySelectorAll(inGate ? '.gp-dd .dd-item' : '.dd-item[data-i]'))
      .filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
    const el = list[n < 0 ? list.length - 1 : n];
    if (!el) return say(list.length ? 'List me itne item nahi hain' : 'Koi list khuli nahi hai');
    if (inGate) return el.click();
    remember();
    pickItem(+el.dataset.i);
  }

  // scroll, item chunna, tab badalna, naam lekar band karna
  function smart(text) {
    const words = clean(text).split(' ').map(w => FIX[w] || w);
    const has = list => words.some(w => list.split(' ').includes(w));
    if (auto && /^(?:ruko|ruk jao|roko|rok do|stop|bas)$/.test(words.join(' '))) { stopAuto(); return true; }

    // har screen par "scroll slow", "tez scroll", chalte scroll me sirf "dheere"
    const sp = speedAsk(words.filter(w => !P_FILL.has(w)), !!auto);
    if (sp) {
      pSpeed = sp;
      const dir = has('upar up top') ? -1 : has('neeche down bottom end') ? 1 : lastDir || 1;
      if (has('scroll')) scroll(dir, false, true);
      say('Scroll ' + (sp === 1 ? 'slow' : sp === 6 ? 'fast' : 'normal'));
      return true;
    }

    if (words.every(w => SV.has(w)) && has('scroll upar neeche up down aur more top bottom')) {
      const dir = has('upar up top') ? -1 : has('neeche down bottom end') ? 1 : has('aur more') ? lastDir || 1 : 1;
      scroll(dir, has('sabse bilkul pura poora top bottom end'), has('raho karte lagatar continue chalte'), has('thoda'));
      return true;
    }

    let rest = without(words, 'item wala wali select chuno lo kholo dikhao karo kar do open');
    if (rest.includes('number')) {
      const n = numOf(without(rest, 'number').join(' '));
      if (n) { pickRow(n - 1); return true; }
    }
    rest = without(rest, 'one number no ne');
    if (rest.length === 1 && rest[0] in ORD) { pickRow(ORD[rest[0]]); return true; }

    const core = without(words, 'tab tap list dikhao kholo khol open jao par pe me mein wala switch chalo chala chale gaya hai karo kar do').join(' ');
    if (isOpen('notifPanel') || words.includes('tab')) {
      const order = visTabs();
      let name = TABS[core], sub = SUBS[core];
      if (sub) name = 'bin';
      if (!name && core) {
        const btn = Array.from(document.querySelectorAll('.notif-tab')).find(b => norm(b.textContent.replace(/[^a-zA-Z ]/g, ' ')) === norm(core));
        if (btn) name = btn.id.replace('notifTab', '').toLowerCase();
      }
      const step = /^(?:next|agla)$/.test(core) ? 1 : /^(?:previous|pichla|pichhla)$/.test(core) ? -1 : 0;
      if (step) name = order[(order.indexOf(activeNotifTab) + step + order.length) % order.length];
      if (name) {
        if (!order.includes(name)) say('Is tab ki permission nahi hai');
        else tab(name, sub);
        return true;
      }
    }

    const target = without(words, 'band close karo kar do isko ise ye');
    if (target.length < words.length && has('band close') && target.length &&
        target.every(w => 'popup screen window map notification scanner camera command list tab'.split(' ').includes(w))) return closeTop();
    return false;
  }

  /* ── dheela match: aage-peeche ke faltu shabd aur kram maaf ── */
  const VERBS = new Set('dikhao kholo khol open jao chalo batao hai ye yeh the a an page screen wala abhi iska iski isko mera meri ok accha ab hey thik lagao chalu'.split(' '));
  function near(a, b) {   // lambe shabd me ek akshar ki galti chalegi
    if (a === b) return true;
    if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
  }
  const coreOf = t => norm(t).split(' ').filter(w => w && !VERBS.has(w)).sort();
  function loose(table, alts) {
    for (const a of alts.slice(0, 3)) {
      const t = coreOf(a);
      const hit = t.length && table.find(c => c[1].split('|').some(p => {
        const q = coreOf(p);
        return q.length === t.length && q.every((w, i) => near(w, t[i]));
      }));
      if (hit) return hit;
    }
    return null;
  }

  const UI = [   // ye Gate Pass me bhi chalte hain
    ['Command list', 'command dikhao|command|command list|command open|open command|dikhao command|help|help dikhao|kya bol sakta hu|kya bol sakte hai|kya kya bol sakte hai|kaise bolu|madad|command batao', () => showHelp()],
    ['Ball dayen', 'ball right corner|go right corner|right corner|ball right|move right', () => window.voMove(['ball right'])],
    ['Ball bayen', 'ball left corner|go left corner|left corner|ball left|move left', () => window.voMove(['ball left'])],
    ['Ball neeche', 'ball bottom corner|bottom corner|ball niche|move down', () => window.voMove(['ball bottom'])],
    ['Ball upar', 'ball top corner|top corner|ball upar|move up', () => window.voMove(['ball top'])],
    ['Ball beech me', 'ball center|ball beech me|move center', () => window.voMove(['ball center'])],
    ['Ball hatao', 'move|ball move|yahan se hato|move from here|ball hato', () => window.voMove(['ball move'])],
    ['Screen band', 'band|close|back|go back|piche|peeche|piche jao|popup band|list band|close command|band command|band karo|bahar aao|wapas jao|ise band karo|isko band karo', () => closeTop()]
  ];
  const MAIN = [
    ['Box khali', 'clear|clear search|erase|saaf|mitao|khali|search hatao|box khali karo|sab saaf karo|search saaf karo', () => { remember(); clearSearch(); return 'unlock'; }],
    ['Stock sunna', 'tell stock|how much stock|stock kitna hai|kitna stock hai|kitna maal hai|quantity batao|stock batao|kitna bacha hai|stock kitna bacha hai|kitna maal bacha hai|kitna pada hai|stock kitna|kitna stock|stock batado|kitne piece hai', () => { const i = item(); if (i) speak('Stock ' + (i.curr_stock === undefined || i.curr_stock === '' ? 'nahi pata' : i.curr_stock)); }],
    ['Location sunna', 'where is it|tell location|kahan hai|kaha hai|kahan rakha hai|kaha rakha hai|location batao|kis rack|kis rack hai|kidhar hai|kidhar rakha hai|kahan pada hai|kahan padi hai|kahan milega|location kya hai|kis jagah hai', () => { const i = item(); if (i) speak(i.location ? 'Location ' + i.location : 'Location nahi hai'); }],
    ['Naam sunna', 'item name|what is this|ye kya hai|yeh kya hai|naam batao|nam batao|iska naam kya hai|iska naam batao|naam kya hai', () => { const i = item(); if (i) speak(i.name); }],
    ['Map', 'naksha|naksha dikhao|nakasha dikhao', () => { if (item()) screen(openMap); }],
    ['Photo', 'tasveer|tasveer dikhao|tasvir dikhao|photu dikhao|tasveer dikhado|photo kaisi hai', () => { if (item()) photo(); }],
    ['Naya material', 'add new material|new material|create item|naya material|naya material jodo|naya saman add', () => screen(() => showAddItemForm($id('searchBox').value))],
    ['Scanner', 'scan|open scanner|scanner|scan dikhao|camera kholo|scanner kholo|scanner chalu|camera chalu|scan karo hai|scanner chalao|camera kholo', () => screen(() => openScanner())],
    ['Torch on', 'torch on|light on|light jalao|torch jalao|torch jala|light jala|torch chalu karo|batti jalao', () => torch(true)],
    ['Torch chalu', 'torch chalu|light chalu', () => torch(true)],
    ['Torch off', 'torch off|light off|light band|torch band|torch bujhao|light bujhao|batti band|batti bujhao|light off karo', () => torch(false)],
    ['Scanner setting', 'scanner setting|scan setting|scan setting kholo|scanner setting kholo', () => { if (!isOpen('scannerOverlay')) screen(() => openScanner()); setTimeout(toggleScannerSettings, 900); }],
    ['Notification', 'notification|open notification|notification dikhao|alert kholo|suchna dikhao', () => tab()],
    ['Bina location stock', 'stock list|no location list|bina location dikhao|bina location', () => tab('stock')],
    ['Kam stock', 'stock alert|low stock|kam stock|kam stock dikhao', () => tab('alert')],
    ['Bin list', 'bin list|open bin list|bin dikhao|bin list dikhao', () => tab('bin', 'bp')],
    ['Moving list', 'moving list|moving item|moving dikhao', () => tab('mov')],
    ['Physical list', 'physical list|ginti list|count list', () => tab('phys')],
    ['Sticker list', 'sticker list|show label|label list|parchi dikhao|sticker dikhao', () => tab('bin', 'sp')],
    ['Shifted list', 'shifted list|shift list|shift list dikhao', () => tab('bin', 'sh')],
    ['Location safai', 'clean location|duplicate location|location safai|location saaf', () => screen(openLocClean)],
    ['Tools', 'open tools|tool links|tools kholo|tools', () => toggleQT()],
    ['Dashboard', 'show stats|dikhao stats|dashboard|hisab dikhao|hisaab dikhao', () => toggleStats()],
    ['Zoom in', 'zoom in|bada|bara', () => mapBtn('mpIn')],
    ['Zoom out', 'zoom out|chhota|chota', () => mapBtn('mpOut')],
    ['Map reset', 'reset map|poora map|poora map dikhao', () => mapBtn('mpRst')],
    ['Route', 'show route|dikhao route|rasta dikhao|raasta dikhao|kaise jaun', () => mapBtn('mpRt')],
    ['Item focus', 'focus item|item dikhao map', () => mapBtn('mpFoc')],
    ['Sticker print screen', 'print sticker|sticker chhapo|sticker chapo|sticker print', () => screen(() => stkPrint())],
    ['Bin print screen', 'print bin list|bin list chhapo|bin list print', () => screen(openBinPrintAll)],
    ['List download', 'download list|list download|list utaro', () => { tab(); setTimeout(() => downloadCmd(['download']), 500); }],
    ['Download screen', 'open download|download kholo|download', () => { if (!dlOpen) toggleDlBar(); switchTab('normal'); $id('dlHead').scrollIntoView({ behavior: 'smooth' }); }],
    ['Upload screen', 'open upload|upload kholo|upload', () => { if (!dlOpen) toggleDlBar(); switchTab('stock'); $id('dlHead').scrollIntoView({ behavior: 'smooth' }); }],
    ['Undo', 'undo|undo it|un do|and do|wapas|wapas lao|vapas lao|pehle jaisa|galti ho gayi|galati ho gayi|wapas karo|wapas le aao|pehle jaisa karo', () => { const f = undoStack.pop(); if (f) f(); else say('Undo ke liye kuch nahi hai'); }],
    ['Refresh', 'refresh|reload|taaza|taja|dobara load karo|taaza karo', () => silentRefresh()]
  ];
  const OLD = [
    ['Store Brain', 'store brain kholo, store brain band, band karo'],
    ['Admin page', 'open admin, admin page khol, admin band, band karo'],
    ['Naam se search', 'item ..., material ..., description ... (jaise: material ball valve)'],
    ['Naya search', 'new item, next, another, naya, agla item'], ['Photo', 'photo, view photo, photo dikhao'],
    ['Map', 'map, open map, show location'], ['Sticker jodna', 'make 10 sticker, 5 sticker banao'],
    ['Gate Pass', 'open gate pass, gate pass banao'], ['Mic band', 'stop, mic band, bas'],
    ['Scroll (har jagah)', 'scroll karo, scroll kar, upar, neeche, thoda aur, sabse neeche, scroll karte raho, scroll slow, scroll fast, dheere, tez, ruko'],
    ['Item chunna (main aur Gate Pass)', 'pehla, dusra wala, teesra item, number 4, aakhri, select second'],
    ['Notification ke tab', 'stock, alert, bin, moving, physical, sticker, shifted, next tab, pichla tab'],
    ['Band karna', 'band karo, close, notification band karo, map close'],
    ['Download & Upload', 'open download, enrich, upload, ledger, close download, band karo'],
    ['File download (jo screen khuli ho)', 'download, download karo, with location download, no location download'],
    ['Location', 'location, location batao, location update'],
    ['Map zoom', 'zoom karo, zoom in, zoom out karo'],
    ['Tab ke andar search', 'search pawan, pawan, bearing search'],
    ['Gate Pass band', 'close gate pass, gate pass band karo, close it'],
    ['Gate Pass ke andar', 'from C34 to C3, qty 5, person name Amit, first, cancel, undo, clear all'],
    ['Similar items', 'open similar, similar items kholo, close similar'],
    ['Similar ki location bharna', 'ye location fill karo, similar location fill karo, dusri location fill karo'],
    ['Location bharna (location update ke baad)', 'saat athara ke teen, 71803, do ke athara ke char, urea godown no 1, first floor no 1'],
    ['Location save', 'save, save kar, save karo, save location; wapas ke liye: undo'],
    ['Stock form me naam', 'Ranjeet, Abhishek, Pawan, Bhuwan, Rachit, Sompal, ya "issue to <naam>"'],
    ['Physical list me naam', 'Pawan Satwal, search Pawan, Pawan ko dhundo'],
    ['Theme aur effect', 'change theme, midnight theme, change effect, snow effect, stop effect, close effect'],
    ['Font', 'font change, poppins font, font bada karo, font size chota, font size normal'],
    ['Save animation aur card', 'rocket animation, thumbs up animation, animation band, card style rounded, card compact'],
    ['Sound aur vibration', 'sound band, sound chalu, vibration band, vibration chalu'],
    ['Greeting aur din/raat', 'greeting band, bottom bar greeting, spoken greeting chalu, day night theme chalu, theme menu band'],
    ['Mic ball ka size', 'increase your size, decrease size, size badhao, size ghatao, apna size badhao; phir sirf: more, aur, aur jada, kam'],
    ['Mic kya sun sakta hai', 'mic kya kya sun sakta hai, tum kya sun sakte ho, what can you hear'],
    ['Music', 'music chalu, music band, agla gaana, pichla gaana, sitar bajao, tabla bajao, music auto, volume badhao, volume kam']
  ];

  function match(table, alts) {
    for (const a of alts.slice(0, 3)) {
      const t = norm(a);
      const hit = t && table.find(c => c[1].split('|').some(p => norm(p) === t));
      if (hit) return hit;
    }
    return null;
  }
  /* ══ naye command: download bar, location, zoom, gate pass band, tab ke andar search ══ */
  const CL = '(?:close|klose|cloj|clos|klos|band|bandh|bund|exit|bahar|hatao)';
  const GPW = GPG + '\\s*' + GPP;
  const PAD = /\b(?:please|plz|zara|jara|bhai|mujhe|karo|kar|kr|do|de|dena|ko|ka|ki|ke|me|mein|wala|wali|it|this|isko|ise|ye|yeh|the|jao|ho)\b/g;
  const DL = [
    ['normal', /^(?:download|downlod|down load|daunlod|donload|download bar)$/],
    ['upload', /^(?:enrich|inrich|anrich|enrick|enreach|enriched|en rich|in rich|and rich|unrich)$/],
    ['stock', /^(?:upload|uplod|aplod|up load|apload|upload stock|stock upload)$/],
    ['ledger', /^(?:ledger|leger|ledgar|lejar|lezar|lager|laser|letter|lejer|ledger upload)$/]
  ];
  const LOCW = '(?:location|lokation|lokeshan|locason|lokesan|locesion|locetion)';
  const UPDW = '(?:update|updet|apdet|apdate|updat|up date|change|chenj|badlo|badal|badle|edit)';
  const shown = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const plain = t => clean(t).split(' ').map(w => FIX[w] || w).join(' ').replace(PAD, ' ').replace(/\s+/g, ' ').trim();
  const gpShown = () => isOpen('gpOv', 'show');

  function dlOpenTab(tab) {
    const btn = $id('tab' + tab[0].toUpperCase() + tab.slice(1));
    if (!btn || btn.style.display === 'none') return say('Iski permission nahi hai');
    if (isOpen('notifPanel')) closeNotif();
    if (!dlOpen) toggleDlBar();
    switchTab(tab);
    $id('dlHead').scrollIntoView({ behavior: 'smooth' });
  }
  const panelBox = () => Array.from(document.querySelectorAll('#notifPanel input'))
    .find(e => /^(text|search)?$/.test(e.getAttribute('type') || '') && shown(e));
  function extra(alts) {
    const list = alts.slice(0, 3).map(plain);
    const any = re => list.some(t => re.test(t));

    if (any(new RegExp('^(?:' + CL + ' ' + GPW + '|' + GPW + ' ' + CL + ')$')) || (gpShown() && any(new RegExp('^' + CL + '$')))) {
      if (gpShown()) $id('gpClose').click(); else say('Gate Pass khula nahi hai');
      return true;
    }
    if (gpShown()) return false;

    // map zoom
    const z = list.find(t => /\b(?:zoom|zum|jum|joom|zoon|jhoom)/.test(t));
    if (z) { mapBtn(/\b(?:out|aut|aout|chhota|chota|kam|minus)\b|zoomout/.test(z) ? 'mpOut' : 'mpIn'); return true; }

    // download bar ke tab
    const core = list.map(t => t.replace(/\b(?:open|opan|opun|oppen|kholo|khol|show|dikhao|switch|tab|par|pe|chalo|screen|section)\b/g, ' ').replace(/\s+/g, ' ').trim());
    for (const [tab, re] of DL) if (core.some(t => re.test(t))) { dlOpenTab(tab); return true; }
    const shut = list.map(t => t.replace(new RegExp('\\b' + CL + '\\b', 'g'), '').trim());
    const closing = list.some((t, i) => t !== shut[i]);
    const dlWord = shut.some(t => DL.some(d => d[1].test(t)));
    const overlay = ['scannerOverlay', 'bpBack', 'lcBack', 'mpBack', 'notifPanel'].some(i => isOpen(i)) || $id('micHelp');
    if (closing && (dlWord || (!overlay && shut.some(t => !t) && dlOpen))) { if (dlOpen) toggleDlBar(); return true; }

    // tab ke andar: clear se kuch nahi, "search pawan" se search
    if (isOpen('notifPanel')) {
      const texts = alts.slice(0, 3).map(a => pKey(pNorm(a))).filter(Boolean);
      if (texts.length) { tabSearch(texts); return true; }
      return false;
    }

    // location update / location batao / stock batao
    if (any(new RegExp('^(?:(?:new )?' + LOCW + ' ' + UPDW + '|' + UPDW + ' ' + LOCW + '|new ' + LOCW + ')$'))) {
      if (!item()) return true;
      if (typeof can === 'function' && !can('loc')) say('Location update ki permission nahi hai');
      else { showNormalCard(); showUpdateForm(); $id('updateForm').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      return true;
    }
    if (any(new RegExp('^' + LOCW + '(?: (?:batao|bata|kya hai|hai|bolo|sunao))?$'))) {
      const i = item();
      if (i) speak(i.location ? 'Location ' + i.location : 'Location nahi hai');
      return true;
    }
    if (any(/^(?:stock|istock|stok)(?: (?:batao|bata|kya hai|hai|bolo|sunao))?$/)) {
      const i = item();
      if (i) speak(i.curr_stock === undefined || i.curr_stock === '' ? 'Stock pata nahi' : 'Stock ' + i.curr_stock);
      return true;
    }
    return false;
  }

  // sirf kaam wale shabd (scroll kar, tick kar, select kar...) kabhi search me nahi jate
  const ACT = /^(?:scroll|scrol|skrol|iskrol|sroll|tick|tik|tic|untick|select|selact|silect|selet|slect|selekt|chuno|send|seand|bhej|bhejo|save|transfer|print|download|delete|remove|clear|saaf|upar|uper|neeche|niche|nichi|up|down|ruko|ruk|roko|rok|stop|bas|band|close|back|kholo|khol|open|yes|ok|okay|cancel|submit|whatsapp|pr|undo)$/;
  const ACTF = /^(?:kar|karo|kardo|karde|kr|do|de|dena|lo|le|ko|ka|ki|ke|se|me|mein|par|pe|hai|ho|ja|jao|rakho|thoda|thora|aur|more|sab|sabse|sara|saare|bilkul|pura|poora|top|bottom|end|isko|iska|ise|is|esko|ye|yeh|this|it|all|item|items|wala|wali|number|raho|karte|lagatar|lagao|laga|bana|banao|bhai|please|plz|ab|to|na|mat|form|list|\d{1,3}|ek|teen|char|chaar|paanch|one|two|three|four|five)$/;
  function onlyAction(alts) {
    const w = clean(roman(alts[0] || '')).split(' ').filter(Boolean);
    return w.some(x => ACT.test(x)) && w.every(x => ACT.test(x) || ACTF.test(x));
  }

  // notification tab khula ho aur koi command na ho → usi tab me search
  function panelFallback(alts) {
    if (!isOpen('notifPanel') || gpShown() || $id('micHelp')) return false;
    if (!noAI && meaning(clean(roman(alts[0])), true).length) return false;   // search nahi, command hai
    if (STOP.test(clean(alts[0])) || UI.some(c => c === match(UI, alts)) || command(alts)) return false;
    if (onlyAction(alts)) { say('"' + alts[0] + '" yahan nahi chala'); return true; }
    say('Search ke liye pehle "search" ya "find" bolo');
    return true;
  }

  /* ══ location bolkar bharna, save, similar items, theme aur effect ══ */
  // apni jagah yahan jodo: [form me jo likhna hai, bolne ke tareeke]
  const PLACES = [
    ['UREA GODOWN', '(?:urea|uria|yuria|yurea|yooria|ureya|uriya|yuriya|euria|eurea|your ?area)\\s*(?:go ?down|godaun|godam|godaam|gudam|gowdown|got ?down|gordon|golden)'],
    ['FIRST FLOOR', '(?:first|firs|furst|fast|1st|pehla|pahla|pehli)\\s*(?:floor|flor|flour|flower|flow|phlor)']
  ];
  const HN = {};   // location ke number; yahan "sath" = 7
  ('0:zero,jero,ziro,o,oh,shunya|1:1,ek,aik,one,won,van|2:do,doo,doh,dho,two,to,too,tu,de|3:teen,tin,tim,thin,three,tree|4:char,chaar,chor,four,for,chart|' +
   '5:paanch,panch,punch,five|6:che,chhe,chah,cheh,chhah,six|7:saat,sat,sath,saath,seven|8:aath,aat,ath,eight,ate|9:nau,now,nine|10:das,dus,ten|' +
   '11:gyarah,gyara,gyaarah,eleven|12:barah,bara,baarah,twelve|13:terah,tera,thirteen|14:chaudah,choda,chauda,fourteen|15:pandrah,pandra,pandhra,fifteen|' +
   '16:solah,sola,sixteen|17:satrah,satra,satara,seventeen|18:atharah,athara,athar,athra,attara,atara,aathara,athaarah,eighteen|19:unnis,unees,unis,nineteen|' +
   '20:bees,bis,twenty|21:ikkis,ikis|22:bais,baees|23:teis,teees|24:chaubis,chobis|25:pachis,pachees,pacchis|26:chabbis|27:sattais|28:attais|29:untis|' +
   '30:tees,thirty|31:ikattis|32:battis|33:taintis|34:chauntis|35:paintis|36:chattis|37:saintis|38:adtis|39:untalis|40:chalis,forty|50:pachas,pachaas,fifty|60:sixty')
    .split('|').forEach(g => { const [n, list] = g.split(':'); list.split(',').forEach(w => (HN[w] = n)); });

  // "sat athara ke teen", "7 ke 18 ke 3", "71803" → 0007GF1803
  function locCode(text) {
    let s = ' ' + text.toLowerCase().replace(/[.,:\/\\\-]+/g, ' ') + ' ';
    let floor = 'GF';
    s = s.replace(/(\d)(?=[a-z])/g, '$1 ').replace(/([a-z])(?=\d)/g, '$1 ').replace(/\b(?:ground floor|g ?f|jee ef|ji ef|gee ef)(?![a-z])/g, ' ').replace(/(?<![a-z])(ff|sf)(?![a-z])/g, (m, f) => { floor = f.toUpperCase(); return ' '; })
            .replace(/\b(?:location|lokation|lokeshan|locason|loc|rack|number|no|me|mein|may|main|par|pe|dalo|daalo|daal|dal|karo|kar|set|likho|likh|add|bharo|hai)\b/g, ' ');
    const g = [];
    for (const w of s.split(/\s+/).filter(Boolean)) {
      if (/^(?:ke|k|ka|ki|kay|key|kai|kee)$/.test(w)) continue;
      const n = /^\d+$/.test(w) ? w : HN[w];
      if (n === undefined) return '';
      const p = g[g.length - 1];
      if (p && /^[2-9]0$/.test(p) && /^[1-9]$/.test(n)) g[g.length - 1] = String(+p + +n);   // twenty one
      else g.push(n);
    }
    let a, b, c;
    if (g.length === 3 && g[1].length <= 2 && g[2].length <= 2) [a, b, c] = g;
    else if (g.length === 2 && g[1].length === 4) { a = g[0]; b = g[1].slice(0, 2); c = g[1].slice(2); }
    else {
      const d = g.join('');
      if (d.length < 5 || d.length > 8) return '';
      a = d.slice(0, -4); b = d.slice(-4, -2); c = d.slice(-2);
    }
    a = a.replace(/^0+/, '');
    if (!a || a.length > 4) return '';
    return a.padStart(4, '0') + floor + b.padStart(2, '0') + c.padStart(2, '0');
  }

  function placeName(text) {
    const s = text.toLowerCase().replace(/[.,#\-]+/g, ' ').replace(/\s+/g, ' ').trim();
    for (const [name, re] of PLACES) {
      const m = s.match(new RegExp('^(?:location )?(?:' + re + ')\\s*(?:(?:number|nambar|numbar|no|n)\\s*)?([a-z]+|\\d{1,2})?(?: (?:me|mein|dalo|daal do|karo|likho))*$'));
      if (!m) continue;
      if (!m[1]) return name;
      const n = /^\d+$/.test(m[1]) ? m[1] : HN[m[1]];
      if (n !== undefined) return name + ' NO.' + n;
    }
    return '';
  }

  const locForm = () => { const f = $id('updateForm'); return shown(f) ? f : null; };
  function fillLoc(value) {
    const list = Array.from(locForm().querySelectorAll('input,textarea'))
      .filter(e => /^(text|search|tel)?$/.test(e.getAttribute('type') || '') && shown(e) && !e.disabled && !e.readOnly);
    const el = list.find(e => /loc/i.test([e.id, e.name, e.placeholder].join(' '))) || list[0];
    if (!el) return say('Location wala box nahi mila');
    const old = el.value;
    const put = v => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
    put(value);
    undoStack.push(() => put(old));
    DRAFT.push({ alive: () => el.isConnected && shown(el) && el.value === value && !/Updated/.test($id('updateBtn')?.textContent || ''), back: () => put(old) });
    say('Location ' + value + ', save bolo');
  }
  function saveLoc() {
    const f = locForm();
    if (!f) return say('Pehle location update bolo');
    const btn = Array.from(f.querySelectorAll('button,input[type=submit],input[type=button]'))
      .find(b => shown(b) && /save|update|submit/i.test((b.textContent || '') + ' ' + (b.value || '') + ' ' + b.id));
    if (!btn) return say('Save button nahi mila');
    btn.click();
  }

  function openSimilar() {
    const wrap = $id('aiPanelWrapper');
    if (!shown(wrap)) return say('Pehle item select karo');
    if (!isOpen('aiPanelBody')) toggleAI();
    wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // "ye location fill karo", "dusri location fill karo" → Similar items wali location form me
  const NTH = { pehla: 0, pehli: 0, pahla: 0, pahli: 0, first: 0, dusra: 1, dusri: 1, doosra: 1, doosri: 1, second: 1, teesra: 2, teesri: 2, tisra: 2, tisri: 2, third: 2,
    chautha: 3, chauthi: 3, fourth: 3, paanchwa: 4, paanchwi: 4, panchvi: 4, fifth: 4, chhatha: 5, chhathi: 5, sixth: 5, saatwa: 6, saatwi: 6, seventh: 6 };
  const FILLV = /^(?:fill|fil|phil|feel|field|fell|bhar|bharo|bhardo|dalo|daalo|daal|dal|likho|likh|copy|kopi|lagao|select|use)$/;
  const FILLO = /^(?:location|lokation|lokeshan|locason|lokesan|loc|similar|similer|simillar|smiler|suggestion|sajeshan|suggested|wali|wala|ye|yeh|this|wo|woh|vo|same|se|ko|me|mein|form|kar|karo|kardo|do|de|the|it|number|no)$/;
  function fillSimilar(text) {
    const w = text.split(' ');
    let nth = -1;
    const rest = w.filter((x, i) => {
      if (x in NTH) { nth = NTH[x]; return false; }
      if (/^(?:number|no)$/.test(w[i - 1] || '') && HN[x] > 0) { nth = HN[x] - 1; return false; }
      return true;
    });
    const verb = rest.some(x => FILLV.test(x));
    if (!verb || !rest.every(x => FILLV.test(x) || FILLO.test(x))) return false;
    if (!item()) return true;
    if (typeof can === 'function' && !can('loc')) { say('Location update ki permission nahi hai'); return true; }
    const el = nth < 0 ? document.querySelector('#aiPanel .sx-sug-loc') : document.querySelectorAll('#aiPanel .sx-row .sx-loc')[nth];
    if (!el) { say('Similar items me ye location nahi hai'); return true; }
    const loc = el.textContent.replace('📍', '').trim();
    showNormalCard();
    applySuggestion(loc);
    say('Location ' + loc.toUpperCase() + ', save bolo');
    return true;
  }

  // theme-addon ke popup ke button hi dabate hain
  function themeDo(fn) {
    const chip = $id('meChip'), pop = () => $id('thPop');
    if (!chip || !pop()) return say('Theme file nahi mili');
    const was = isOpen('thPop', 'on');
    if (!was) chip.click();
    const msg = fn(pop());
    if (!was) $id('thBack').click();
    if (msg) say(msg);
  }
  const press = (p, sel) => { const b = p.querySelector(sel); if (b) b.click(); return b; };
  function nextOf(p, attr) {
    const all = Array.from(p.querySelectorAll('[data-' + attr + ']')).filter(b => /^\d+$/.test(b.dataset[attr]));
    const b = all[(all.findIndex(x => x.classList.contains('on')) + 1) % all.length];
    if (!b) return 'Nayi theme file lagao';
    const name = b.textContent.replace(/[^A-Za-z ]/g, '').trim();
    b.click();
    return name;
  }

  const TH = '(?:theme|themes|theam|theem|them|thim|thime|team|teem|deem)';
  const EF = '(?:effect|effects|efect|affect|afect|effact|ifect|ifekt|efekt|infect|defect|ifact)';
  const CHG = '(?:change|chenj|chanj|chang|chain|badlo|badal|badlo do|next|new|naya|dusra|doosra|another)';
  const OFF = '(?:stop|stap|istop|close|klose|clos|cloj|band|bandh|off|of|hatao|remove|rok|roko)';
  const ON = '(?:start|chalu|on|lagao|chalao|shuru)';
  const either = (a, b) => new RegExp('^(?:' + a + ' ' + b + '|' + b + ' ' + a + ')$');
  const FXN = { snow: 0, baraf: 0, rain: 1, barish: 1, baarish: 1, petals: 2, petal: 2, phool: 2, bubbles: 3, bubble: 3, stars: 4, star: 4, taare: 4,
    fireflies: 5, firefly: 5, jugnu: 5, leaves: 6, leaf: 6, patte: 6, hearts: 7, heart: 7, dil: 7, confetti: 8, balloons: 9, balloon: 9, gubbare: 9,
    blizzard: 10, blizard: 10, blizad: 10, blizzad: 10, diya: 11, diye: 11, deeya: 11, dia: 11, deepak: 11,
    patakhe: 12, patake: 12, patakha: 12, pataka: 12, pathake: 12, fireworks: 12, firework: 12, aatishbazi: 12, atishbazi: 12, holi: 13, holy: 13, gulal: 13, gulaal: 13 };
  // theme ke naam ke aur roop
  const TALT = { crystal: '(?:crystal|cristal|kristal|crystel|christal)', candy: '(?:candy|kandy|candi|kendi)', neon: '(?:neon|niyon|nion|neyon|new on)', maharaja: '(?:maharaja|maharaj|maharaaja|mahraja|maha raja)' };

  /* ══ theme-addon ki nayi setting bolkar: font, size, animation, card, sound, vibration, greeting, din/raat ══
     Poora vaakya samajh aaye tabhi chalta hai; ek bhi anjaan shabd ho to purane command / search waise hi. */
  // [token, bolne / sunne ke roop] — upar wale pehle badalte hain, naya roop yahin jodo
  const SET_W = [
    // value jo do shabd ki hain
    ['v_bigcard', 'big card|bada card|बड़ा कार्ड'], ['v_xl', 'extra large|extra lage|xtra large|extra bada|bahut bada|बहुत बड़ा'],
    ['v_thumb', 'thumbs up|thumb up|thums up|thumsup|thumbsup|thumb|thumbs|angutha|अंगूठा'], ['v_pill', 'top pill|top pil|top peel|top bill'],
    ['v_side', 'side slide|side slid|sideslide'], ['v_bottom', 'bottom bar|bottom baar|botam bar|neeche wali patti|niche wali patti'],
    ['v_default', 'app default|default|difault|defolt|डिफॉल्ट'], ['v_roboto', 'roboto slab|roboto slap|roboto|robot slab'],
    // kis setting ki baat hai
    ['t_say', '(?:spoken|spokan|speaking|speak|bolne wali|bolne wala|voice|बोलने वाली) (?:greeting|greetings|griting|greting|ग्रीटिंग)'],
    ['t_snd', '(?:button|batan|buton|click|klik|tap|बटन) (?:sound|sounds|saund|awaaz|awaz|aawaz|आवाज़|आवाज|साउंड)|sound|sounds|saund|साउंड'],
    ['t_anim', '(?:(?:save|sev|saev|सेव) )?(?:animation|animations|animesan|animeshan|animetion|enimation|enimeshan|एनिमेशन)'],
    ['t_dn', '(?:(?:auto|oto|ऑटो) )?(?:day night|de night|day nite|din raat|din rat|दिन रात|डे नाइट)(?: (?:theme|theam|theem|थीम))?'],
    ['t_size', '(?:font|fonts|fond|phont|text|akshar|अक्षर|फॉन्ट|फोंट) (?:size|saiz|sise|साइज|साइज़)'],
    ['t_font', '(?:font|fonts|fond|phont|phant|फॉन्ट|फोंट)(?: (?:style|stail|स्टाइल))?'],
    ['t_card', '(?:card|cards|kard|कार्ड)(?: (?:style|stail|स्टाइल))?'],
    ['t_vib', 'vibration|vibrations|vibrate|vibretion|vibreshan|vaibreshan|vybration|वाइब्रेशन|वाइब्रेट'],
    ['t_greet', 'greeting|greetings|griting|greting|ग्रीटिंग'],
    ['t_menu', '(?:theme|themes|theam|theem|थीम) (?:menu|setting|settings|box|form|मेनू)|theme|themes|theam|theem|थीम'],
    // value
    ['v_off', 'off|of|band|bandh|bund|stop|hatao|ऑफ|बंद|हटाओ'], ['v_on', 'on|chalu|chaalu|chalao|start|shuru|lagao|laga|lagado|ऑन|चालू|लगाओ'],
    ['v_next', 'change|chenj|chanj|badlo|badal|next|dusra|doosra|agla|बदलो|अगला'], ['v_prev', 'previous|pichla|pichhla|पिछला'],
    ['v_up', 'bada|badha|badhao|bara|bigger|increase|बड़ा|बढ़ाओ'], ['v_down', 'chota|chhota|kam|smaller|decrease|छोटा|कम'],
    ['v_small', 'small|smol|स्मॉल'], ['v_normal', 'normal|narmal|नॉर्मल'], ['v_large', 'large|larj|लार्ज'],
    ['v_poppins', 'poppins|popins|poppin|popin'], ['v_nunito', 'nunito|nunitto|nuneeto'], ['v_baloo', 'baloo|balu|baalu|ballu'],
    ['v_quicksand', 'quicksand|quick sand|quiksand'], ['v_merri', 'merriweather|merry weather|meriweather'], ['v_oswald', 'oswald|oswal|oswold'],
    ['v_ubuntu', 'ubuntu|ubantu|obuntu'], ['v_kalam', 'kalam|kalaam|qalam'], ['v_comfortaa', 'comfortaa|comforta|comfarta'], ['v_hind', 'hind|hindi|hynd'],
    ['v_tick', 'tick|tik'], ['v_confetti', 'confetti|confeti|konfeti'], ['v_stamp', 'stamp|istamp|stemp'], ['v_ripple', 'ripple|ripal|riple'],
    ['v_rocket', 'rocket|roket|raket'], ['v_random', 'random|randam|रैंडम'],
    ['v_rounded', 'rounded|round|raund|gol|गोल'], ['v_sharp', 'sharp|shaarp|शार्प'], ['v_compact', 'compact|kompact|कॉम्पैक्ट'], ['v_spacious', 'spacious|spesious|spacius'],
    ['v_party', 'party|parti|पार्टी'], ['v_typing', 'typing|taiping|टाइपिंग'],
    // faltu shabd
    ['', 'please|plz|zara|jara|bhai|karo|kar|kr|kardo|karde|do|de|dena|ko|ka|ki|wala|wali|set|apply|mode|the|करो|कर|दो|दे|को|का|की|वाला|वाली']
  ].map(([t, re]) => [t, new RegExp('(^| )(?:' + re + ')(?= |$)', 'g')]);

  // setting → [data-k, value ke token (button ke kram me)]
  const SET_K = {
    t_font: ['font', 'v_default v_poppins v_nunito v_roboto v_baloo v_quicksand v_merri v_oswald v_ubuntu v_kalam v_comfortaa v_hind'],
    t_size: ['size', 'v_small v_normal v_large v_xl'],
    t_anim: ['anim', 'v_off v_tick v_confetti v_stamp v_ripple v_rocket v_random v_thumb'],
    t_card: ['card', 'v_default v_rounded v_sharp v_compact v_spacious'],
    t_greet: ['greet', 'v_off v_pill v_bigcard v_side v_party v_typing v_random v_bottom'],
    t_snd: ['snd', 'v_off v_on'], t_vib: ['vib', 'v_off v_on'], t_say: ['say', 'v_off v_on'], t_dn: ['dn', 'v_off v_on']
  };
  const SET_NAME = { font: 'Font', size: 'Font size', anim: 'Save animation', card: 'Card style', greet: 'Greeting', snd: 'Button sound', vib: 'Vibration', say: 'Spoken greeting', dn: 'Auto day night' };

  function setParse(text) {
    let s = text;
    for (const [t, re] of SET_W) s = s.replace(re, (m, a) => a + t);
    const w = s.split(' ').filter(Boolean);
    const target = w.filter(x => x.startsWith('t_'));
    let val = w.filter(x => x.startsWith('v_'));
    if (target.length !== 1 || target.length + val.length !== w.length) return null;
    if (val.length > 1) val = val.filter(v => v !== 'v_on');   // "rocket animation lagao"
    return val.length === 1 ? [target[0], val[0]] : null;
  }

  function settingCmd(alts) {
    const hit = alts.slice(0, 3).map(a => setParse(clean(a))).find(Boolean);
    if (!hit) return false;
    let [t, v] = hit;
    if (t === 't_menu') {                       // sirf band karna; kholna / badalna purane code me hai
      if (v !== 'v_off' || !isOpen('thPop', 'on')) return false;
      $id('thBack').click();
      return true;
    }
    if (t === 't_font' && /^v_(up|down|small|normal|large|xl)$/.test(v)) t = 't_size';   // "font bada karo"
    const [key, list] = SET_K[t], values = list.split(' ');
    const step = /^v_(next|prev|up|down)$/.test(v);
    if (step && (values.length === 2 || (/up|down/.test(v) && key !== 'size'))) return false;
    if (!step && !values.includes(v) && !(v === 'v_on' && (key === 'anim' || key === 'greet'))) return false;
    themeDo(p => {
      const all = Array.from(p.querySelectorAll('[data-k="' + key + '"]'));
      if (!all.length) return 'Nayi theme file lagao';
      const now = Math.max(0, all.findIndex(b => b.classList.contains('on')));
      let n = values.indexOf(v);
      if (v === 'v_next') n = (now + 1) % all.length;
      else if (v === 'v_prev') n = (now + all.length - 1) % all.length;
      else if (v === 'v_up') n = Math.min(all.length - 1, now + 1);
      else if (v === 'v_down') n = Math.max(0, now - 1);
      else if (n < 0) n = now || 1;             // "animation chalu": band tha to pehla wala
      const b = p.querySelector('[data-k="' + key + '"][data-v="' + n + '"]');
      if (!b) return 'Nayi theme file lagao';
      const label = b.textContent.replace(/[^A-Za-z ]/g, '').trim();
      b.click();
      return SET_NAME[key] + ': ' + label;
    });
    return true;
  }

  function newCommand(alts) {
    if (gpShown() || $id('micHelp')) return false;
    const raw = alts.slice(0, 5).map(clean);
    const list = raw.map(t => t.replace(/\b(?:please|plz|zara|jara|bhai|mujhe|karo|kar|kr|do|de|dena|ko|ka|ki|wala|wali|the|ho|jao)\b/g, ' ').replace(/\s+/g, ' ').trim());
    const any = re => raw.some(t => re.test(t)) || list.some(t => re.test(t));

    // similar items
    if (raw.slice(0, 3).some(fillSimilar)) return true;
    if (any(/^(?:(?:close|klose|band) (?:similar|similer)(?: items?)?|(?:similar|similer)(?: items?)? (?:close|klose|band))$/)) { if (isOpen('aiPanelBody')) toggleAI(); return true; }
    if (any(/^(?:(?:open|opan|show|dikhao|view|see) )?(?:similar|similer|simillar|similor|simlar|simmilar|semilar|smiler|similarly|milte julte|milta julta)(?: (?:items?|itam|aitem|aitam|iten|material|one))?(?: (?:tab|list))?(?: (?:kholo|khol|open|dikhao|dikha|batao))?$/)) { openSimilar(); return true; }

    // save
    const SAVE = '(?:save|sav|saev|seve|sev|sef|seif|safe|shave|saved|save it)';
    const LW = '(?:location|lokation|lokeshan|locason|loc|lok|lock|log|look)';
    if (any(new RegExp('^(?:' + SAVE + '(?: ' + LW + ')?|' + LW + ' ' + SAVE + ')$'))) { saveLoc(); return true; }

    // font, size, animation, card, sound, vibration, greeting, din/raat
    if (settingCmd(alts)) return true;

    // effect
    if (any(either(OFF, EF))) { themeDo(p => (press(p, '[data-fx="off"]') ? 'Effect band' : 'Nayi theme file lagao')); return true; }
    if (any(either(CHG, EF))) { themeDo(p => 'Effect ' + nextOf(p, 'fx')); return true; }
    if (any(either('(?:auto|oto)', EF))) { themeDo(p => (press(p, '[data-fx="auto"]') ? 'Effect auto' : 'Nayi theme file lagao')); return true; }
    if (any(either(ON, EF))) { themeDo(p => (press(p, '[data-fx="auto"]') ? 'Effect chalu' : 'Nayi theme file lagao')); return true; }
    // "neon theme lagao", "holi wala effect laga do": naam ke aas-paas ke shabd hatao
    const named = list.map(t => t.replace(/\b(?:lagao|laga|lagado|lagade|lagana|dikhao|dikha|chalao|chalu|set|apply|ye|yeh|3d|3 d|three d|thri di|3 di)\b/g, ' ').replace(/\s+/g, ' ').trim());
    const anyName = re => any(re) || named.some(t => re.test(t));
    const fx = Object.keys(FXN).find(n => anyName(either(n, EF)));
    if (fx) { themeDo(p => (press(p, '[data-fx="' + FXN[fx] + '"]') ? fx + ' effect' : 'Nayi theme file lagao')); return true; }

    // theme
    if (any(either(CHG, TH))) { themeDo(p => 'Theme ' + nextOf(p, 'i')); return true; }
    if (any(either('(?:auto|oto)', TH))) { themeDo(p => (press(p, '[data-m="1"]') ? 'Theme auto' : '')); return true; }
    const NAMES_T = 'ocean emerald sunset royal rose teal midnight gold coffee slate forest aurora lavender coral indigo wine crystal candy neon maharaja kaanch'.split(' ');
    const k = NAMES_T.findIndex(n => anyName(either(TALT[n] || n, TH)));
    if (k >= 0) { themeDo(p => (press(p, '[data-i="' + k + '"]') ? 'Theme ' + NAMES_T[k] : '')); return true; }
    if (any(new RegExp('^(?:(?:open|show|dikhao) )?(?:theme|themes|theam|theem|effect|effects)(?: (?:kholo|open|dikhao|setting))?$'))) {
      if (!$id('meChip')) say('Theme file nahi mili'); else if (!isOpen('thPop', 'on')) $id('meChip').click();
      return true;
    }

    // location form khula ho tabhi bola hua location bharo
    if (locForm()) {
      const value = alts.map(placeName).find(Boolean) || alts.map(locCode).find(Boolean);
      if (value) { fillLoc(value); return true; }
      // samajh na aaye to chup: ye agle item ka number ho sakta hai
    }
    return false;
  }

  /* ══ item select ho to location bolkar jodna / similar se chunna ══ */
  const LT_W = /(?<![a-z])(?:locations|location|lokation|lokeshan|locason|lokesan|lokasan|lokason|lokeson|lokesn|locashan|locesion|locetion|lucation|loc|jagah|jagha|लोकेशन|लोकेसन|जगह)(?![a-z])/g;
  const LT_SIM = /(?:similar|similer|simillar|similor|simlar|simmilar|semilar|smiler|milte julte|milta julta|milti julti|suggestion|sajeshan|suggested|same|सिमिलर)/;
  const LT_ADD = /^(?:add|ad|aid|jodo|jod|dalo|daalo|daal|dal|likho|likh|new|naya|nayi|nai|set|lagao|laga|banao|do|de|dena|karo|kar|kardo|karde|karna|hai|update|updet|apdet|change|badlo|badal|edit|bharo|bhar|fill|form|kholo|khol|open|nahi|please|plz|bhai|zara|jara|ab|isko|iski|ise|is|item|ka|ki|ko|me|mein|जोड़ो|डालो|लिखो|नया|नई|करो|कर|दो|भरो)$/;
  const LT_NTH = { '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, one: 0, ek: 0, two: 1, three: 2, char: 3, four: 3, पहला: 0, पहली: 0, दूसरा: 1, दूसरी: 1, तीसरा: 2, तीसरी: 2 };

  // sirf tab, jab location update ka form khula ho (aur save na hua ho)
  const LT_ORD = { pehla: 0, pehle: 0, pahle: 0, pahila: 0, pehlaa: 0, ist: 0, '1st': 0, sectond: 1, secand: 1, sekand: 1, '2nd': 1, dusre: 1, doosre: 1, tisara: 2, tisre: 2, teesre: 2, thard: 2, thrid: 2, '3rd': 2, '4th': 3, '5th': 4, '6th': 5,
    last: -1, lasht: -1, akhri: -1, aakhri: -1, aakhiri: -1, akhiri: -1, antim: -1, चौथा: 3, आखिरी: -1, लास्ट: -1, पहले: 0, तीसरे: 2 };
  const LT_HI = { 'शून्य': '0', 'जीरो': '0', 'एक': 'ek', 'दो': 'do', 'तीन': 'teen', 'चार': 'char', 'पांच': 'paanch', 'पाँच': 'paanch', 'छह': 'che', 'छः': 'che', 'सात': 'saat', 'आठ': 'aath', 'नौ': 'nau', 'दस': 'das', 'के': 'ke', 'का': 'ka', 'में': 'me', 'डाल': 'dal', 'डालो': 'dalo' };
  const LT_SKIP = /^(?:wala|wali|wale|vala|vali|choose|chuno|chunna|chun|select|selekt|selact|lagao|laga|dalo|daalo|daal|dal|bharo|bhar|fill|karo|kar|kardo|do|de|number|no|item|items|ko|ka|ki|me|mein|ye|yeh|wo|woh|is|iska|iski|iske|uska|uski|uske|please|plz|bhai|zara|jara|वाला|वाली|चुनो|करो)$/;
  // ye shabd dusre command ke hain, inhe similar item ka naam mat samjho
  const LT_CMD = /^(?:map|photo|stock|gate|gatepass|pass|save|undo|wapas|search|find|naya|new|next|another|open|close|band|scanner|scan|sticker|physical|download|upload|theme|effect|notification|alert|bin|help|stop|bas|mic|clear|delete|remove|scroll|refresh|tools|zoom|add|update|batao|similar|print|shift|moving|list)$/;

  function ltPick(el, save) {
    if (!el) { say('Similar items me ye nahi hai'); return true; }
    const loc = el.textContent.replace('📍', '').trim().toUpperCase();
    const box = $id('updateLocation');
    box.value = loc;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    if (save) updateLocation(); else say('Location ' + loc + ', save bolo');
    return true;
  }

  // form khula ho: number / sap / naam se similar chuno, ya bola hua code bharo
  function ltForm(t, save) {
    if (typeof dropdownEl !== 'undefined' && dropdownEl && dropdownEl.classList.contains('open')) return false;   // search list khuli hai
    const words = t.split(' ').filter(Boolean);
    const rows = Array.from(document.querySelectorAll('#aiPanel .sx-row')).map(r => ({
      loc: r.querySelector('.sx-loc'), sap: r.querySelector('.sx-sap').textContent.trim(), name: r.querySelector('.sx-name').textContent.toLowerCase() }));
    const only = list => {
      const locs = new Set(list.map(r => r.loc.textContent.trim()));
      if (locs.size === 1) return ltPick(list[0].loc, save);
      say(list.length + ' item mile, poora naam ya "dusra wala" bolo');
      return true;
    };

    // bharne ke baad ke agle kadam: haan / galat / agla option / kya bhara / cancel
    const box = $id('updateLocation'), filled = box.value.trim().toUpperCase();
    const asking = pending && Date.now() < pending.till;   // koi aur sawaal chal raha ho to "haan" uska hai
    if (filled && !asking && /^(?:haan|han|ha|yes|ok|okay|done|pakka|sahi|sahi hai|theek hai|thik hai|ho gaya save|हां|हाँ)(?: (?:hai|karo|kar do))?$/.test(t)) { updateLocation(); return true; }
    if (filled && /^(?:galat|galat hai|hatao|hata do|mitao|mita do|clear|clear karo|saaf|saaf karo)$/.test(t)) {
      box.value = '';
      box.dispatchEvent(new Event('input', { bubbles: true }));
      say('Hata diya, location bolo');
      return true;
    }
    if (filled && /^(?:kya (?:bhara|likha)(?: hai)?|padho|padh ke sunao)$/.test(t)) { say('Location ' + filled); return true; }
    const step = t.match(/^(agla|next|koi aur|pichla|previous) (?:wala|wali|option|suggestion)$/);
    if (step && rows.length) {
      const i = rows.findIndex(r => r.loc.textContent.replace('📍', '').trim().toUpperCase() === filled);
      const move = /pichla|previous/.test(step[1]) ? -1 : 1;
      // ek hi location wale rows chhod kar agli alag location
      for (let n = 1; n <= rows.length; n++) {
        const r = rows[((i < 0 ? (move > 0 ? -1 : 0) : i) + move * n + rows.length * 2) % rows.length];
        if (r.loc.textContent.replace('📍', '').trim().toUpperCase() !== filled) return ltPick(r.loc, save);
      }
      say('Aur koi alag location nahi hai');
      return true;
    }
    if (/^(?:cancel|cancel karo|rehne do|form band|form band karo|form close|close form)$/.test(t) && !asking) { toggleUF(); say('Form band'); return true; }

    // pehla / dusra / last wala
    const ord = { ...NTH, ...LT_NTH, ...LT_ORD };
    const at = words.filter(w => w in ord && !/^(?:[1-9]|one|ek|two|three|char|four)$/.test(w));
    const rest = words.filter(w => !LT_SKIP.test(w) && !at.includes(w));
    if (rows.length && at.length === 1 && !rest.length) return ltPick(rows.length ? rows[ord[at[0]] < 0 ? rows.length - 1 : ord[at[0]]]?.loc : null, save);
    const num = t.match(/^(?:number|no) ([1-9])(?: (?:wala|wali))?(?: (?:chuno|select|lagao))?$|^([1-9]) (?:number|no)(?: (?:wala|wali))?(?: (?:chuno|select|lagao))?$/);
    if (num && rows.length) return ltPick(rows[(num[1] || num[2]) - 1]?.loc, save);

    // SAP ke aakhri ank: "1843", "843 wala", "sap 843"
    const keyed = /(?:^| )(?:sap|wala|wali|code|last)(?: |$)/.test(t);
    const digits = words.filter(w => !LT_SKIP.test(w) && !/^(?:sap|code|last)$/.test(w)).join('');
    if (/^\d{3,10}$/.test(digits) && (keyed || (words.length === 1 && digits.length >= 4))) {
      const hit = rows.filter(r => r.sap.endsWith(digits));
      if (hit.length) return only(hit);
      if (/(?:^| )sap(?: |$)/.test(t)) { say(digits + ' wala SAP similar me nahi hai'); return true; }
    }

    // bola hua location code: "ek do tin", "ek ke do ke teen me dal do"
    const code = t.replace(/(?: (?:me|mein))?(?: (?:dal|daal|dalo|daalo|bhar|likh|kar)(?: (?:do|de|dena))?)$/, '')
      .replace(/\b(?:se|fir|phir|aur|and|column|bin|dot|dash)\b/g, ' ').replace(/\s+/g, ' ').trim();
    const loc = placeName(code) || locCode(/^\d{3}$/.test(code) ? code.split('').join(' ') : code);
    if (loc) { fillLoc(loc); if (save) updateLocation(); return true; }

    // similar item ka naam
    const name = words.filter(w => !LT_SKIP.test(w));
    if (name.length && !isCmd(t) && name.every(w => w.length >= 3 && /^[a-z]+$/.test(w)) && !(name.length === 1 && LT_CMD.test(name[0])) && !name.some(w => /^(?:naya|new|next|search|find|open|close)$/.test(w))) {
      const hit = rows.filter(r => { const has = r.name.split(/[^a-z0-9]+/); return name.every(w => has.some(h => h.startsWith(w))); });
      if (hit.length) return only(hit);
    }
    return false;
  }

  function locTalk(alts) {
    if (typeof currentItem === 'undefined' || !currentItem || gpShown() || $id('micHelp') || (!taught && cFind(alts))) return false;
    if (['notifPanel', 'phSheet', 'scannerOverlay', 'mpBack', 'imBack', 'lcBack', 'bpBack'].some(i => isOpen(i)) || !shown($id('itemCard'))) return false;
    if (typeof addItemMode !== 'undefined' && addItemMode) return false;
    const allowed = () => {
      if (typeof can !== 'function' || can('loc')) return true;
      say('Location update ki permission nahi hai');
      return false;
    };

    for (const a of alts.slice(0, 3)) {
      let t = String(a).toLowerCase().replace(/[.?!,।]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
      // "... save kar do" saath me bola ho to bharte hi save
      const SV = new RegExp('\\s+' + SAVE_W + '(?: ?' + SAVE_END + ')*$');
      const save = SV.test(t);
      t = t.replace(SV, '');
      const UPD = /(?: (?:update|set))(?: (?:karo|kar do|kardo))?$/;   // "location A12 set karo" = save
      t = t.replace(/[०-९]/g, d => '०१२३४५६७८९'.indexOf(d)).split(' ').map(w => LT_HI[w] || w).join(' ');
      // kaam ho gaya, ab agla bina location wala item
      if (/^(?:agla|next|dusra) (?:bina location|no location|without location)(?: (?:wala|item))*(?: (?:kholo|dikhao|lao))?$/.test(t)) {
        const list = getStockNoLocationItems();
        const i = list.findIndex(x => x.sn === currentItem.sn);
        const next = list.find((x, k) => k > i && x.sn !== currentItem.sn) || list.find(x => x.sn !== currentItem.sn);
        if (!next) { say('Aur koi bina location wala item nahi hai'); return true; }
        ddItems = [next];
        pickItem(0);
        say(next.name);
        return true;
      }
      const words = t.split(' ');
      const hasLoc = new RegExp(LT_W.source).test(t);

      // 1) similar items se chunna
      const sim = LT_SIM.test(t);
      const at = words.find(w => w in NTH || w in LT_NTH);
      const pick = words.some(w => FILLV.test(w) || /^(?:wala|wali|choose|chuno|वाला|वाली)$/.test(w));
      const shut = /(?:open|opan|show|dikhao|dikha|view|see|kholo|khol|batao|bata|close|klose|band)(?![a-z])/.test(t);
      if (!shut && ((sim && (at || pick || hasLoc || save)) || (hasLoc && at && words.some(w => w in NTH)))) {
        let nth = at === undefined ? 0 : (at in NTH ? NTH[at] : LT_NTH[at]);
        const rest = t.replace(new RegExp(LT_SIM.source, 'g'), ' ').replace(LT_W, ' ').split(/\s+/).filter(Boolean);
        const clear = rest.every(w => w === at || FILLV.test(w) || FILLO.test(w) || LT_ADD.test(w) ||
          /^(?:wala|wali|choose|chuno|number|no|item|items|vala|vali|वाला|वाली)$/.test(w));
        if (clear) {
          if (!allowed()) return true;
          const all = document.querySelectorAll('#aiPanel .sx-row .sx-loc');
          const el = (at === undefined && document.querySelector('#aiPanel .sx-sug-loc')) || all[nth];
          if (!el) { say('Similar items me ye location nahi hai'); return true; }
          const loc = el.textContent.replace('📍', '').trim();
          const sn = currentItem.sn;
          showNormalCard();
          applySuggestion(loc);
          if (save) setTimeout(() => { if (currentItem && currentItem.sn === sn && $id('updateLocation')) updateLocation(); }, 250);
          else say('Location ' + loc.toUpperCase() + ', save bolo');
          return true;
        }
      }

      const box = $id('updateLocation');
      const over = dlScope();
      const covered = (over && !over.inBar) || isOpen('lmModal') || isOpen('thPop', 'on');
      if (box && shown(box) && !/Updated/.test($id('updateBtn')?.textContent || '') && !hasLoc && !covered && !STOP.test(t)) {
        if (!allowed()) return true;
        if (ltForm(t, save)) return true;
      }

      if (!hasLoc) continue;
      const rest = t.replace(LT_W, ' ').split(/\s+/).filter(Boolean);
      const value = rest.filter(w => !LT_ADD.test(w));
      const open = () => {
        const f = $id('updateLocation');
        if (f && shown(f) && !/Updated/.test($id('updateBtn')?.textContent || '')) return;   // pehle se khula: bhara hua mat mitao
        showNormalCard();
        showUpdateForm();
        $id('updateForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
      };

      // 2) sirf "location" / "location add karo": form kholo
      if (!value.length) {
        const empty = !String(currentItem.location || '').trim();
        const asked = rest.some(w => !/^(?:hai|ka|ki|please|plz|bhai|is|item|isko|iski|nahi)$/.test(w));
        if (save || (!empty && !asked)) continue;   // location hai to "location" bolne par pehle jaisa sunaye
        if (!allowed()) return true;
        open();
        say('Location bolo');
        return true;
      }

      // 3) "location A12" / "location sat athara ke teen": form kholkar bharo
      const code = value.join(' ');
      const flat = value.join('').toUpperCase();
      const setIt = save || UPD.test(t);
      const loc = placeName(code) || locCode(code) || (/^(?=.*\d)(?=.*[A-Z])[A-Z0-9\-\/]{2,16}$/.test(flat) ? flat : '');
      if (!loc) continue;
      if (!allowed()) return true;
      open();
      fillLoc(loc);
      if (setIt) updateLocation();
      return true;
    }
    return false;
  }

  /* ══ Bins tab: Bin / Sticker / Shifting aur uske andar ke kaam ══ */
  const BT_WORDS = [
    [/(?<![a-z])(?:bins|been|beans|bean|binz|bin's)(?![a-z])|बिन्स|बिन/g, 'bin'],
    [/(?<![a-z])(?:stickers|stiker|stikar|sticar|stikkar|stickar|estikar|isticker)(?![a-z])|स्टिकर/g, 'sticker'],
    [/(?<![a-z])(?:shifted|shifting|sifting|sifted|sift|shipted|shipting|swift)(?![a-z])|शिफ्टिंग|शिफ्ट/g, 'shift'],
    [/प्रिंट|(?<![a-z])(?:prin|prant|pirnt)(?![a-z])/g, 'print'],
    [/टैब|(?<![a-z])(?:tap|tab)(?![a-z])/g, 'tab'],
    [/(?<![a-z])pin(?= tab(?![a-z]))/g, 'bin'],   // akela "pin" item ka naam ho sakta hai
    [/खोलो|दिखाओ/g, 'kholo']
  ];
  const BT_NUM = { ek: 1, one: 1, do: 2, two: 2, teen: 3, tin: 3, three: 3, char: 4, chaar: 4, four: 4, paanch: 5, panch: 5, five: 5, che: 6, six: 6, saat: 7, seven: 7, aath: 8, eight: 8, nau: 9, nine: 9, das: 10, ten: 10 };

  function binTalk(alts) {
    if ($id('micHelp') || gpShown() || (!taught && cFind(alts))) return false;
    if (['phSheet', 'scannerOverlay', 'mpBack', 'imBack', 'lcBack'].some(i => isOpen(i))) return false;
    let t = String(alts[0]).toLowerCase().replace(/[.?!,।]+(?=\s|$)/g, ' ');
    BT_WORDS.forEach(([re, to]) => { t = t.replace(re, to); });
    t = t.replace(/\s+/g, ' ').trim().replace(/^(?:bhai|please|plz|zara|jara|ab) /, '')
      .replace(/(?: (?:karo|kar do|kardo|karde|kar de|kijiye|do|de|करो|कर दो))$/, '').trim();

    // print preview khula ho
    if (isOpen('bpBack')) {
      if (/^(?:print|print karo|nikalo|chhapo|chapo)$/.test(t)) { bpDoPrint(); return true; }
      if (/^(?:cancel|close|print band|preview band|wapas jao)$/.test(t)) { closeBinPrint(); return true; }
      if (/^(?:zoom|zoom print|bada|chhota|chota)$/.test(t)) { $id('bpZoomBtn').click(); return true; }
      const q = t.match(/^qr (on|off|chalu|band|lagao|hatao)$/);
      if (q) { const c = $id('bpQrT'); if (c.checked !== /on|chalu|lagao/.test(q[1])) c.click(); return true; }
      if (/^(?:printed|printed ho gaya|print ho gaya)$/.test(t) && shown($id('bpDone'))) { $id('bpDone').click(); return true; }
      return false;
    }

    const panel = isOpen('notifPanel');
    const here = panel && activeNotifTab === 'bin';
    const go = sub => {
      if (typeof can === 'function' && !can('binview')) say('Bins tab ki permission nahi hai');
      else tab('bin', sub);
      return true;
    };

    // tab / section badalna. Bahar se sirf "sticker" ya "shift" akela nahi, saath me list / tab / kholo chahiye
    const OPEN = '(?: (?:tab|list|section|page|wala|wali|kholo|khol|khol de|dikhao|dikha|open|pe chalo|par chalo|chalo|jao|me jao|pe jao))';
    const names = { bp: '(?:bin|bin location|bin card|bin print)', sp: '(?:sticker|sticker print|label|parchi)', sh: '(?:shift|shift list|shift record)' };
    for (const sub of ['bp', 'sp', 'sh']) {
      const n = names[sub];
      const bare = here || sub === 'bp';
      if (new RegExp('^(?:(?:open|show|kholo|dikhao|switch to|switch) )' + n + OPEN + '*$').test(t) ||
          new RegExp('^' + n + OPEN + (bare ? '*' : '+') + '$').test(t)) return go(sub);
    }
    if (!here) return false;

    const sub = stkSub;
    const q = s => $id('notifPanel').querySelector(s);
    const rows = [...$id('notifList').querySelectorAll('.notif-row')].filter(seen);

    if (/^(?:(?:sab|sabhi|all|saare|sare|pura|poora) (?:ka |ko )?print|print (?:all|sab|sabhi|saare|sare))$/.test(t)) {
      if (sub === 'bp' && binPending.length) openBinPrintAll();
      else if (sub === 'sp' && stkQ.length) stkPrint();
      else say('Print ke liye kuch nahi hai');
      return true;
    }
    // ye sab delete / shift hain: confirmation pehle jaisa hi aayega
    if (/^(?:(?:printed|print wale|print ho gaye) (?:clear|hatao|delete|saaf)|(?:clear|delete|hatao|saaf) (?:printed|print wale))$/.test(t)) {
      if (sub === 'bp') clearPrintedBins(); else if (sub === 'sp') stkClearDone(); else say('Yahan printed list nahi hai');
      return true;
    }
    if (sub === 'sp' && /^(?:(?:sab|all|saare|sare) (?:ko )?shift|shift (?:all|sab))$/.test(t)) { stkShiftAll(); return true; }
    if (sub === 'sp' && /^qr (?:on|off|chalu|band|lagao|hatao)$/.test(t)) { stkQrT(/on|chalu|lagao/.test(t)); return true; }
    if (sub === 'sh' && /^(?:csv|csv download|download csv|excel|list download|download list|download)$/.test(t)) { shfCsv(); return true; }
    if (sub === 'sh' && /^(?:(?:clear|delete|saaf) (?:all|sab)|(?:sab|all|saare|sare) (?:clear|delete|hatao|saaf))$/.test(t)) { shfClear(); return true; }

    // ek row: "2 print", "dusra clear", "number 3 quantity 5", "pehla remark urgent"
    const w = t.split(' ');
    if (w[0] === 'number') w.shift();
    const ord = { ...NTH, ...LT_ORD };
    let n = /^\d{1,2}$/.test(w[0]) ? +w[0] - 1 : w[0] in BT_NUM ? BT_NUM[w[0]] - 1 : w[0] in ord ? ord[w[0]] : null;
    if (n === null) return false;
    if (n < 0) n = rows.length - 1;
    const act = w.slice(1).join(' ').replace(/^(?:(?:number|wala|wali|ka|ko|ki|me|mein) )+/, '');
    const row = rows[n];
    const print = /^(?:print|chhapo|chapo)$/.test(act), drop = /^(?:clear|delete|hatao|remove|hata)$/.test(act);
    let m;
    const qty = sub === 'sp' && (m = act.match(/^(?:(?:quantity|qty) (\d{1,3})|(\d{1,3}) (jodo|add|badhao|kam|ghatao|minus)|(plus|minus))$/));
    const rem = sub === 'sp' && (act.match(/^(?:remark|note) (.+)$/));
    if (!print && !drop && !qty && !rem) return false;
    if (!row) { say('Itne item list me nahi hain'); return true; }

    if (sub === 'bp') {
      const loc = row.id.replace('brow-', '');
      if (print) openBinPrint(loc);
      else if (binPending.find(p => p.loc === loc)?.printed) markBinDone(loc);
      else say('Pehle print karo, phir clear hoga');
    } else if (sub === 'sp') {
      const sap = row.dataset.sap, cur = stkQ.find(x => x.sap === sap);
      if (print) stkPrint(sap);
      else if (drop) stkDel(sap);
      else if (rem) { stkRem(sap, rem[1]); say('Remark ' + rem[1]); }
      else if (cur) {
        const v = qty[1] ? +qty[1] : qty[4] ? cur.qty + (qty[4] === 'plus' ? 1 : -1) : cur.qty + (/kam|ghatao|minus/.test(qty[3]) ? -qty[2] : +qty[2]);
        stkQty(sap, v);
        say('Quantity ' + Math.max(1, Math.min(999, v)));
      }
    } else {
      const id = (row.querySelector('[onclick^="shfDel"]')?.getAttribute('onclick') || '').match(/\d+/);
      if (drop && id) shfDel(+id[0]); else say('Shifting list me sirf clear hota hai');
    }
    return true;
  }

  /* ══ map khula ho: zoom kam / zyada / full, aur left / right / upar / neeche ══ */
  const MT = {};   // bola hua shabd → matlab
  Object.entries({
    zoom: 'zoom zum jum joom zoon jhoom ज़ूम जूम',
    in: 'in andar paas pass nazdeek bada bara badhao badha इन',
    out: 'out aut aout bahar door dur chhota chota minus आउट',
    left: 'left lift laft lef baye bayen baaye bayein baen बाएं बायें लेफ्ट',
    right: 'right rait write daye dayen daaye dahine dahina दाएं दायें राइट',
    up: 'up upar uper uppar oopar ऊपर उपर',
    down: 'down niche neeche nichi neche नीचे',
    little: 'thoda thora thodasa zara jara halka slightly थोड़ा थोड़ा',
    lot: 'zyada jyada bahut bohot kaafi ज़्यादा ज्यादा',
    more: 'aur more phir fir dobara और',
    less: 'kam less कम',
    full: 'full ful fool pura poora bilkul ekdam max maximum sabse फुल पूरा',
    reset: 'reset normal',
    fill: 'karo kar kardo karde do de dena map me mein ko ki ka side taraf chalo jao le khisko khiskao sarko sarkao hatao scroll karna please plz bhai करो कर दो'
  }).forEach(([k, v]) => v.split(' ').forEach(w => (MT[w] = k)));
  let mtLast = '';   // "thoda aur" / "thoda kam" ke liye pichla kaam

  function mapTalk(alts) {
    if (!isOpen('mpBack') || isOpen('scannerOverlay') || $id('micHelp') || (!taught && cFind(alts))) return false;
    if (typeof mpZoom !== 'function') return false;
    for (const a of alts.slice(0, 3)) {
      const words = String(a).toLowerCase().replace(/[.?!,।\-]+/g, ' ').trim().split(/\s+/);
      const k = words.map(w => MT[w]);
      if (k.some(x => !x)) continue;                      // koi anjaan shabd: ye map ka command nahi
      const has = x => k.includes(x);
      let act = ['left', 'right', 'up', 'down'].find(has) || (has('out') ? 'out' : has('in') ? 'in' : '');
      const zoom = has('zoom');
      if (has('reset') || (has('full') && !zoom && !act && words.includes('map'))) act = 'reset';
      if (!act && zoom) act = has('less') ? 'out' : 'in';
      let small = has('little');
      if (!act && (has('more') || has('less'))) {          // "thoda aur", "thoda kam"
        const back = { in: 'out', out: 'in', left: 'right', right: 'left', up: 'down', down: 'up' };
        act = mtLast || 'in';
        if (has('less')) act = back[act];
        small = true;
      }
      if (!act) continue;

      const b = mpTV || MP.vb, B = MP.base;
      if (!b) return false;
      const full = has('full') && act !== 'reset';
      if (act === 'reset' || (full && act === 'out')) mpApply(B, true);
      else if (act === 'in' || act === 'out') {
        const f = full ? b.w / (B.w / 6) : has('lot') ? 2.5 : small ? 1.25 : 1.7;
        const z = act === 'in' ? Math.max(1, f) : 1 / f;
        mpZoom(z, b.x + b.w / 2, b.y + b.h / 2, true);
      } else {
        const step = has('lot') ? 0.55 : small ? 0.12 : 0.3;
        const side = act === 'left' || act === 'right', sign = act === 'left' || act === 'up' ? -1 : 1;
        const key = side ? 'x' : 'y', size = side ? b.w : b.h;
        // view ka beech hissa map se bahar na jaye
        const min = B[key] - size / 2, max = B[key] + (side ? B.w : B.h) - size / 2;
        const to = full ? (sign < 0 ? B[key] : B[key] + (side ? B.w : B.h) - size) : b[key] + sign * step * size;
        mpApply({ x: b.x, y: b.y, w: b.w, h: b.h, [key]: Math.min(max, Math.max(min, to)) }, true, 320);
      }
      if (act !== 'reset') mtLast = act;
      return true;
    }
    return false;
  }

  /* ══ "download" har jagah: jo screen / tab saamne hai usi ka download button ══ */
  // mic "download" ko jo jo sunta / likhta hai
  const DLRE = /\b(?:d(?:ow|aw|au|ou|o|a)(?:w|u)?n?[ -]?l(?:oa|oo|ou|au|o|a)r?[dt](?:s|ed|ing)?|(?:don|down|daun|dawn) ?lo(?:o?d|ad)?)\b/gi;
  const DLOK = new Set(('download karo kar do de dena kardo karna karni hai please plz zara jara bhai file list report data excel csv pdf sheet ko ki ka ke me mein ' +
    'ye yeh is isko iska wala wali ab abhi it this the sab all pura poora with without no bina location lokation lokeshan locason cation pending stock item items').split(' '));
  const DLSTRONG = /download|export|\bcsv\b|excel|xlsx|⬇|📥/i;
  const NOLOC = /no[\s_-]*(?:loc|cation)|without|bina|noloc/i;
  const WITHLOC = /with[\s_-]*loc|withloc|location[\s_-]*(?:wala|wali)/i;
  let dlAsk = 0, dlLast = 0;

  const dlLabel = e => [e.textContent, e.value, e.id, e.title, e.className && String(e.className)]
    .concat(Array.from(e.attributes).filter(a => /^(?:onclick|aria-label|download|data-)/.test(a.name)).map(a => a.name + ' ' + a.value)).join(' ');

  // saamne kaunsi screen hai; inBar = Download & Upload wala section
  function dlScope() {
    if (gpShown()) return { root: $id('gpOv') };
    const id = ['bpBack', 'lcBack', 'mpBack', 'notifPanel'].find(i => isOpen(i));
    if (id) return { root: $id(id) };
    // koi aur popup / modal jo aadhi se zyada screen par ho
    let e = document.elementFromPoint && document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    while (e && e !== document.body && e !== document.documentElement) {
      if (getComputedStyle(e).position === 'fixed' && e.offsetHeight > innerHeight / 2) return { root: e };
      e = e.parentElement;
    }
    const head = $id('dlHead');
    return head && typeof dlOpen !== 'undefined' && dlOpen ? { root: head.parentElement, inBar: true } : null;
  }

  function dlButtons(sc) {
    const all = Array.from(sc.root.querySelectorAll('button,a,input[type=button],input[type=submit],[onclick],[role=button],[download]')).filter(e => {
      if (!shown(e) || e.disabled || e.id === 'dlHead') return false;
      // tab badalne / kholne-band karne wale button download nahi hain
      if (/^tab[A-Z]|notifTab|(?:^|[\s_-])tabs?(?:[\s_-]|$)/.test(e.id + ' ' + e.getAttribute('class'))) return false;
      if (/toggle|switch/i.test(e.getAttribute('onclick') || '')) return false;
      const t = dlLabel(e);
      if (/upload|delete|clear|remove/i.test(t) && !/download/i.test(t)) return false;
      return DLSTRONG.test(t) || (sc.inBar && (NOLOC.test(t) || WITHLOC.test(t)));
    });
    return all.filter(e => !all.some(x => x !== e && e.contains(x)));   // andar wala asli button
  }

  const dlName = e => (e.textContent || e.title || e.getAttribute('aria-label') || '').replace(/[^\w ]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);

  // true = download wala bol tha aur sambhal liya
  function downloadCmd(alts) {
    if ($id('micHelp')) return false;
    let text = '';
    const asked = Date.now() - dlAsk < 20000;
    for (const a of alts.slice(0, 3)) {
      const t = clean(a.replace(DLRE, 'download'));
      const w = t.split(' ');
      const onlyWords = w.every(x => DLOK.has(x));
      const choice = NOLOC.test(t) || WITHLOC.test(t);
      // "download ..." ya (download section khula ho / abhi poocha ho) sirf "with location" / "no location"
      if (onlyWords && (w.includes('download') || (choice && /location|cation/.test(t) && (asked || (dlScope() || {}).inBar)))) { text = t; break; }
    }
    if (!text) return false;
    const sc = dlScope();
    if (!sc) return false;                       // kuch khula nahi: purana kaam (Download tab kholna)
    let list = dlButtons(sc);
    if (!list.length) { say('Yahan download button nahi mila'); return true; }
    const want = NOLOC.test(text) ? NOLOC : WITHLOC.test(text) ? WITHLOC : null;
    if (want) {
      list = list.filter(e => want.test(dlLabel(e)));
      if (!list.length) { say('Is naam ka download button nahi mila'); return true; }
    }
    if (list.length > 1) {
      dlAsk = Date.now();
      say('Kaunsa download? ' + list.map(dlName).filter(Boolean).join(' ya '));
      return true;
    }
    if (Date.now() - dlLast < 2500) return true;   // ek bol par do baar download nahi
    dlLast = Date.now();
    dlAsk = 0;
    list[0].click();
    say('Download ho raha hai');
    return true;
  }

  // true = command chal gaya
  /* ══ bareek kaam: stock form, tick, PR, transfer, koi bhi button ══ */
  let pending = null, taught = false, activeRun = null;
  const RISKY = /save|delete|remove|clear|saaf|hata|merge|move|shift all|yes|send|bhej|print|done|update|submit/i;
  const ask = (label, fn) => GATE.ask(label, fn);
  const seen = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  // sabse upar wali khuli screen
  function topLayer() {
    if ($id('zcAsk')) return $id('zcAsk');
    if ($id('zcModal')) return $id('zcModal');
    if (isOpen('phSheet')) return $id('phSheet');
    const pr = $id('prmList');
    if (seen(pr)) return pr.parentElement;
    if (isOpen('mpBack')) return $id('mpBack');
    if (isOpen('imBack')) return $id('imBack');
    if (isOpen('lcBack')) return $id('lcBack');
    if (isOpen('gpOv', 'show')) return $id('gpOv');
    if (isOpen('notifPanel')) return $id('notifPanel');
    return document.body;
  }
  const labelOf = el => clean([el.getAttribute('aria-label'), el.title, el.textContent].filter(Boolean).join(' '));
  // browser share / WhatsApp sirf ungli ke tap se kholta hai, isliye button chamka do
  function point(el) {
    el.scrollIntoView({ block: 'center' });
    el.style.outline = '4px solid #f59e0b';
    setTimeout(() => { el.style.outline = ''; }, 6000);
    voice('Is button ko tap karo');
  }
  function tapByName(name) {
    const want = clean(name).split(' ').filter(Boolean);
    if (!want.length) return false;
    const all = [...topLayer().querySelectorAll('button,[role="button"],[role="switch"],a[href]')].filter(el => seen(el) && !el.disabled && !/logout|micBtn/i.test(el.id));
    const scored = all.map(el => ({ el, words: labelOf(el).split(' ') }))
      .filter(x => want.every(w => x.words.some(y => y === w || (w.length > 3 && (y.startsWith(w) || near(w, y))))));
    if (!scored.length) return false;
    scored.sort((a, b) => a.words.length - b.words.length);
    if (scored[1] && scored[1].words.length === scored[0].words.length) { say('"' + name + '" naam ke kai button hain, poora naam bolo'); return true; }
    const el = scored[0].el, label = labelOf(el);
    if (/whatsapp|share/.test(label) || el.classList.contains('wa')) { point(el); return true; }
    // location / physical save: bina poochhe (undo milta hai)
    if (RISKY.test(label) && !el.matches('#updateBtn,#phSv,.notif-save-btn,.gp-d,.gp-go')) return ask(name, () => el.click());
    el.click();
    return true;
  }

  const numWords = { ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, four: 4, paanch: 5, panch: 5, five: 5, das: 10, ten: 10 };
  const toNums = t => t.replace(/\b(ek|one|do|two|teen|three|char|four|paanch|panch|five|das|ten)\b(?=\s*(?:kam|jodo|add|minus|ghatao|badhao))/g, w => numWords[w])
    .replace(/\b(minus|plus)\s+(ek|one|do|two|teen|three|char|four|paanch|panch|five|das|ten)\b/g, (m, a, w) => a + ' ' + numWords[w]);

  /* ══ form mode: stock form khula ho to sirf form ke command ══ */
  const PH_HI = { 'सेव':'save', 'बंद':'band', 'करो':'karo', 'कर':'kar', 'दो':'do', 'जोड़ो':'jodo', 'जोड़ो':'jodo', 'कम':'kam', 'जीरो':'zero', 'ज़ीरो':'zero', 'मैच':'match',
    'हां':'haan', 'हाँ':'haan', 'नहीं':'nahi', 'एक':'ek', 'तीन':'teen', 'चार':'char', 'पांच':'paanch', 'पाँच':'paanch', 'दस':'das', 'बीस':'bees', 'पचास':'pachas', 'सौ':'sau' };
  // mic jo galat sunta hai (sirf form ke andar lagu)
  const PH_FIX = { sev:'save', seve:'save', saif:'save', safe:'save', shave:'save', klose:'close', cloj:'close', clos:'close', clothes:'close',
    jod:'jodo', joddo:'jodo', jodho:'jodo', judo:'jodo', zodo:'jodo', cum:'kam', come:'kam', calm:'kam', kum:'kam', jero:'zero', giro:'zero', hero:'zero',
    mach:'match', mech:'match', rimark:'remark', han:'haan', nahin:'nahi' };
  const PH_NUM = { ek:1, one:1, do:2, two:2, teen:3, three:3, char:4, chaar:4, four:4, paanch:5, panch:5, five:5, che:6, chhe:6, six:6, saat:7, seven:7,
    aath:8, eight:8, nau:9, nine:9, das:10, dus:10, ten:10, bees:20, twenty:20, pachas:50, fifty:50, sau:100, hundred:100 };
  const PH_HELP = 'Stock form khula hai. Number, jodo, kam, zero, match, remark, save ya close bolo';

  function phText(a) {
    let t = String(a).toLowerCase().replace(/[.?!,।]+(?=\s|$)/g, ' ').replace(/[०-९]/g, d => '०१२३४५६७८९'.indexOf(d));
    t = t.split(/\s+/).filter(Boolean).map(w => PH_HI[w] || PH_FIX[w] || w).join(' ');
    if (/^(?:remark|note) /.test(t)) return t;
    t = t.replace(/^(?:(?:bhai|please|plz|zara|ab|accha) )+/, '').replace(/ (?:please|plz|na)$/, '');
    t = t.replace(/ (?:kar do|kar de|kardo|karo|kijiye)$/, '') || t;
    t = t.split(' ').map((w, i, all) => PH_NUM[w] !== undefined ? PH_NUM[w] : w).join(' ');
    return t.replace(/^(jodo|add|plus|kam|minus|ghatao) (\d+(?:\.\d+)?)$/, (m, op, n) => n + (/jodo|add|plus/.test(op) ? ' jodo' : ' kam'));
  }

  // true = baat yahin khatam, item search tak nahi jayegi
  function formMode(alts) {
    if (!isOpen('phSheet') || $id('micHelp') || (!taught && cFind(alts))) return false;
    const list = alts.slice(0, 5).map(phText);
    if (/^(?:mic band|mic off|stop|bas)$/.test(list[0])) return false;
    if (pending) {
      const p = pending;
      pending = null;
      if (Date.now() < p.till) {
        if (/^(?:haan|ha|yes|confirm|ok)(?: save)?$/.test(list[0])) { p.fn(); return true; }
        if (list.some(t => /^(?:nahi|no|cancel|mat|rehne 2)$/.test(t))) { say('Theek hai, nahi kiya'); return true; }
      }
    }
    if (issueTo(alts)) return true;
    for (const t of list) {
      if (/^(?:save|save form|form save)$/.test(t)) return stockForm('save');
      if (/^(?:close|band|cancel|form band|band form|form close|close form)$/.test(t)) return stockForm('close');
      if (stockForm(t)) return true;
    }
    say(PH_HELP);
    return true;
  }

  // khula stock (physical) form
  function stockForm(t) {
    let m = t.match(/^(?:remark|note)\s+(?:me\s+)?(?:likho\s+|likh do\s+)?(.+)$/);
    if (m) { $id('phRem').value = m[1]; say('Remark: ' + m[1]); return true; }
    if (/^(?:save|save karo|save kar do|save kardo)$/.test(t)) { savePhys(); return true; }
    if (/^(?:band karo|close|cancel|band kar do)$/.test(t)) { window.voBall('#phSheet .ph-x', () => closePhys()); return true; }
    if (/^(?:zero|zero karo)$/.test(t)) { phSet(0); return true; }
    if (/^(?:match|match karo|system jitna)$/.test(t)) { phSet(PH.sys); return true; }
    const u = toNums(t).replace(/\bminus\s*/g, '-').replace(/\bplus\s*/g, '+')
      .replace(/(\d+(?:\.\d+)?)\s*(?:kam|ghatao|nikalo)\b(?:\s*(?:karo|kar do))?/g, '-$1')
      .replace(/(\d+(?:\.\d+)?)\s*(?:jodo|add|badhao|zyada)\b(?:\s*(?:karo|kar do))?/g, '+$1');
    const rest = u.replace(/[+-]\s*\d+(?:\.\d+)?|\b(?:aur|and|phir|then|karo|kar do)\b|,/g, '').trim();
    if (!rest && /\d/.test(u)) {
      const d = u.match(/[+-]\s*\d+(?:\.\d+)?/g).reduce((a, x) => a + Number(x.replace(/\s/g, '')), 0);
      phSet(Math.max(0, PH.val + d));
      say('Quantity ' + PH.val);
      return true;
    }
    m = t.match(/^(?:(?:quantity|qty|physical|stock)\s+)?(\d+(?:\.\d+)?)(?:\s+(?:karo|kar do|kardo|hai|rakho))?$/);
    if (m) { phSet(Number(m[1])); say('Quantity ' + PH.val); return true; }
    return false;
  }

  // notification list me tick
  function tickRows(t) {
    const tabNow = typeof activeNotifTab !== 'undefined' ? activeNotifTab : '';
    const sel = { alert: '.notif-row[data-sk]', mov: '.notif-row[data-sk]', phys: '.notif-row.ph-row' }[tabNow];
    if (!sel) return false;
    const rows = [...$id('notifPanel').querySelectorAll(sel)].filter(seen);
    const on = r => r.classList.contains(tabNow === 'phys' ? 'sel' : 'mv-sel');
    const tog = r => tabNow === 'alert' ? alTog(r.dataset.sk, r) : tabNow === 'mov' ? movTog(r.dataset.sk, r) : physToggle(r.dataset.sn);
    const m = t.match(/^(.*?)\s*\b(untick|un tick|tick|select|chuno)\b\s*(.*)$/);
    if (!m) return false;
    const off = /un/.test(m[2]) || /\b(?:hatao|nikalo|remove)\b/.test(t);
    const what = (m[1] + ' ' + m[3]).replace(/\b(?:karo|kar|do|kardo|ko|item|items|number|wala|wali|hatao|nikalo|remove|and|aur|this|is|es|iss|ye|yeh|isko|iska|ise|sap|code|name|naam|nam|material|vala|vali|wale|ka|ke|ki|scroll|chalte|karte|hue|huye)\b/g, ' ').replace(/\s+/g, ' ').trim();
    const nth = { pehla: 1, pahla: 1, first: 1, dusra: 2, second: 2, teesra: 3, third: 3, chautha: 4, paanchva: 5 };
    const words = what.split(' ').filter(Boolean);
    let pickRows;
    if (/^(?:sab|sabhi|all|saare)(?: ko)?$/.test(what)) pickRows = rows;
    else if (words.length && words.every(w => nth[w] || /^\d{1,2}$/.test(w))) pickRows = words.map(w => rows[(nth[w] || +w) - 1]).filter(Boolean);
    else {
      pickRows = words.length ? rows.filter(r => words.every(w => r.textContent.toLowerCase().includes(w))) : [];
      if (!pickRows.length && words.length) {   // mic ne spelling galat likhi ho to
        const d = data(), sahi = words.map(w => fix(w, d));
        pickRows = rows.filter(r => sahi.every(w => r.textContent.toLowerCase().includes(w)));
      }
      if (pickRows.length > 1) { say(pickRows.length + ' item mile, number bolo ya "sab tick"'); return true; }
    }
    if (!pickRows.length) { say('Wo item list me nahi mila'); return true; }
    pickRows.filter(r => on(r) === off).forEach(tog);
    say(pickRows.length + (off ? ' untick' : ' tick'));
    return true;
  }

  /* ══ forms aur baaki screen: alert, naya item, received list, count, sticker, map, scanner ══ */
  const put = (el, v) => ['input', 'change'].forEach((n, i) => { if (!i) el.value = v; el.dispatchEvent(new Event(n, { bubbles: true })); });
  const code = v => v.toUpperCase().replace(/\s+/g, '');
  // [bolne wale naam, input id, value kaise likhein]
  const FIELDS = [
    ['min|minimum', 'alMin', 'num'], ['reorder|re order', 'alRe', 'num'], ['max|maximum', 'alMax', 'num'],
    ['mobile|phone|number mobile', 'alMob', 'phone'], ['email|mail id', 'alEml', 'mail'],
    ['sap|sap code', 'newSap', 'num'], ['description|naam|name', 'newName', 'text'], ['location', 'newLoc', 'code'], ['location', 'ccLocInp', 'code']
  ];
  function fillFields(t) {
    const open = FIELDS.filter(f => seen($id(f[1])));
    if (!open.length) return false;
    const names = open.map(f => f[0]).join('|');
    // "min 2 max 10" ek saath bhi
    const parts = t.split(new RegExp('\\b(?=(?:' + names + ')\\b)')).map(x => x.replace(/\b(?:aur|and)\s*$/, '').trim()).filter(Boolean);
    const found = [];
    for (const p of parts) {
      let hit = null;
      for (const [say_, id, type] of open) {
        const m = p.match(new RegExp('^(?:' + say_ + ')\\s+(?:me\\s+|is\\s+)?(.+?)(?:\\s+(?:karo|kar do|likho|rakho|dalo|daalo))?$'));
        if (!m) continue;
        let v = m[1];
        if (type === 'num' || type === 'phone') { v = v.replace(type === 'phone' ? /[^\d+]/g : /\s+/g, ''); if (!/^\+?\d+(?:\.\d+)?$/.test(v)) continue; }
        if (type === 'mail') v = v.replace(/\s+at\s+/g, '@').replace(/\s+dot\s+/g, '.').replace(/\s+/g, '');
        if (type === 'code') v = code(v);
        if (type === 'text') v = v.toUpperCase();
        hit = [id, v];
        break;
      }
      if (!hit) return false;
      found.push(hit);
    }
    found.forEach(([id, v]) => put($id(id), v));
    say('Bhar diya: ' + found.map(x => x[1]).join(', '));
    return true;
  }

  // "3 ki quantity 10", "2 match", "4 zero" jaisi row wali baat
  const rowNo = t => t.match(/^(?:number\s+|item\s+)?(\d{1,3})\s+(?:(?:ki|ka|me|number|ko)\s+)?(.+?)(?:\s+(?:karo|kar do|kardo))?$/);
  const openId = id => isOpen(id);

  function forms(t) {
    if (fillFields(t)) return true;
    const item_ = typeof currentItem !== 'undefined' && currentItem;
    const need = () => { say('Pehle item select karo'); return true; };
    const done = /(?:\s+(?:karo|kar do|kardo))?$/.source;

    // alert levels
    if (new RegExp('^alert (?:form|level|levels|set)(?: kholo| open| lagao| edit)?' + done).test(t)) { if (!item_) return need(); openAlertForm(); return true; }
    if (new RegExp('^alert (on|off|chalu|band)' + done).test(t)) {
      if (!item_) return need();
      return ask('Is item ka alert ' + (/off|band/.test(t) ? 'band' : 'chalu') + ' karun', () => {
        const sw = document.querySelector('#stockAlertBox .sa-sw');
        if (!sw) return say('Pehle alert level set karo');
        if (sw.classList.contains('on') === /off|band/.test(t)) toggleAlertOff();
      });
    }
    if (seen($id('alMin')) && /^(?:alert )?save(?: karo| kar do)?$/.test(t)) return ask('Alert save karun', () => saveAlertLevels());

    // naya item
    if (/^(?:naya|new) item (?:add|jodo|banao|form)(?: karo| kholo)?$|^add (?:a )?new item$/.test(t)) {
      if (typeof showAddItemForm === 'function') showAddItemForm($id('searchBox').value); else say('Pehle item search karo, na mile to Add button dabao');
      return true;
    }
    if (seen($id('newSap')) && /^(?:item )?save(?: karo| kar do)?$/.test(t)) return ask('Naya item ' + $id('newName').value + ' save karun', () => submitNewItem());

    // received list
    if (/^(?:received|recieved|import) list(?: kholo| open| dikhao)?$/.test(t)) { imOpen(); return true; }
    if (openId('imBack')) {
      const box = $id('imBack'), q = x => box.querySelector(x), rows = [...box.querySelectorAll('.im-it')].filter(seen);
      let m = t.match(/^search\s+(.+)$/);
      if (m && q('#imQ')) { put(q('#imQ'), m[1]); return true; }
      if (/^(?:band karo|close|band kar do)$/.test(t)) { imClose(); return true; }
      if (/^(?:sab|all)(?: ko)?\s+(?:select|tick|untick)(?: karo)?$|^select all$/.test(t)) {
        const a = q('#imAll'); if (a && a.checked === /untick/.test(t)) a.click(); return true;
      }
      m = t.match(/^(sticker aur shift|sticker|shift)(?:\s+(?:karo|kar do|banao|mark karo))?$/);
      if (m) {
        const b = q('[data-a="' + (/aur/.test(m[1]) ? 'bo' : m[1] === 'sticker' ? 'st' : 'sh') + '"]');
        if (!b || b.disabled) { say('Pehle item select karo'); return true; }
        return ask('Selected item ka ' + m[1] + ' karun', () => b.click());
      }
      m = rowNo(t);
      const row = m && rows[m[1] - 1];
      if (row) {
        const w = m[2];
        let v;
        if (/^(?:select|tick|untick|chuno)$/.test(w)) { const c = row.querySelector('input[data-c]'); if (c && !c.disabled && c.checked === (w === 'untick')) c.click(); return true; }
        if ((v = w.match(/^(sticker |shift )?(?:quantity|qty)\s+(\d+(?:\.\d+)?)$/))) {
          const i = row.querySelector('input[data-k="' + (v[1] === 'sticker ' ? 's' : 'q') + '"]');
          if (i) { put(i, v[2]); say(m[1] + ' me quantity ' + v[2]); return true; }
        }
        if ((v = w.match(/^location\s+(.+)$/))) { const i = row.querySelector('input[data-l]'); if (i) { put(i, code(v[1])); say('Location ' + code(v[1]) + ', ab "' + m[1] + ' save" bolo'); return true; } }
        if (w === 'save') { const b = row.querySelector('[data-a="loc"]'); if (b) { b.click(); return true; } }
      }
    }

    // cycle count aur sticker list ki rows
    const cc = [...document.querySelectorAll('.cc-row')].filter(seen);
    const tabNow = typeof activeNotifTab !== 'undefined' && isOpen('notifPanel') ? activeNotifTab : '';
    const m = rowNo(t);
    if (m && cc.length && cc[m[1] - 1]) {
      const row = cc[m[1] - 1], v = m[2].match(/^(?:(?:quantity|qty)\s+)?(\d+(?:\.\d+)?)$/);
      if (v) { put(row.querySelector('input'), v[1]); say(m[1] + ' me ' + v[1]); return true; }
      const b = /^match(?:ed)?$/.test(m[2]) ? row.querySelector('[data-m]') : /^zero$/.test(m[2]) ? row.querySelector('[data-z]') : null;
      if (b) { b.click(); return true; }
    }
    if (seen($id('ccSend')) && /^(?:count )?(?:send|bhejo|bhej do|submit)(?: karo)?$/.test(t)) return ask('Count bhej dun', () => $id('ccSend').click());
    if (m && tabNow === 'sticker') {
      const row = [...$id('notifPanel').querySelectorAll('.notif-row[data-sap]')].filter(seen)[m[1] - 1], v = m[2].match(/^(?:quantity|qty)\s+(\d{1,3})$/);
      if (row && v) { stkQty(row.dataset.sap, +v[1]); say(m[1] + ' me quantity ' + v[1]); return true; }
    }

    // map
    if (isOpen('mpBack')) {
      const id = /^(?:poora |pura )?(?:route|rasta)(?: dikhao)?$/.test(t) ? 'mpRt' : /^focus(?: item| karo)?$/.test(t) ? 'mpFoc' : /^reset(?: karo)?$/.test(t) ? 'mpRst' : '';
      if (id && $id(id)) { $id(id).click(); return true; }
    }

    // scanner settings
    let k = t.match(/^(?:scanner|scan) (?:mode )?(auto|qr|ocr)(?: only| mode)?(?: karo)?$/);
    if (k) { setScanSetting('mode', k[1]); say('Scanner ' + k[1]); return true; }
    k = t.match(/^(?:scanner|scan) (?:speed )?(fast|normal|saver)(?: karo)?$/);
    if (k) { setScanSetting('ocrMs', { fast: 400, normal: 800, saver: 1500 }[k[1]]); say('Scanner ' + k[1]); return true; }

    // location cleanup
    if (/^location (?:clean ?up|saaf|list)(?: kholo| open| karo)?$/.test(t)) { openLocClean(); return true; }
    if (openId('lcBack')) {
      const tab = /duplicate/.test(t) ? 'merge' : /^move(?: tab| kholo)?$/.test(t) ? 'move' : /^(?:all|sab)(?: tab| location)?(?: dikhao)?$/.test(t) ? 'all' : '';
      if (tab) { lcSetTab(tab); return true; }
      if (/^(?:band karo|close|band kar do)$/.test(t)) { closeLocClean(); return true; }
    }
    return false;
  }

  function bareek(alts) {
    if ($id('micHelp') || (!taught && cFind(alts))) return false;
    const t = String(alts[0]).toLowerCase().replace(/[.?!,]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
    if (pending) {
      const p = pending;
      pending = null;
      if (Date.now() < p.till) {
        if (/^(?:haan|han|ha|yes|confirm|haan karo|yes karo|kar do|ok)$/.test(t)) { p.fn(); return true; }
        if (/^(?:nahi|nahin|no|cancel|mat karo|rehne do)$/.test(t)) { say('Theek hai, nahi kiya'); return true; }
      }
    }
    const lm = t.match(/^(?:(?:isko|iski|ise|is item ki|item ki) )?location (.+?) (?:save|update|set)(?: (?:karo|kar do|kardo|karna hai))?$/);
    if (lm && !isOpen('notifPanel') && !isOpen('phSheet') && !isOpen('gpOv', 'show')) {
      if (typeof currentItem === 'undefined' || !currentItem) { say('Pehle item select karo'); return true; }
      if (!$id('updateLocation')) showUpdateForm();
      const box = $id('updateLocation');
      if (box) { box.value = lm[1].toUpperCase().replace(/\s+/g, ''); updateLocation(); }
      return true;
    }
    if (isOpen('phSheet')) { if (stockForm(t)) return true; }
    else if (/^(?:open\s+)?(?:stock|physical|ginti)\s*(?:form|from|adjust|adjustment|sheet)(?:\s+(?:kholo|khol|khol do|khol de|open|karo))?$/.test(t)
      || (!isOpen('notifPanel') && /^stock\s+(?:kholo|khol|khol do|khol de)$/.test(t))) {
      if (typeof currentItem !== 'undefined' && currentItem) openPhys(currentItem.sn); else say('Pehle item select karo');
      return true;
    }
    if (isOpen('notifPanel') && !isOpen('gpOv', 'show')) {
      if (tickRows(t)) return true;
      const tabNow = typeof activeNotifTab !== 'undefined' ? activeNotifTab : '';
      if (/^(?:(?:isko|inko|iska|inka|ab) )?(?:(?:pr|p r|pi aar) (?:bana|banao|banaa|banado|banade|banana|make)(?: (?:do|de|hai))?|make (?:a )?pr)$/.test(t) && (tabNow === 'alert' || tabNow === 'mov')) { tabNow === 'alert' ? alMakePR() : movMakePR(); return true; }
      if (/^(?:(?:isko|inko|iska|inka|ab) )?(?:(?:transfer|transfar|tranfer)(?: (?:karo|kar|kardo|karde|karna|hai|bana|banao|banado|banade|do|de|me|dalo|daalo))*|gate pass me (?:dalo|daalo|daal do|add karo))$/.test(t) && (tabNow === 'alert' || tabNow === 'mov')) { tabNow === 'alert' ? alTransfer() : movTransfer(); return true; }
    }
    if (seen($id('prmList'))) {
      const m = t.match(/^(?:number\s+)?(\d{1,2})\s+(?:me|ki|ka|number)\s+(?:quantity\s+|qty\s+)?(\d+(?:\.\d+)?)(?:\s+(?:karo|kar do))?$/);
      const box = m && $id('prmList').querySelectorAll('input')[m[1] - 1];
      if (box) { box.value = m[2]; box.dispatchEvent(new Event('input', { bubbles: true })); say(m[1] + ' me quantity ' + m[2]); return true; }
      if (/^(?:pr )?download(?: karo| kar do)?$/.test(t)) return tapByName('download pr excel');
    }
    if (/^(?:whatsapp|whats app)(?:\s+(?:bhejo|bhej do|karo|send|share))*$|^send (?:to )?whats ?app$/.test(t)) {
      const el = [...topLayer().querySelectorAll('button.wa,#mpWa')].find(seen);
      if (el) point(el); else say('Yahan WhatsApp button nahi hai, pehle item tick karo');
      return true;
    }
    try { if (forms(t)) return true; } catch (e) { say('Ye kaam yahan nahi chala'); return true; }
    const m = t.match(/^(?:click|press|tap)\s+(?:on\s+)?(.+)$/) || t.match(/^(.+?)\s+(?:dabao|daba do|dabado|button dabao|par click karo|pe click karo|click karo)$/);
    if (m) { if (!tapByName(m[1].replace(/\s+(?:button|ko|wala)$/, ''))) say('"' + m[1] + '" button nahi mila'); return true; }
    return false;
  }

  /* ══ STORE BRAIN: kholna, band karna (din me apne aap aane wala bhi) ══ */
  const SBW = '(?:(?:store|stor|stoor|stores|story|star|istore|istor|estore)\\s*(?:brain|bren|brein|brayn|brand|bran|brian|bryan|brayan|brine|drain|train)|स्टोर\\s*ब्रेन|brains?|brane|bren|brenn|brein|breen|brayn|braen|bran|brian|bryan|barain|birain|vrain|prain|ब्रेन)';
  const SB_OPEN = '(?:open|opan|opun|oppen|opn|opon|oepn|oben|oppan|upen|upan|oven|ओपन|खोलो|दिखाओ|show|view|kholo|khol|khol do|khol de|dikhao|dikha|chalu|chalao|start|par chalo|pe chalo|me jao|karo|kar do|do|wala|page|screen|app)';
  const SB_SHUT = '(?:close|klose|cloj|clos|klos|band|bandh|bund|exit|back|bahar|hatao|hata do|cancel)';
  const SB_TAIL = '(?:\\s+(?:karo|kar|kardo|karde|kar do|do|de|jao|ho|page|screen|popup|wala|ko))*';
  const SB_O = new RegExp('^(?:' + SB_OPEN + '\\s+)*' + SBW + '(?:\\s+' + SB_OPEN + ')*$');
  const SB_C = new RegExp('^(?:' + SB_SHUT + SB_TAIL + '\\s+' + SBW + SB_TAIL + '|' + SBW + SB_TAIL + '\\s+' + SB_SHUT + SB_TAIL + ')$');
  const SB_ANYC = new RegExp('^(?:(?:isko|ise|ye|yeh|this|popup|screen|page) )?' + SB_SHUT + '(?:\\s+(?:karo|kar|kardo|do|de|it|this|popup|screen|page|jao))*$');
  const SB_NAME = /store[\s_-]*brain|स्टोर\s*ब्रेन/i;
  const sbTag = e => [e.id, e.getAttribute('class'), e.title, e.getAttribute('aria-label')].join(' ');
  // khula hua STORE BRAIN popup / page
  function brainBox() {
    const big = Array.from(document.body.querySelectorAll('*')).filter(e => {
      if (/^mic/.test(e.id) || !SB_NAME.test(sbTag(e) + ' ' + e.textContent)) return false;
      const c = getComputedStyle(e);
      if (c.position !== 'fixed' || c.display === 'none' || c.visibility === 'hidden' || c.opacity === '0') return false;
      const r = e.getBoundingClientRect();
      return r.width >= innerWidth * 0.5 && r.height >= innerHeight * 0.25 && r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0;
    });
    return big[big.length - 1] || null;
  }
  const brainOnTop = b => {
    const e = document.elementFromPoint && document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    return !e || b.contains(e);
  };
  function brainClose(b, name = 'Store Brain') {
    const list = Array.from(b.querySelectorAll('button,a,[onclick],[role=button],input[type=button],[class*=close]')).filter(shown);
    const text = e => String(e.textContent || e.value || '').trim();
    const el = list.find(e => /^[✕✖✗❌×xX]$/.test(text(e))) ||
      list.find(e => /close|dismiss|(?:^|[\s_-])(?:cls|x)(?:$|[\s_-])/i.test(sbTag(e) + ' ' + (e.getAttribute('onclick') || ''))) ||
      list.find(e => /^(?:[✕✖×]\s*)?(?:close|band karo|band|back|‹ ?back|← ?back|wapas|ok|okay|got it|theek hai|thik hai|skip|later|baad me|dismiss)$/i.test(text(e)));
    if (!el) return say(name + ' ka close button nahi mila');
    el.click();
    say(name + ' band');
  }
  function brainOpen() {
    const all = Array.from(document.querySelectorAll('button,a,[onclick],[role=button]'))
      .filter(e => !e.closest('#micHelp,#micRec') && SB_NAME.test(sbTag(e) + ' ' + e.textContent + ' ' + (e.getAttribute('onclick') || '')));
    const el = all.find(shown) || all[0];
    if (!el) return say('Store Brain ka button nahi mila');
    el.click();
    say('Store Brain');
  }
  // true = Store Brain wala bol tha (ya popup band kiya)
  function brainCmd(alts) {
    const list = alts.slice(0, 3).map(clean);
    const box = brainBox();
    if (list.some(t => SB_C.test(t))) { if (box) brainClose(box); else say('Store Brain khula nahi hai'); return true; }
    if (box && brainOnTop(box) && list.some(t => SB_ANYC.test(t))) { brainClose(box); return true; }
    if (list.some(t => SB_O.test(t))) { if (box) say('Store Brain khula hai'); else brainOpen(); return true; }
    return false;
  }

  /* ══ Admin page: kholna aur band karna ══ */
  const ADW = '(?:(?:admin|admins|admine|addmin|aadmin|edmin|admn|atmin|admen|ad min|add min|ad men|edman|एडमिन|ऐडमिन)(?:\\s+(?:page|pej|peg|pez|panel|pannel|penal|पेज|पैनल))?)';
  const AD_O = new RegExp('^(?:' + SB_OPEN + '\\s+)*' + ADW + '(?:\\s+' + SB_OPEN + ')*$');
  const AD_C = new RegExp('^(?:' + SB_SHUT + SB_TAIL + '\\s+' + ADW + SB_TAIL + '|' + ADW + SB_TAIL + '\\s+' + SB_SHUT + SB_TAIL + ')$');
  const onAdminUrl = () => /admin/i.test(location.pathname + location.hash);
  function adminBox() {
    const big = Array.from(document.body.querySelectorAll('*')).filter(e => {
      if (/^mic/.test(e.id)) return false;
      const c = getComputedStyle(e);
      if (c.position !== 'fixed' || c.display === 'none' || c.visibility === 'hidden' || c.opacity === '0') return false;
      // naam id / class me ho ya heading me
      const head = e.querySelector('h1,h2,h3,h4,[class*=title],[class*=head]');
      if (!/admin/i.test(sbTag(e) + ' ' + (head ? head.textContent : ''))) return false;
      const r = e.getBoundingClientRect();
      return r.width >= innerWidth * 0.5 && r.height >= innerHeight * 0.25 && r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0;
    });
    return big[big.length - 1] || null;
  }
  function adminOpen() {
    const all = Array.from(document.querySelectorAll('button,a,[onclick],[role=button]'))
      .filter(e => !e.closest('#micHelp,#micRec') && /admin/i.test(sbTag(e) + ' ' + e.textContent + ' ' + (e.getAttribute('onclick') || '') + ' ' + (e.getAttribute('href') || '')) &&
        !/logout|log out|close|delete|remove|save/i.test(sbTag(e) + ' ' + e.textContent));
    const el = all.find(shown) || all[0];
    if (!el) return say('Admin page ka button nahi mila');
    el.click();
    say('Admin page');
  }
  // true = admin wala bol tha
  function adminCmd(alts) {
    const list = alts.slice(0, 3).map(clean);
    const box = adminBox();
    const named = list.some(t => AD_C.test(t));
    if (named || ((box ? brainOnTop(box) : onAdminUrl()) && list.some(t => SB_ANYC.test(t)))) {
      if (box) brainClose(box, 'Admin page');
      else if (onAdminUrl()) history.back();
      else say('Admin page khula nahi hai');
      return true;
    }
    if (list.some(t => AD_O.test(t))) { if (box || onAdminUrl()) say('Admin page khula hai'); else adminOpen(); return true; }
    return false;
  }

  function uiCommand(alts) {
    try {
      const mine = !taught && !gpShown() && !$id('micHelp') && (cFind(alts) || famFind(alts));
      if (mine) { cRun(mine); return true; }
      if (!$id('micHelp') && window.voMove && window.voMove(alts)) return true;
      if (!$id('micHelp') && (brainCmd(alts) || adminCmd(alts))) return true;
      if (downloadCmd(alts)) return true;
      alts = alts.map(a => a.replace(DLRE, 'download'));   // "open dowlod" bhi chale
      if (newCommand(alts)) return true;
      if (extra(alts)) return true;
      if (alts.slice(0, 3).some(smart)) return true;
    } catch (e) { say('Ye command yahan nahi chala'); return true; }
    const c = match(UI, alts) || loose(UI, alts);
    if (!c) return panelFallback(alts);
    const done = c[2]();
    return c[0] !== 'Screen band' || done;   // band karne ko kuch na ho to mic band wala chale
  }
  /* ══ bina API ke "matlab" samajhna: shabdon ke group se irada pakdo ══
     suraksha: vaakya me ek bhi anjaan shabd (item ka naam) ho to command nahi, search hi hoga */
  const W = x => new Set(x.split(' '));
  const ANY = W('ye yeh wo woh is us iska iski iske isko uska uski uske wala wali wale ka ki ke ko me mein par pe se hai hain tha thi ho hoga karo kar do de dena dedo zara bhai yaar na to ab abhi mujhe hume mera meri saman samaan item cheez chij maal material batao bata bolo dikhao dekhna dekho chahiye sakta sakte kya');
  const BOL_INTENTS = [   // [naam, har group se kam se kam ek shabd, baaki allowed shabd]
    ['Gate Pass', ['gate getpass gatepass parchi parchee bahar', 'pass paas parchi parchee kaat kato banao bhejna bhejo bhej nikalna getpass gatepass'], 'nag nug pcs piece qty form slip jana jaana gate pass'],
    ['Stock sunna', ['kitna kitne kitni', 'stock maal nag piece pcs bacha bache bachi pada pade quantity qty'], 'total abhi balance store godown'],
    ['Location sunna', ['kahan kaha kidhar kis konsi kaunsi', 'rakha rakhi rakhe pada padi pade milega milegi jagah location rack'], 'rakhna'],
    ['Naam sunna', ['naam nam', 'kya batao bata bolo'], ''],
    ['Photo', ['photo foto fotu tasveer tasvir', 'dikhao dekhna dekho chahiye kaisi kaisa'], 'kaisa kaisi dikhta lagta'],
    ['Torch on', ['torch light batti andhera', 'jalao jala chalu on andhera'], 'bahut'],
    ['Torch off', ['torch light batti', 'bujhao bujha band off'], ''],
    ['Scanner', ['scan scanner camera barcode', 'chalu kholo karna karo chalao'], 'code qr'],
    ['Refresh', ['data list page', 'refresh reload taaza taja'], 'naya dobara phir se'],
    ['Undo', ['galti galat galati', 'ho gayi gaya hatao wapas'], 'wapas lo']
  ];
  function intent(alts) {
    for (const a of alts.slice(0, 3)) {
      const words = clean(a).split(' ').map(w => FIX[w] || w);
      if (words.some(w => w === 'mat' || w === 'nahi')) continue;   // "mat banao" par kuch nahi
      for (const [name, need, extra] of BOL_INTENTS) {
        const groups = need.map(W), more = W(extra);
        if (!groups.every(g => words.some(w => g.has(w)))) continue;
        const rest = words.filter(w => !ANY.has(w) && !more.has(w) && !groups.some(g => g.has(w)));
        if (name === 'Gate Pass') {
          const qty = rest.length ? gpQty(rest.join(' ')) : 0;
          if (rest.length && !qty) continue;
          if (qty) return { type: 'gpqty', qty };
          return { type: itemSelected() ? 'gpqty' : 'gatepass' };
        }
        if (rest.length) continue;
        const c = MAIN.find(m => m[0] === name);
        if (c) return { type: 'run', name, fn: () => c[2]() };
      }
    }
    return null;
  }

  /* ══ bol-chaal samajhna (phone ke andar hi, bina API) ══
     suraksha: ek bhi anjaan shabd ho to andaaza nahi lagata; save / delete kabhi nahi karta */
  let noAI = false, busy = false;
  // Devanagari me suna to roman me badlo
  const HI = { 'खोलो': 'kholo', 'खोल': 'kholo', 'दिखाओ': 'dikhao', 'दिखा': 'dikhao', 'बताओ': 'batao', 'करो': 'karo', 'कर': 'karo', 'बंद': 'band',
    'नोटिफिकेशन': 'notification', 'डाउनलोड': 'download', 'अपलोड': 'upload', 'स्टॉक': 'stock', 'लोकेशन': 'location', 'कहां': 'kahan', 'कहाँ': 'kahan',
    'कितना': 'kitna', 'नाम': 'naam', 'फोटो': 'photo', 'मैप': 'map', 'नक्शा': 'map', 'स्कैन': 'scan', 'स्कैनर': 'scanner', 'टॉर्च': 'torch', 'लाइट': 'light',
    'जलाओ': 'jalao', 'बुझाओ': 'bujhao', 'नीचे': 'neeche', 'ऊपर': 'upar', 'अगला': 'agla', 'पिछला': 'pichla', 'टैब': 'tab', 'लिस्ट': 'list', 'गेट': 'gate',
    'पास': 'pass', 'और': 'aur', 'फिर': 'phir', 'में': 'me', 'का': 'ka', 'की': 'ki', 'के': 'ke', 'वाली': 'wali', 'वाला': 'wala', 'दो': 'do', 'मुझे': 'mujhe', 'है': 'hai' };
  const roman = t => /[\u0900-\u097F]/.test(t) ? t.split(/\s+/).map(w => HI[w] || w).join(' ') : t;

  const CONCEPT = {
    open: 'kholo khol open dikhao dikha show batao bata chalo jao dekhna dekho see view chalu on start jalao jala lagao',
    close: 'band close hatao bahar exit bujhao bujha off stop', down: 'neeche niche down', up: 'upar uper up', next: 'next agla agle', prev: 'previous pichla pichhla',
    scroll: 'scroll sarkao khisko', notif: 'notification notifications suchna', download: 'download downlod utaro nikalo', upload: 'upload daalo',
    stock: 'stock maal quantity qty balance', much: 'kitna kitne kitni much many bacha', where: 'kahan kaha kidhar where', location: 'location jagah rack',
    name: 'naam name', map: 'map naksha rasta', photo: 'photo foto tasveer picture image', scanner: 'scanner scan camera barcode', torch: 'torch light batti flashlight',
    refresh: 'refresh reload taaza', theme: 'theme', change: 'change badlo badal', similar: 'similar milta milte julta', zoom: 'zoom', big: 'bada in', small: 'chhota out',
    gate: 'gate getpass gatepass', moving: 'moving', alert: 'alert alerts kam low', bin: 'bin bins', physical: 'physical ginti', sticker: 'sticker stickers label', shift: 'shifted shift', nolocation: 'bina without'
  };
  const FIL = new Set(('ye yeh wo woh is us iska iski iske isko uska uski item wala wali wale ka ki ke ko me mein par pe se hai hain ho karo kar kardo do de dena dedo zara jara bhai yaar na to ab abhi ' +
    'mujhe hume mera meri saman samaan cheez material kya sakta sakte chahiye thoda aur list tab screen page pass paas please plz can you could will the a an this that it of me my i want need how hey hello ok okay ' +
    'tell accha achha suno jara zaroor jaldi ek baar wapas rakha rakhi pada padi padha hua karna karke section waqt').split(' '));
  const WHERE = {};
  Object.keys(CONCEPT).forEach(k => CONCEPT[k].split(' ').forEach(w => (WHERE[w] = k)));
  const conceptOf = w => WHERE[w] || (FIL.has(w) ? '' : WHERE[Object.keys(WHERE).find(x => near(x, w))]);

  const TABCMD = { moving: 'moving list', alert: 'stock alert', bin: 'bin list', physical: 'physical list', sticker: 'sticker list', shift: 'shifted list' };
  // ek tukde ka matlab → app ke command; [] = samajh nahi aaya
  function meaning(part, inNotif) {
    const words = clean(part.replace(/\b(?:don't|dont|mat)\b/gi, ' nahimat ')).split(' ').map(w => FIX[w] || w);
    if (words.includes('nahimat')) return [];
    const c = new Set();
    for (const w of words) {
      const k = conceptOf(w);
      if (k) c.add(k); else if (k === undefined && !FIL.has(w)) return [];
    }
    const h = k => c.has(k);
    const tabName = Object.keys(TABCMD).find(h) || (h('stock') && (h('nolocation') || (inNotif && !h('much'))) ? 'stockTab' : '');
    if (h('scroll') || ((h('down') || h('up')) && !h('notif'))) return [h('up') ? 'scroll upar' : 'scroll neeche'];
    if (h('gate')) return [h('close') ? 'close gate pass' : 'open gate pass'];
    if (h('torch')) return [h('close') ? 'torch off' : 'torch on'];
    if (h('zoom')) return [h('small') ? 'zoom out' : 'zoom in'];
    if (h('close')) return ['band karo'];
    const out = [];
    if (h('notif') && !inNotif) out.push('open notification');
    if (h('next') || h('prev')) return out.concat(h('next') ? 'next tab' : 'pichla tab');
    if (tabName) out.push(tabName === 'stockTab' ? 'stock list' : TABCMD[tabName]);
    if (h('download')) return out.concat(h('nolocation') ? 'no location download' : 'download');
    if (out.length) return out;
    if (h('notif')) return ['open notification'];
    if (h('upload')) return ['open upload'];
    if (h('scanner')) return ['scanner kholo'];
    if (h('similar')) return ['open similar'];
    if (h('theme')) return ['change theme'];
    if (h('refresh')) return ['refresh'];
    if (h('map')) return ['map'];
    if (h('photo')) return ['photo'];
    if (h('name')) out.push('naam batao');
    if (h('where') || h('location')) out.push('location batao');
    if (h('stock') || h('much')) out.push('stock batao');
    return out;
  }

  // true = samajh kar kaam kar diya; multi = sirf "ye karo aur wo karo" wale vaakya
  function samjho(alts, run, multi) {
    if (noAI || $id('micHelp')) return false;
    let inNotif = isOpen('notifPanel');
    for (const a of alts.slice(0, 3)) {
      const parts = clean(roman(a)).split(/\s+(?:aur phir|uske baad|and then|phir|fir|then|and|aur)\s+/).filter(Boolean);
      if (multi && parts.length < 2) continue;
      const steps = [];
      let ok = true;
      for (const p of parts) {
        const m = meaning(p, inNotif || steps.includes('open notification'));
        if (!m.length) { ok = false; break; }
        steps.push(...m);
      }
      if (!ok || !steps.length) continue;
      if (busy) return true;
      busy = true;
      steps.forEach((x, i) => setTimeout(() => {
        noAI = true;
        try { run([x]); } finally { noAI = false; if (i === steps.length - 1) busy = false; }
      }, i * 1000));
      return true;
    }
    return false;
  }

  function command(alts) {
    const run = c => c && { type: 'run', fn: () => { try { return c[2](); } catch (e) { say(c[0] + ' yahan nahi chala'); } } };
    return run(match(MAIN, alts)) || oldCommand(alts) || run(loose(MAIN, alts)) || intent(alts);
  }
  /* ══ poora vaakya samajhna: "6205 wali bearing kahan padi hai aur 5 sticker bana do" ══ */
  const Q_ = '(?:(\\d{1,3}|ek|do|teen|char|chaar|paanch|panch|che|chhe|saat|aath|nau|das|dus|one|two|three|four|five|six|seven|eight|nine|ten|twenty|fifty)\\s+)?';
  const INTENTS = [   // order: sticker pehle, taaki uski qty item ke naam me na jaye
    ['sticker', new RegExp('\\b' + Q_ + '(?:sticker|stikar|stiker|label|parchi)s?\\b(?:\\s+(?:banao|bana do|bana|lagao|laga do|chahiye|nikalo|nikal do|add))?', 'g')],
    ['location', /\b(?:location|kahan|kaha|kidhar|kis rack|konsi rack|kaun si rack|where)\b(?:\s+(?:padi|pada|pade|rakhi|rakha|rakhe))?/g],
    ['stock', /\b(?:stock|kitna maal|kitne piece|kitne pis|kitna bacha|kitne bache|quantity|how many|how much)\b(?:\s+(?:kitna|kitne|bacha|bache|padi|pada|pade))?/g],
    ['map', /\b(?:map|naksha|nakasha|rasta|raasta)\b/g],
    ['photo', /\b(?:photo|foto|fotu|tasveer|tasvir|picture|image)\b/g]
  ];
  const EXTRA = /\b(?:mujhe|zara|jara|bhai|please|plz|wala|wali|wale|ka|ki|ke|ko|me|mein|hai|hain|aur|or|and|bhi|uska|uski|uske|iska|iski|iske|isko|usko|ye|yeh|wo|woh|vo|the|of|is|batao|bata|dikhao|dikha|dikhana|do|de|dena|karo|kar|dhundo|dhoondo|search|find|khojo|item|material|dekhna|chahiye|to|phir|fir|bolo|kya)\b/g;

  function parseSentence(text) {
    let s = ' ' + clean(text).split(' ').map(w => FIX[w] || w).join(' ') + ' ';
    const want = {};
    INTENTS.forEach(([name, re]) => {
      s = s.replace(re, (m, q) => { want[name] = name === 'sticker' ? (q ? numOf(q) || 1 : 1) : true; return ' '; });
    });
    return { want, item: s.replace(EXTRA, ' ').replace(/\s+/g, ' ').trim() };
  }

  function doIntents(want) {
    const it = currentItem, out = [];
    if (want.location) out.push(it.location ? 'Location ' + it.location : 'Location nahi hai');
    if (want.stock) out.push('Stock ' + (it.curr_stock === undefined || it.curr_stock === '' ? 'pata nahi' : it.curr_stock));
    if (want.sticker) runCommand({ type: 'sticker', qty: want.sticker });
    if (out.length) speak(out.join(', '));
    if (want.map) openMap();
    else if (want.photo) photo();
  }

  let waitPick = 0;
  // true = vaakya sambhal liya
  function sentence(alts) {
    const { want, item: query } = parseSentence(alts[0]);
    const n = Object.keys(want).length;
    if (!n || clean(alts[0]).split(' ').length < 3) return false;
    clearInterval(waitPick);
    if (!query) {                                   // "iska stock aur location batao"
      if (!item()) return true;
      doIntents(want);
      return true;
    }
    const list = typeof itemMaster !== 'undefined' ? itemMaster : [];
    let found = list.filter(i => String(i.sap).trim() === query.replace(/\s/g, ''));
    if (!found.length) {
      const words = pick([query]).split(' ').filter(Boolean);
      const d = data();
      found = words.length ? list.filter((i, k) => words.every(w => has(d.rows[k], w))) : [];
    }
    if (!found.length) { say('"' + query + '" nahi mila'); return true; }
    remember();
    if (found.length === 1) { ddItems = [found[0]]; pickItem(0); doIntents(want); return true; }
    // kai item mile: list dikhao, chunne ke baad baaki kaam
    const before = typeof currentItem !== 'undefined' ? currentItem : null, at = Date.now();
    $id('searchBox').value = query;
    resetToEmptyState();
    openDropdown(found.slice(0, 25), query);
    speak(found.length + ' item mile, ek chuno');
    waitPick = setInterval(() => {
      if (currentItem && currentItem !== before) { clearInterval(waitPick); doIntents(want); }
      else if (Date.now() - at > 30000) clearInterval(waitPick);
    }, 300);
    return true;
  }

  /* ══ learning mode: sirf "sikho / sikh le / learn / learning mode" bolne par ══ */
  const LOFF = 'micLearnOff';
  const learnOn = () => { try { return localStorage.getItem(LOFF) !== '1'; } catch (e) { return true; } };
  const setLearn = on => { try { localStorage.setItem(LOFF, on ? '0' : '1'); } catch (e) { say('Setting save nahi hui'); } };
  const LEARN_RE = /^(?:(?:ab|ye|yeh|isko|ise|esko|naya|new|mic|command) )*(?:s(?:i|ee|hi|hee)(?:k|kh|c|ch|q)(?:h)?(?:o|oo|ao|na|lo|le|lena)?|सीखो|सीख|सिखो|सिख|l(?:e|ea|a|u|i)rn(?:ing)?)(?: ?(?:lo|le|lena|ja|jao|karo|mode|mod|more|mood|on|chalu|kholo|ले|लो|जाओ|मोड))*$/;
  const FORGET_RE = /^(?:(?:ye|yeh|isko|ise) )?(?:bhool|bhul|bool|bul) (?:jao|ja|jaao|jav)$|^forget (?:it|this|last)$/;
  const ctxNow = () => isOpen('phSheet') ? 'form' : isOpen('gpOv', 'show') ? 'gate' : isOpen('mpBack') ? 'map' : document.getElementById('zcModal') ? 'zcap' : isOpen('notifPanel') ? 'notif' : 'main';
  const CTX = { zcap: 'ZCAP List', form: 'Stock form', gate: 'Gate Pass', map: 'Map', notif: 'Notification', main: 'Main screen' };
  let lastSaid = null;

  /* ══ record: "sikho" → haath se kaam karo → "itna hi / yaad rakhna" → command form ══ */
  let recSteps = null, recCtx = '';
  const DONEW = /^(?:bas|itna|etna|utna|hi|ho|gaya|gya|hogaya|hogya|ise|ese|isko|esko|ye|yeh|ab|learning|save|seve|yaad|yad|yadd|kar|karo|karlo|kardo|rakh|rakho|rakhna|rakhlo|lo|le|do|de)$/;
  const isDone = t => t.split(' ').every(w => DONEW.test(w)) && /(?:itna|etna|utna) hi|ho ?g(?:a)?ya|ya+d+ (?:rakh|kar)|learning save|(?:ise|ese|isko|esko) (?:save|yaad|yad)/.test(t);
  const MICOFF = /^(?:(?:mic|mike|maik|mick|mik|command|commands|voice|awaaz|sunna) (?:ko )?(?:stop|band|bandh|bund|off|of|close|klose)|(?:stop|close|klose|off|band) (?:the )?(?:mic|mike|maik|voice|listening))(?: (?:kar|karo|kardo|karde|kr|do|de|ho|ja|jao|hojao))*$/;
  let gpStart = null, gpOff = null;
  const gpUp = () => !!document.querySelector('#gpOv.show');
  const micBack = () => setTimeout(() => { if (gpUp() && gpStart) gpStart(); else stopMain.start(); }, 300);
  const micAllOff = () => { stopMain(); if (gpOff) gpOff(); };

  // recording ke dauran neeche wala card
  const recCss = document.createElement('style');
  recCss.textContent = '#toastEl{z-index:2147483645!important}#micRec{position:fixed;right:10px;top:calc(10px + env(safe-area-inset-top,0px));z-index:2147483646;display:flex;align-items:center;gap:5px;padding:5px;background:linear-gradient(135deg,#4f46e5,#9333ea);color:#fff;border:1px solid rgba(255,255,255,.35);border-radius:30px;box-shadow:0 8px 22px rgba(79,70,229,.45);font-family:Inter,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none;cursor:move}' +
    '#micRec .h{display:flex;align-items:center;gap:6px;padding:0 6px 0 8px;height:36px;font-size:13px;font-weight:700}#micRec .h i{width:9px;height:9px;border-radius:50%;background:#fde047;animation:micRecP 1.2s infinite}' +
    '#micRec button{border:0;height:36px;min-width:36px;border-radius:20px;background:rgba(255,255,255,.18);color:#fff;font:600 13px Inter,sans-serif;touch-action:none;cursor:pointer}#micRec .go{padding:0 14px;background:#22c55e;color:#052e16}@keyframes micRecP{50%{opacity:.25}}';
  document.head.appendChild(recCss);
  const recBarOff = () => { const b = document.getElementById('micRec'); if (b) b.remove(); };
  const recCount = () => { const n = document.querySelector('#micRec .h span'); if (n && recSteps) n.textContent = recSteps.length; };
  function recFinish() {
    const steps = recSteps;
    if (!steps) return;
    if (!steps.length) return say('Abhi koi kaam record nahi hua');
    recSteps = null;
    recBarOff();
    micAllOff();
    showHelp({ macro: { name: '', phrases: [], acts: [{ t: 'macro', v: JSON.stringify(steps) }] } });
  }
  function recCancel() { recSteps = null; recBarOff(); say('Learning cancel'); }
  function recStart() {
    recSteps = [];
    recCtx = ctxNow();
    recBarOff();
    const bar = document.createElement('div');
    bar.id = 'micRec';
    bar.innerHTML = '<div class="h" title="Pakad kar khiskao"><i></i><span>0</span></div><button type="button" class="go">✓ Save</button>' +
      '<button type="button" data-r="word" aria-label="Sirf shabd sikhao">Aa</button><button type="button" data-r="no" aria-label="Cancel">✕</button>';
    // pill ko kahin se bhi pakad kar khiskao; jagah yaad rehti hai
    let from = null, dragged = false;
    const place = (x, y) => {
      const keep = (v, max) => Math.max(4, Math.min(v, max - 4)) + 'px';
      bar.style.left = keep(x, innerWidth - bar.offsetWidth);
      bar.style.top = keep(y, innerHeight - bar.offsetHeight);
      bar.style.right = 'auto';
    };
    bar.addEventListener('pointerdown', e => {
      const r = bar.getBoundingClientRect();
      from = { x: e.clientX, y: e.clientY, left: r.left, top: r.top };
      dragged = false;
    });
    bar.addEventListener('pointermove', e => {
      if (!from) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (!dragged && Math.hypot(dx, dy) < 8) return;   // chhota hilna = tap
      if (!dragged) { dragged = true; bar.setPointerCapture(e.pointerId); }
      place(from.left + dx, from.top + dy);
    });
    const drop = () => {
      from = null;
      if (dragged) try { localStorage.setItem('micRecPos', JSON.stringify([parseFloat(bar.style.left), parseFloat(bar.style.top)])); } catch (e) {}
    };
    bar.addEventListener('pointerup', drop);
    bar.addEventListener('pointercancel', drop);
    // khiskane ke baad button apne aap na dabe
    bar.addEventListener('click', e => { if (dragged && e.isTrusted) { e.stopImmediatePropagation(); dragged = false; } }, true);
    bar.addEventListener('pointerdown', e => e.stopPropagation());
    bar.addEventListener('click', e => {
      e.stopPropagation();
      const b = e.target.closest('button');
      if (!b) return;
      if (b.classList.contains('go')) recFinish();
      else if (b.dataset.r === 'no') recCancel();
      else { recSteps = null; recBarOff(); micAllOff(); showHelp(lastSaid || { text: '', ctx: ctxNow() }); }
    });
    document.body.appendChild(bar);
    try { const p = JSON.parse(localStorage.getItem('micRecPos')); if (p) place(p[0], p[1]); } catch (e) {}
    voice('Ab haath se kaam karo');
  }
  const txt = el => String(el.textContent || '').replace(/\d+/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const full = el => String(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  /* ══ admin page iframe me hai: uske andar ke tap bhi record aur replay hon ══ */
  const admDoc = () => {
    const f = document.getElementById('adminFrame');
    try { const d = f && f.contentDocument; return d && d.body && d.readyState !== 'loading' && d.URL !== 'about:blank' ? d : null; } catch (e) { return null; }
  };
  function pathOf(el) {
    const parts = [];
    for (; el && el !== el.ownerDocument.body; el = el.parentElement) {
      if (el.id) { parts.unshift('#' + CSS.escape(el.id)); return parts.join('>'); }
      const same = Array.from(el.parentElement.children).filter(x => x.tagName === el.tagName);
      parts.unshift(el.tagName.toLowerCase() + ':nth-of-type(' + (same.indexOf(el) + 1) + ')');
    }
    return 'body>' + parts.join('>');
  }
  function record(e) {
    if (!recSteps || !e.isTrusted || !e.target.closest || e.target.closest('#micBtn,#zcMic,#zcAsk,.gp-mic,#micHelp,#micRec')) return;
    let el = e.target;
    if (el.type === 'file') return;
    const field = el.matches('textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit])');
    if (e.type === 'dblclick') {
      if (field) recSteps.push({ s: pathOf(el), d: 1, w: el.ownerDocument !== document ? 1 : 0 });
    } else if (e.type === 'click') {
      if (field || (el.closest('label') && el.closest('label').control && el !== el.closest('label').control)) return;
      el = el.closest('button,a,input,[onclick],[role=button],[role=switch]') || el;
      recSteps.push({ s: pathOf(el), t: el.id ? '' : txt(el), f: el.id ? '' : full(el), w: el.ownerDocument !== document ? 1 : 0 });
    } else if (field) {
      const step = { s: pathOf(el), v: el.value, w: el.ownerDocument !== document ? 1 : 0 }, last = recSteps[recSteps.length - 1];
      if (last && last.s === step.s && last.w === step.w && 'v' in last) last.v = step.v; else recSteps.push(step);
    }
  }
  const recHook = doc => ['click', 'dblclick', 'input', 'change'].forEach(ev => doc.addEventListener(ev, e => { record(e); recCount(); }, true));
  recHook(document);
  // admin khula ho to uske andar ke tap bhi sunna
  setInterval(() => {
    const d = admDoc();
    if (d && !d.__micHooked) { d.__micHooked = true; recHook(d); }
  }, 600);
  function findStep(x) {
    const doc = x.w ? admDoc() : document;
    if (!doc) return null;
    let el = doc.querySelector(x.s);
    if (x.t && !(el && shown(el) && (x.f ? full(el) === x.f : txt(el) === x.t))) {
      const tag = x.s.split('>').pop().replace(/[:#].*$/, '') || '*';
      const all = Array.from(doc.querySelectorAll(tag)).filter(shown);
      let hit = x.f ? all.filter(y => full(y) === x.f) : [];
      if (!hit.length) hit = all.filter(y => txt(y) === x.t);   // sirf ginti badli ho (Alert 12 → 13)
      // ek jaise kai hon to sirf wahi jagah wala, warna ruk jao: galat item par tap nahi
      el = hit.length === 1 ? hit[0] : hit.includes(el) && (!x.f || full(el) === x.f) ? el : null;
    }
    return el && shown(el) ? el : null;
  }
  let playing = false;
  function replay(steps) {
    if (playing) return say('Pehla command abhi chal raha hai');
    playing = true;
    let i = 0, tries = 0;
    if (steps.some(x => x.w)) {
      // admin band ho to kholo; khula ho to use kholne wale bahar ke step chhod do
      if (document.getElementById('adminFrame')) steps = steps.slice(steps.findIndex(x => x.w));
      else if (steps[0].w && typeof openAdmin === 'function') openAdmin();
    }
    const end = m => { playing = false; if (m) say(m); };
    const no = GATE.cancels();
    const next = () => {
      if (i >= steps.length) return end();
      if (GATE.cancels() !== no) return end('Baaki kaam rok diya');
      if (GATE.waiting()) return setTimeout(next, 500);   // "yes" ka intezaar
      const x = steps[i], el = findStep(x);
      if (!el) return ++tries > 10 ? end('Step ' + (i + 1) + ' nahi mila, ruk gaya') : setTimeout(next, 400);
      const tap = () => {
      try {
        if ('v' in x) { el.value = x.v; ['input', 'change'].forEach(n => el.dispatchEvent(new Event(n, { bubbles: true }))); }
        else if (x.d) el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        else el.click();
      } catch (e) { return end('Step ' + (i + 1) + ' nahi chala, ruk gaya'); }
      i++; tries = 0;
      setTimeout(next, 900);
      };
      // admin me delete / disable / save jaisa button bina poochhe nahi dabega
      if (x.w && !('v' in x)) {
        const what = full(el) + ' ' + Array.from(el.attributes, a => a.value).join(' ');
        if (/delete|remove|disable|enable|save|logout|hatao|🗑/i.test(what)) {
          const risky = /delete|remove|disable|logout|hatao|🗑/i.test(what);
          return uConfirm({ title: 'Ye button dabayein?', text: full(el) || 'Ye button', ok: 'Haan, dabao', icon: risky ? '⚠️' : '💾', danger: risky })
            .then(y => !y ? end('Ruk gaya') : el.isConnected ? tap() : end('Screen badal gayi, ruk gaya'));
        }
      }
      tap();
    };
    next();
  }

  // true = learning se judi baat thi
  function learnHear(alts, stopMic) {
    if (taught || $id('micHelp')) return false;
    const said = alts.slice(0, 3).map(clean);
    if (MICOFF.test(said[0])) { stopMic(); say('Mic band'); return true; }
    if (recSteps && said.some(isDone)) { recFinish(); return true; }
    if (recSteps && /^(?:learning|recording|sikhna) (?:cancel|band|band karo|rehne do)$/.test(said[0])) { recCancel(); return true; }
    if (LEARN_RE.test(said[0])) {
      if (!learnOn()) { voice('Learning band hai. Help me chalu karo'); return true; }
      recStart();
      return true;
    }
    if (FORGET_RE.test(said[0])) {
      const mine = cList(), last = mine.filter(c => c.learned).sort((a, b) => b.id - a.id)[0];
      if (!last) say('Seekha hua kuch nahi hai');
      else GATE.ask('"' + last.phrases[0] + '" bhool jaun', () => { if (cSave(cList().filter(c => c.id !== last.id))) say('Bhool gaya'); });
      return true;
    }
    if (!/^(?:help|command|command list|mic band|stop|bas)$/.test(said[0])) lastSaid = { text: said[0], ctx: ctxNow() };
    return false;
  }

  /* ══ sikhaye hue commands (is mobile/PC me localStorage) ══ */
  const CKEY = 'micCustomCmds';
  const MIC_API = LOGIN_API;
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const cUser = () => typeof userName === 'string' && userName !== 'Guest' ? userName : '';
  let cMem = (() => { try { const a = JSON.parse(lsGet(CKEY)); return Array.isArray(a) ? a : []; } catch (e) { return []; } })();
  let cDirty = lsGet('micDirty') === '1';   // sheet me bhejna baaki hai
  let cLoaded = '';                         // kis user ka data aa chuka hai
  let cChain = Promise.resolve();
  const cList = () => cMem.slice();
  const cStore = () => { lsSet(CKEY, JSON.stringify(cMem)); lsSet('micDirty', cDirty ? '1' : '0'); if (cUser()) lsSet('micOwner', cUser()); };
  const cPush = () => {
    const u = cUser(); if (!u) return;
    cChain = cChain.then(() => {
      const sent = JSON.stringify(cMem);
      return fetch(MIC_API, { method: 'POST', body: JSON.stringify({ action: 'saveMic', u, cmds: JSON.parse(sent) }) })
        .then(r => r.json()).then(d => {
          if (!d.ok) throw new Error(d.error);
          if (sent === JSON.stringify(cMem)) { cDirty = false; cStore(); }
        });
    }).catch(() => say('Sheet me save nahi hua, dobara koshish hogi'));
  };
  const cSave = a => { cMem = a.slice(); cDirty = true; cStore(); cPush(); return true; };
  const cPull = () => {
    const u = cUser(); if (!u) return;
    const owner = lsGet('micOwner');
    if (owner && owner !== u) { cMem = []; cDirty = false; cStore(); }   // dusre user ka data hatao
    if (cDirty) { cLoaded = u; return cPush(); }
    fetch(MIC_API + '?action=getMic&u=' + encodeURIComponent(u)).then(r => r.json()).then(d => {
      if (!d.ok || cDirty || u !== cUser()) return;
      cLoaded = u;
      if (d.exists) { cMem = d.cmds; cStore(); }
      else if (cMem.length) cSave(cMem);     // phone ke purane commands pehli baar sheet me
    }).catch(() => {});
  };
  setTimeout(cPull, 2000);
  setInterval(() => { const u = cUser(); if (u && (u !== cLoaded || cDirty) && navigator.onLine) cPull(); }, 15000);
  // "ok karo" → "ok"; akela "ok" / "okay" bhi command ban sakta hai (khali nahi hota)
  const cKey = t => {
    const w = clean(t).split(' ');
    const core = w.filter(x => !/^(?:karo|kar|kardo|do|de|dena|zara|jara|please|ok|okay|na|to)$/.test(x));
    if (core.length) return core.join('');
    return (w.filter(x => !/^(?:karo|kar|kardo|do|de|dena|zara|jara|please|na|to)$/.test(x)).join('')) || w.join('');
  };
  // ye shabd andaaze (awaaz / spelling) se kabhi match ya auto-add nahi honge
  const CKEEP = /^(?:yes|haan|han|no|nahi|nahin|cancel|stop|bas|band|micband|micoff|help|save|delete|remove|clear|undo|naya|new)$/;
  // awaaz jaisi chaabi: pehla akshar + baaki vyanjan ("ok, okey, oke, okee, okay" → "ok")
  const cSound = k => {
    const s = k.replace(/ph/g, 'f').replace(/chh/g, 'ch').replace(/sh/g, 's').replace(/([bdgkt])h/g, '$1')
      .replace(/ck|q/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c(?!h)/g, 'k').replace(/w/g, 'v').replace(/z/g, 'j');
    return (s.charAt(0) + s.slice(1).replace(/[aeiouyh]/g, '')).replace(/(.)\1+/g, '$1');
  };
  const cLike = (q, t) => {
    if (CKEEP.test(t) || q.replace(/\D/g, '') !== t.replace(/\D/g, '')) return false;
    const a = cSound(q);
    return a.length >= 2 && a === cSound(t) && Math.abs(q.length - t.length) <= (q.length >= 6 ? 3 : 2);
  };
  // jo likha / bola, uske milte-julte roop (mic aisa bhi likh sakta hai)
  function cVariants(p) {
    const out = [];
    const add = v => { v = clean(v); if (v && v !== p && !out.includes(v) && !CKEEP.test(v.replace(/ /g, ''))) out.push(v); };
    if (/^(?:ok|okay|okey|oke|okee|okk)$/.test(p)) ['ok', 'okay', 'okey', 'oke', 'okee', 'okk', 'o k'].forEach(add);
    [[/ee/g, 'i'], [/i/g, 'ee'], [/oo/g, 'u'], [/u/g, 'oo'], [/aa/g, 'a'], [/a/, 'aa'], [/w/g, 'v'], [/v/g, 'w'],
      [/sh/g, 's'], [/ph/g, 'f'], [/f/g, 'ph'], [/c(?![heiy])/g, 'k'], [/k/g, 'c'], [/z/g, 'j'], [/j/g, 'z'],
      [/ai/g, 'e'], [/y\b/g, 'i'], [/i\b/g, 'y'], [/(.)\1/g, '$1']].forEach(([re, to]) => add(p.replace(re, to)));
    if (p.includes(' ')) add(p.replace(/ /g, ''));
    // kam pade to aakhir me halka sa farak
    ['h', 'a', 'e', 'ee'].forEach(x => { if (/[a-z]$/.test(p)) add(p + x); });
    add(p.replace(/([bcdfgklmnprst])\b/, '$1$1'));
    return out;
  }
  // kam se kam 6 roop; dusre command ya app ke apne command wale roop chhod do
  function cExpand(phrases, others) {
    const list = phrases.slice();
    const used = new Set(others.reduce((a, c) => a.concat(c.phrases), []).map(cKey));
    for (const v of [].concat(...phrases.map(cVariants))) {
      if (list.length >= 6) break;
      if (!list.includes(v) && !used.has(cKey(v)) && !match(MAIN, [v]) && !match(UI, [v])) list.push(v);
    }
    return list;
  }
  function cFind(alts) {
    if (!learnOn()) return null;   // toggle off = sikha hua sab band
    const at = ctxNow(), list = cList().filter(c => !c.ctx || c.ctx === at);
    // 0 = hubahu, 1 = ek-do akshar ka farak, 2 = sunne me ek jaisa
    for (const slack of [0, 1, 2]) for (const a of alts.slice(0, 5)) {
      const t = cKey(a);
      if (!t) continue;
      // app ka apna command andaaze se na chhine
      if (slack && (CKEEP.test(t) || match(MAIN, [a]) || match(UI, [a]))) continue;
      const hits = list.filter(c => c.phrases.some(p => {
        const q = cKey(p);
        if (!slack) return q === t;
        if (slack === 2) return cLike(q, t);
        const max = q.length >= 10 ? 2 : q.length >= 5 ? 1 : 0;   // chhote shabd me galti nahi
        return max > 0 && q.replace(/\D/g, '') === t.replace(/\D/g, '') && dist(q, t) <= max;
      }));
      // andaaze me do command takrayein to koi nahi chalega
      if (hits.length && (!slack || hits.length === 1)) return hits[0];
    }
    return null;
  }

  /* ══ milte-julte command: "go to location" sikhaya → "go to bin / alert / physical / move" apne aap ══ */
  const famText = t => clean(t).replace(/[\uFE00-\uFE0F]/g, '').replace(/[^\p{L}\p{M}\p{N} ]/gu, ' ').replace(/\b(?:goto|go go|go 2|go two|go tu|gotu|go do)\b/g, 'go to')
    .split(/\s+/).filter(w => w && !/^(?:karo|kar|kardo|de|zara|jara|please|ok|okay|na|pe|par|pr|wala|tab|jao)$/.test(w));
  const famStem = w => { const s = w.replace(/(?:ing|es|s|e)$/, ''); return s.length >= 3 ? s : w; };
  const famSame = (a, b) => famStem(a) === famStem(b) || (cSound(a).length >= 2 && cSound(a) === cSound(b) && Math.abs(a.length - b.length) <= 2);
  // record ke andar wo button jiske saath usi jaise aur button hain (jaise notification ke tab)
  function famGroups() {
    const found = [];
    for (const c of cList()) {
      let steps;
      try { const m = c.acts.find(a => a.t === 'macro'); if (!m) continue; steps = JSON.parse(m.v); } catch (e) { continue; }
      for (let i = steps.length - 1; i >= 0; i--) {
        if ('v' in steps[i] || steps[i].d) continue;
        const doc = steps[i].w ? admDoc() : document, el = doc && doc.querySelector(steps[i].s);
        if (!el || !el.parentElement) continue;
        const items = Array.from(el.parentElement.children).filter(x => x.tagName === el.tagName && (x.id || steps[i].w))
          .map(x => ({ el: x, words: famText(txt(x)) })).filter(x => x.words.length === 1);
        const own = items.find(x => x.el === el);
        if (!own || items.length < 2) continue;
        for (const p of c.phrases) {
          const w = famText(p), at = w.findIndex(k => famSame(k, own.words[0]));
          if (at > -1) found.push({ steps, i, items, pre: w.slice(0, at).join(' '), post: w.slice(at + 1).join(' ') });
        }
        break;
      }
    }
    return found;
  }
  function famFind(alts) {
    if (!learnOn() || /^(?:form|gate|map)$/.test(ctxNow())) return null;
    const groups = famGroups();
    for (const a of alts.slice(0, 5)) {
      const w = famText(a);
      for (const g of groups) {
        const pre = g.pre ? g.pre.split(' ') : [], post = g.post ? g.post.split(' ') : [];
        let slot = null;
        if (w.length === pre.length + 1 + post.length && w.slice(0, pre.length).join(' ') === g.pre && w.slice(pre.length + 1).join(' ') === g.post) slot = w[pre.length];
        // sirf naam ("physical"): tabhi jab wo button saamne ho aur app ka apna command na ho
        const bare = !slot && w.length === 1 && !match(MAIN, [a]) && !match(UI, [a]);
        if (bare) slot = w[0];
        if (!slot) continue;
        const hits = g.items.filter(x => famSame(slot, x.words[0]));
        if (hits.length !== 1 || (bare && !(shown(hits[0].el) && (!hits[0].el.closest('#notifPanel') || isOpen('notifPanel'))))) continue;
        const hit = hits[0].el, steps = g.steps.slice();
        steps[g.i] = { s: pathOf(hit), t: hit.id ? '' : txt(hit), f: '', w: g.steps[g.i].w };
        const inNotif = !!hit.closest('#notifPanel');
        // notification ke andar ka kaam ho to panel khud kholo; bell wala step hata do (dobara dabne se band ho jata)
        return { name: hits[0].words[0], open: inNotif, acts: [{ t: 'macro', v: JSON.stringify(inNotif ? steps.filter(x => x.s !== '#bellBtn') : steps) }] };
      }
    }
    return null;
  }

  // [value, naam, value box ka hint]
  const cActions = () => [['search', 'Item / SAP search', 'SAP code ya item ka naam'], ['url', 'Link / page kholo', 'https://... ya page.html'],
    ['gatepass', 'Gate Pass kholo'], ['gpqty', 'Selected item ka Gate Pass', 'Qty'], ['photo', 'Selected item ki photo'],
    ['map', 'Selected item ka map'], ['sticker', 'Selected item ka sticker', 'Qty'],
    ['say', 'Koi bhi voice command', 'Jaise: moving list, sab tick, pr banao'], ['press', 'Button dabao', 'Button par likha naam']]
    .concat([['macro', 'Record kiya hua kaam']], MAIN.concat(UI).map(c => ['cmd:' + c[0], c[0]]));
  function cDo(x) {
    if (x.t === 'macro') return replay(JSON.parse(x.v));
    if (x.t === 'press') { if (!tapByName(x.v)) say('"' + x.v + '" button nahi mila'); return; }
    if (x.t === 'say') {
      const run = activeRun;
      if (!run) return say('Pehle mic chalu karo');
      taught = true;
      try { run([x.v]); } finally { taught = false; }
      return;
    }
    if (x.t === 'search') { const b = $id('searchBox'); b.value = x.v; b.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (x.t === 'url') { if (!window.open(x.v, '_blank')) say('Popup block hai, browser me allow karo'); return; }
    if (x.t === 'gatepass') return openGatePass();
    if (x.t === 'gpqty') return gatePassWithQty(+x.v || 1);
    if (x.t === 'photo') return photo();
    if (x.t === 'map') { if (item()) openMap(); return; }
    if (x.t === 'sticker') return runCommand({ type: 'sticker', qty: +x.v || 1 });
    const c = MAIN.concat(UI).find(m => 'cmd:' + m[0] === x.t);
    if (c) c[2]();
  }
  function cRun(c) {
    if ($id('micHelp')) $id('micHelp').remove();
    say(c.name);
    if (c.open && !isOpen('notifPanel') && typeof toggleNotif === 'function') toggleNotif();
    c.acts.forEach((x, i) => setTimeout(() => { try { cDo(x); } catch (e) { say(c.name + ' yahan nahi chala'); } }, i * 900));
  }

  // "mic kya kya sun sakta hai" jaise sawaal: command ki list kholo
  const HEAR_Q = new RegExp('^(?:(?:ok|okay|bhai|please|plz|acha|accha|ye|yeh|to|ab) )*(?:' +
    '(?:(?:mic|mik|mike|maik|tum|tu|aap|ap|ball) )?(?:kya(?: kya)?|kia(?: kia)?) (?:(?:mic|mik|mike|maik|tum|aap) )?(?:sun|soon|sunn|samajh|samaj|samjh|smajh|kar) ?(?:sakta|sakte|sakti|skta|skte|shakta|sakataa?|leta|lete)(?: (?:hai|he|h|ho|hain|hu|hun))?' +
    '|(?:(?:mic|mik|mike|maik|tum|aap) )?kya(?: kya)? (?:sunta|sunte|sunti|samajhta|samajhte)(?: (?:hai|he|ho|hain))?' +
    '|what (?:all )?(?:can|do) (?:you|u|the mic|mic|mike) (?:hear|listen(?: to)?|do|understand)' +
    '|what (?:all )?(?:you|u|mic|mike) can (?:hear|listen(?: to)?|do|understand)' +
    '|(?:mic|mik|mike|maik) (?:ke |ki |ka )?(?:(?:sare|saare|all) )?(?:command|commands|comand)(?: (?:list|dikhao|batao))*' +
    '|(?:माइक |तुम |आप )?क्या(?: क्या)? (?:सुन|समझ|कर) (?:सकता|सकते|सकती)(?: (?:है|हो|हैं))?' +
    ')$');
  function hearAsk(alts) {
    if (cFind(alts) || !alts.slice(0, 3).some(a => HEAR_Q.test(clean(a).replace(/।/g, '').trim()))) return false;
    showHelp();
    return true;
  }

  function showHelp(learn) {
    if ($id('micHelp')) return;
    const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const d = document.createElement('div');
    d.id = 'micHelp';
    d.innerHTML = '<style>#toastEl{z-index:2147483647!important}#micHelp{position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.55)}' +
      '#micHelp .mh{box-sizing:border-box;position:absolute;top:10px;bottom:0;left:50%;transform:translateX(-50%);width:calc(100% - 20px);max-width:600px;display:flex;flex-direction:column;overflow:hidden;background:var(--surface,#fff);color:var(--text,#111);border:1px solid var(--border,#ddd);border-bottom:0;border-radius:14px 14px 0 0}' +
      '#micHelp .hd{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid var(--surface2,#ddd)}' +
      '#micHelp .bd{flex:1;overflow-y:auto;padding:12px 16px 24px}' +
      '#micHelp button{font:inherit;cursor:pointer;border:1px solid var(--surface2,#ddd);background:none;color:inherit;border-radius:10px;padding:9px 12px}' +
      '#micHelp .pri{background:var(--accent,#2563eb);border-color:transparent;color:#fff;font-weight:700;width:100%}' +
      '#micHelp input,#micHelp select{font:inherit;font-size:16px;box-sizing:border-box;width:100%;padding:10px;border-radius:10px;border:1px solid var(--surface2,#ddd);background:var(--surface,#fff);color:inherit}' +
      '#micHelp .card{border:1px solid var(--surface2,#ddd);border-radius:14px;padding:12px;margin-top:10px}' +
      '#micHelp .row{display:flex;gap:8px;align-items:center;margin-top:8px}#micHelp small{color:var(--muted,#777);display:block}' +
      '#micHelp .chip{display:inline-block;margin:6px 6px 0 0;padding:5px 10px;border-radius:20px;background:var(--surface2,#eee);font-size:13px}</style>' +
      '<div class="mh"><div class="hd"><b>🎙️ Voice commands</b><button type="button" data-x="close">✕</button></div><div class="bd"></div></div>';
    const body = d.querySelector('.bd');
    const row = (n, w) => '<div style="padding:9px 0;border-bottom:1px solid var(--surface2)"><b>' + n + '</b><small>' + w + '</small></div>';
    let phrases = [], editId = null, rec = null;
    const hush = () => { if (rec) { rec.onend = rec.onresult = rec.onerror = null; try { rec.abort(); } catch (e) {} rec = null; } };

    const CSS = '<style>#micHelp .mh{border-radius:20px 20px 0 0;box-shadow:0 -8px 40px rgba(0,0,0,.3)}' +
      '#micHelp .tg{display:flex;justify-content:space-between;align-items:center;gap:12px}#micHelp .sw{min-width:64px;border-radius:20px;font-weight:700}' +
      '#micHelp .sw.on{background:var(--accent,#2563eb);border-color:transparent;color:#fff}' +
      '#micHelp details{border:1px solid var(--surface2,#ddd);border-radius:14px;margin-top:10px;padding:0 12px}#micHelp summary{cursor:pointer;font-weight:700;padding:12px 0}' +
      '#micHelp .it{padding:9px 0;border-top:1px solid var(--surface2,#ddd)}#micHelp .h{margin-top:16px;font-weight:700}</style>';
    const item_ = (n, w) => '<div class="it"><b>' + n + '</b><small>' + w + '</small></div>';
    const group = (title, rows) => '<details><summary>' + title + ' (' + rows.length + ')</summary>' + rows.join('') + '</details>';

    function home() {
      hush();
      const on = learnOn();
      const mine = cList().map(c => '<div class="card"><b>' + esc(c.name) + '</b><small>' + c.phrases.map(esc).join(', ') +
        (c.ctx ? ' · ' + CTX[c.ctx] : '') + '</small><div class="row"><button type="button" data-x="test" data-id="' + c.id + '">▶ Test</button>' +
        '<button type="button" data-x="edit" data-id="' + c.id + '">✎ Edit</button><button type="button" data-x="del" data-id="' + c.id + '">🗑 Delete</button></div></div>').join('');
      body.innerHTML = CSS +
        '<div class="card tg"><div><b>Sikhe hue commands</b><small>' + (on ? 'Chalu hain' : 'Band hain (delete nahi hue)') + '</small></div>' +
        '<button type="button" class="sw' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '" data-x="toggle">' + (on ? 'ON' : 'OFF') + '</button></div>' +
        '<div class="row"><button type="button" class="pri" data-x="new">＋ Naya command sikhao</button></div>' +
        '<div class="row"><input id="hFind" placeholder="🔍 Command dhundo"></div>' +
        (mine ? '<div class="h">Mere commands</div>' + mine : '') +
        '<div class="h">Saare commands</div>' +
        group('⭐ Zaroori', [item_('Sikhana', 'sikho, sikh le, learn, learning mode'), item_('Aakhri seekha hua hatana', 'bhool jao'),
          item_('Save / delete pakka karna', 'OK, okay, okey, yes'), item_('Stock form kholna', 'stock khol, stock form kholo'),
          item_('Stock form ke andar', '50, 5 jodo, 2 kam, zero, match, remark ..., save, close'), item_('Location save', 'location A12 save karo')]) +
        group('🔎 Search aur Gate Pass', OLD.map(c => item_(c[0], c[1]))) +
        group('📦 Item', MAIN.map(c => item_(c[0], c[1].split('|').join(', ')))) +
        group('🖥️ Screen', UI.map(c => item_(c[0], c[1].split('|').join(', '))));
      body.querySelector('#hFind').oninput = e => {
        const q = e.target.value.trim().toLowerCase();
        body.querySelectorAll('details').forEach(g => {
          let n = 0;
          g.querySelectorAll('.it').forEach(it => { const hit = it.textContent.toLowerCase().includes(q); it.style.display = hit ? '' : 'none'; if (hit) n++; });
          g.style.display = n ? '' : 'none';
          g.open = !!q && n > 0;
        });
      };
    }

    const TRY = { form: ['match', 'zero', 'save', 'close'], gate: ['ball right corner', 'ball left corner', 'close gate pass', 'undo'], map: ['band karo'],
      notif: ['next tab', 'sab tick', 'band karo'],
      main: ['ball right corner', 'ball left corner', 'ball bottom corner', 'ball move', 'stock batao', 'location batao', 'stock form kholo', 'photo', 'map', 'open notification', 'open gate pass', 'scanner kholo'] };
    let at = 'main';
    function learnForm(l) {
      hush();
      at = l.ctx;
      body.innerHTML = CSS + '<button type="button" data-x="back">‹ Wapas</button>' +
        '<div class="card"><b>1. Aapne kya bola</b><small>Screen: ' + CTX[at] + '</small><div class="row"><input id="lSaid" placeholder="Bolne wali baat"></div></div>' +
        '<div class="card"><b>2. Isse kya karna hai</b><small>Neeche se chuno, likho ya bolo</small><div>' +
        TRY[at].map(t => '<button type="button" class="chip" data-x="pick">' + t + '</button>').join('') + '</div>' +
        '<div class="row"><input id="lDo" placeholder="Sahi command"></div>' +
        '<div class="row"><button type="button" data-x="lmic">🎙 Bolke batao</button></div></div>' +
        '<div class="row"><button type="button" class="pri" data-x="lsave">✓ Haan, yaad rakho</button></div>';
      body.querySelector('#lSaid').value = l.text;
    }
    function learnMic(btn) {
      if (!SR) return say('Is browser me mic nahi chalta');
      hush();
      rec = new SR();
      rec.lang = 'en-IN';
      rec.onresult = ev => {
        const res = ev.results[ev.resultIndex ?? (ev.results.length - 1)];
        if (!res || !res.isFinal) return;
        const t = clean(res[0].transcript), box = body.querySelector('#lDo');
        if (/^(?:ok|okay|okey|yes)$/.test(t) && box.value) learnSave();
        else { box.value = t; say('Sahi hai to Yes bolne ke liye mic dobara dabao'); }
      };
      rec.onerror = ev => { if (ev.error === 'not-allowed') say('Mic ki permission do'); };
      rec.onend = () => { rec = null; btn.textContent = '🎙 Bolke batao'; };
      btn.textContent = '🔴 Sun raha hoon…';
      try { rec.start(); } catch (e) { rec = null; btn.textContent = '🎙 Bolke batao'; }
    }
    async function learnSave() {
      const p = clean(body.querySelector('#lSaid').value), v = clean(body.querySelector('#lDo').value);
      if (!p || !cKey(p) || !v) return say('Dono box bharo');
      if (/^(?:ok|okay|okey|yes|no|nahi|cancel|stop|bas|mic band|help)$/.test(p) || LEARN_RE.test(p) || FORGET_RE.test(p)) return say('Ye shabd badal nahi sakte');
      if (cKey(p) === cKey(v)) return say('Dono baatein same hain');
      const list = cList(), same = c => (!c.ctx || c.ctx === at) && c.phrases.some(q => cKey(q) === cKey(p));
      const old = list.find(same);
      if (old && !old.learned) return say('Ye phrase "' + old.name + '" command me pehle se hai');
      if (!await uConfirm({ title: 'Ye command save karein?', text: '"' + p + '" bolne par "' + v + '" chalega\nScreen: ' + CTX[at] })) return;
      const rest = list.filter(c => c !== old);
      rest.push({ id: Date.now(), name: p, phrases: cExpand([p], rest), acts: [{ t: 'say', v }], ctx: at, learned: true });
      if (cSave(rest)) { setLearn(true); voice('Seekh liya'); hush(); d.remove(); micBack(); }
    }
    const chips = () => {
      body.querySelector('#cChips').innerHTML = phrases.map((p, i) => '<button type="button" class="chip" data-x="rm" data-i="' + i + '">' + esc(p) + ' ✕</button>').join('');
    };
    const hint = sel => {
      const a = cActions().find(x => x[0] === sel.value), inp = sel.nextElementSibling;
      inp.style.display = a && a[2] ? '' : 'none';
      inp.placeholder = (a && a[2]) || '';
    };
    function form(c) {
      editId = c ? c.id : null;
      phrases = c ? c.phrases.slice() : [];
      const opts = cActions().map(a => '<option value="' + esc(a[0]) + '">' + esc(a[1]) + '</option>').join('');
      const act = (n, head, first) => '<div class="card"><b>' + head + '</b><div class="row"><div style="flex:1"><select id="cA' + n + '">' + first + opts +
        '</select><input id="cV' + n + '" style="margin-top:8px"></div></div></div>';
      body.innerHTML = '<button type="button" data-x="back">‹ Wapas</button>' +
        '<div class="card"><b>1. Naam</b><div class="row"><input id="cName" placeholder="Jaise: Bearing list"></div></div>' +
        '<div class="card"><b>2. Kya bologe</b><small>Mic dabake 2–3 baar bolo, jo bhi sunega sab save hoga</small>' +
        '<div class="row"><button type="button" class="pri" data-x="mic">🎙 Bolke sikhao</button></div>' +
        '<div class="row"><input id="cType" placeholder="Ya likho"><button type="button" data-x="add">Add</button></div><div id="cChips"></div></div>' +
        act(1, '3. Kya karna hai', '') + [2, 3, 4, 5].map(n => act(n, (n + 2) + '. Uske baad (optional)', '<option value="">— kuch nahi —</option>')).join('') +
        '<div class="row"><button type="button" class="pri" data-x="save">✓ Save command</button></div>';
      [1, 2, 3, 4, 5].forEach(n => {
        const sel = body.querySelector('#cA' + n), x = c && c.acts[n - 1];
        if (x) { sel.value = x.t; body.querySelector('#cV' + n).value = x.v; }
        sel.onchange = () => hint(sel);
        hint(sel);
      });
      body.querySelector('#cName').value = c ? c.name : '';
      body.scrollTop = 0;
      chips();
    }
    const addPhrase = p => { p = clean(p); if (p && cKey(p) && !phrases.includes(p)) phrases.push(p); };

    function teach(btn) {
      if (!SR) return say('Is browser me mic nahi chalta');
      if (isOpen('gpOv', 'show')) return say('Gate Pass band karke sikhao');
      stopMain();
      hush();
      rec = new SR();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 5;
      btn.textContent = '🔴 Sun raha hoon…';
      rec.onresult = ev => {
        const res = ev.results[ev.resultIndex ?? (ev.results.length - 1)];
        if (!res || !res.isFinal) return;
        Array.from(res).forEach(x => addPhrase(x.transcript));
        chips();
      };
      rec.onerror = ev => { if (ev.error === 'not-allowed') say('Mic ki permission do'); };
      rec.onend = () => { rec = null; btn.textContent = '🎙 Ek baar aur bolo'; };
      try { rec.start(); } catch (e) { rec = null; btn.textContent = '🎙 Bolke sikhao'; }
    }

    async function save() {
      const val = id => body.querySelector(id).value.trim();
      addPhrase(val('#cType'));
      if (!phrases.length) addPhrase(val('#cName'));   // sirf naam likha ho to wahi bolne wala shabd
      const acts = [1, 2, 3, 4, 5].map(n => ({ t: val('#cA' + n), v: val('#cV' + n) })).filter(x => x.t);
      if (!phrases.length) return say('Pehle bolne wala phrase add karo');
      for (const x of acts) {
        const a = cActions().find(y => y[0] === x.t);
        if (a && a[2] && !x.v) return say(a[2] + ' bharo');
        if (x.t === 'url' && /^\s*(?:javascript|data):/i.test(x.v)) return say('Ye link allowed nahi');
      }
      const rest = cList().filter(c => c.id !== editId);
      const clash = phrases.find(p => rest.some(c => c.phrases.some(q => cKey(q) === cKey(p))));
      if (clash) return say('"' + clash + '" dusre command me hai');
      const builtin = phrases.find(p => match(MAIN, [p]) || match(UI, [p]) || oldCommand([p]));
      if (builtin && !await uConfirm({ title: 'Aapka wala command chalayein?', text: '"' + builtin + '" pehle se ek command hai.', ok: 'Mera wala', icon: '🔁' })) return;
      const prev = cList().find(c => c.id === editId) || {};
      const words = editId ? phrases : cExpand(phrases, rest);   // edit me jo chip hataye wo wapas nahi aayenge
      rest.push({ id: editId || Date.now(), name: val('#cName') || phrases[0], phrases: words, acts, ctx: prev.ctx || (acts.some(x => x.t === 'macro') ? recCtx || undefined : undefined), learned: prev.learned });
      if (cSave(rest)) { say('Command save ✓ (' + words.length + ' tarike)'); if (learn && learn.macro) { hush(); d.remove(); micBack(); } else home(); }
    }

    d.addEventListener('click', e => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      const x = b.dataset.x, c = cList().find(k => String(k.id) === b.dataset.id);
      if (x === 'close') { hush(); d.remove(); if (learn && learn.macro) micBack(); }
      else if (x === 'new') form();
      else if (x === 'back') home();
      else if (x === 'toggle') { setLearn(!learnOn()); home(); }
      else if (x === 'pick') body.querySelector('#lDo').value = b.textContent;
      else if (x === 'lmic') learnMic(b);
      else if (x === 'lsave') learnSave();
      else if (x === 'edit' && c) form(c);
      else if (x === 'test' && c) cRun(c);
      else if (x === 'del' && c) uConfirm({ title: 'Command delete karein?', text: c.name, ok: 'Delete karein', icon: '🗑', danger: true }).then(y => { if (y) { cSave(cList().filter(k => k.id !== c.id)); home(); } });
      else if (x === 'mic') teach(b);
      else if (x === 'add') { const i = body.querySelector('#cType'); addPhrase(i.value); i.value = ''; chips(); }
      else if (x === 'rm') { phrases.splice(+b.dataset.i, 1); chips(); }
      else if (x === 'save') save();
    });
    document.body.appendChild(d);
    if (learn && learn.macro) form(learn.macro); else if (learn && learn.ctx) learnForm(learn); else home();
  }

  /* ══ notification tabs: search, "ye item", scroll, tick, clear — sirf panel khula ho tab ══ */
  let tickAuto = false, tickTimer = 0;
  /* scroll ki speed: naya roop yahan jodo. Number = har 30ms me kitne pixel */
  let pSpeed = 2;
  const P_SPEEDS = [
    [1, new Set('slow slo slowly sloly sloe slove slaw dheere dhire dhere dheerey aahista ahista halka halke kam धीरे'.split(' '))],
    [6, new Set('fast faast fasst faster phast fest fas tez tej teji tezi jaldi jaldee jldi zyada jyada badhao तेज'.split(' '))],
    [2, new Set('normal narmal normel nomal medium madhyam sadharan'.split(' '))]
  ];
  // speed wala bol ho to number, warna 0
  function speedAsk(core, running) {
    const hit = P_SPEEDS.find(([, set]) => core.some(x => set.has(x)));
    if (!hit || !(running || core.includes('scroll') || core.includes('speed'))) return 0;
    const ok = x => P_SPEEDS.some(([, set]) => set.has(x)) || P_SCROLL.has(x) || /^(?:speed|tick|lagao|laga|lagate|lagata|lagake|chalte|chalao|hue|huye|bhi)$/.test(x);
    return core.every(ok) ? hit[0] : 0;
  }
  const P_TICKSEL = { alert: '.notif-row[data-sk]', mov: '.notif-row[data-sk]', phys: '.notif-row.ph-row' };
  const pWords = x => new Set(x.split(' '));
  const P_FILL = pWords('kar karo kardo karde do de dena dedo lo le please plz zara jara bhai yaar ab to ok ko ka ki ke me mein par pe se hai ho ji na');
  const P_CLEAR = pWords('clear klear cler cliar kliyar clar cleer claer clare kleer clia saaf saf saff safe remove rimove remov rimuv hatao hata mitao erase khali');
  const P_CLEARX = pWords('search box sab sara pura it this isko ise the bar text likha hua wala');
  const P_THIS = pWords('this is es iss ye yeh isko iska ise same wahi vahi current selected');
  const P_AGAIN = pWords('new naya nayaa nya nayi next nex another dusra dusri dusre doosra doosri doosre dusara agla agli again agen agein phir fir se dobara');
  const P_SCROLL = pWords('scroll upar neeche up down thoda thora sa aur more sabse bilkul top bottom end pura poora jao chalo chalte chalao chalu raho karte lagatar continue dheere page hue huye start shuru');
  const P_TICKF = pWords('tick lagao laga lagado lagate lagata lagake lagaate chalo chalte jao raho hue huye bhi aur and saath sath first pehla pehle wala wali item this is es ye yeh isko ise iske us usko usi scroll neeche niche down upar up start shuru chalu');

  const pNorm = t => clean(roman(t)).split(' ').map(w => FIX[w] || w).join(' ')
    .replace(/\b(?:serch|sarch|surch|sirch|saarch|searh|find|dhundo|dhoondo|dhundho|khojo)\b/g, 'search')
    .replace(/\b(?:scrol|skrol|iskrol|scrool|school|screw|sroll|scrall)\b/g, 'scroll')
    .replace(/\b(?:un tik|antick|untik)\b/g, 'untick')
    .replace(/\b(?:un ?select|de ?select)\b/g, 'untick')
    .replace(/\b(?:select|selct|selet|selat|slect|silect|selekt|silekt|celect|selact|salect|sellect|chuno|choose)\b/g, 'tick')
    .replace(/\b(?:tik|tic|tikk|ticks|tig|teek|tiq)\b/g, 'tick')
    .replace(/\b(?:niche|nich|nichy|nechay|nichi)\b/g, 'neeche');

  /* search keyword SABSE PEHLE bola ho tabhi tab me search. Naya roop yahan jodo */
  const P_KEY = new RegExp('^(?:(?:new|naya|nya|next|dusra|doosra|agla|phir|fir|se|ab|to|ok|please|plz|zara|jara|bhai) )*(?:' +
    'search|serach|searc|serc|sertch|surtch|sarach|sir ch|सर्च|' +
    'find|fynd|faind|fined|fine|phind|फाइंड|' +
    'dhundo|dhoondo|dhundho|dhundh|dhund|dhoond|ढूंढो|' +
    'khojo|khoj|khozo|khoju|khojiye|खोजो|' +
    'seach|seerch|surch|sirch|chake|chek|check|dundo|doondo|dhoondho|dundho|dhoondh|doond' +
    ')(?: (?:karo|kro|karoo|kar do|kardo|karde|karen|karna|kar|kr|do|for|na))*(?= |$)');
  // keyword ke baad wala text ('' = sirf keyword), keyword pehle nahi to null
  function pKey(x) {
    const m = x.match(P_KEY);
    if (!m) {   // keyword baad me: "ramesh search karo", "ramesh ko dhundo"
      const e = x.match(/^(.+?) (?:ko )?(?:search|seach|dhundo|dhoondo|dundo|doondo|khojo)(?: (?:karo|kar|kar do|kardo|karde))?$/);
      return e && !/(?:^| )(?:this|is|ye|yeh|item|new|naya)$/.test(e[1]) ? e[1] : null;
    }
    while (m) { const more = x.slice(m[0].length).trim(); if (!P_KEY.test(more)) break; x = more; }   // "chake search naam"
    return m ? x.slice(x.match(P_KEY)[0].length).trim().replace(/(?:\s+(?:karo|kar|do|kardo|karde))+$/, '').replace(/^(?:item|aitem|itam)(?: |$)/, '').trim() : null;
  }

  const pList = () => $id('notifList');
  const pRows = () => { const sel = P_TICKSEL[activeNotifTab]; return sel ? Array.from(pList().querySelectorAll(sel)).filter(seen) : []; };
  const pTicked = r => r.classList.contains(activeNotifTab === 'phys' ? 'sel' : 'mv-sel');
  function pToggle(r) {
    if (activeNotifTab === 'alert') alTog(r.dataset.sk, r);
    else if (activeNotifTab === 'mov') movTog(r.dataset.sk, r);
    else physToggle(r.dataset.sn);
  }
  const pInView = r => { const a = r.getBoundingClientRect(), b = pList().getBoundingClientRect(); return a.bottom > b.top + 20 && a.top < b.bottom - 20; };
  const pFull = () => activeNotifTab === 'phys' && typeof physSel !== 'undefined' && physSel.size >= PH_SEND_MAX;

  // pehla bina-tick wala item (screen par jo dikh raha hai)
  function tickOne() {
    if (!P_TICKSEL[activeNotifTab]) return say('Is tab me tick nahi hota');
    const rows = pRows();
    if (!rows.length) return say('Tick karne ke liye koi item nahi');
    const r = rows.find(x => !pTicked(x) && pInView(x)) || rows.find(x => !pTicked(x));
    if (!r) return say('Sab par tick laga hua hai');
    if (pFull()) return say('Max ' + PH_SEND_MAX + ' item');
    pToggle(r);
    say('Tick ✓');
  }

  function stopTick() { clearInterval(tickTimer); tickTimer = 0; tickAuto = false; }
  function tickWhileScroll() {
    if (!P_TICKSEL[activeNotifTab]) return say('Is tab me tick nahi hota');
    stopTick();
    tickAuto = true;
    const tab = activeNotifTab;
    const step = () => {
      // scroll ruka, tab badla ya panel band → tick bhi band
      if (!auto || !isOpen('notifPanel') || activeNotifTab !== tab) return stopTick();
      for (const r of pRows()) {
        if (pTicked(r) || !pInView(r)) continue;
        if (pFull()) { stopAuto(); stopTick(); return say('Max ' + PH_SEND_MAX + ' item, ruk gaya'); }
        pToggle(r);
      }
    };
    step();
    if (tickAuto) tickTimer = setInterval(step, 300);
  }

  // lagatar scroll; "show more" aaye to khud dabata hai
  function pScroll(dir) {
    stopAuto();
    lastDir = dir;
    let stuck = 0;
    auto = setInterval(() => {
      const el = pList();
      if (!isOpen('notifPanel')) return stopAuto();
      const before = el.scrollTop;
      el.scrollTop = before + dir * pSpeed;
      if (el.scrollTop !== before) { stuck = 0; return; }
      const more = dir > 0 && el.querySelector('button[onclick*="movLimit"]');
      if (more) more.click();
      else if (++stuck > 40) stopAuto();
    }, 30);
  }

  // har tab ka data: kis shabd se kitne item milenge
  function pCount(q) {
    const low = q.toLowerCase();
    const inc = a => a.filter(x => String(x).toLowerCase().includes(low)).length;
    if (activeNotifTab === 'stock') {
      const all = getStockNoLocationItems();
      return typeof matchesNotifSearch === 'function' ? all.filter(i => matchesNotifSearch(i, q)).length : inc(all.map(i => i.name + ' ' + i.sap));
    }
    if (activeNotifTab === 'alert') return inc(getStockAlertItems().map(i => i.name + ' ' + i.sap + ' ' + (i.location || '')));
    if (activeNotifTab === 'mov') return inc(movList.map(m => { const it = movItem(m.sap); return (it ? it.name : m.name) + ' ' + m.sap + ' ' + ((it && it.location) || ''); }));
    if (activeNotifTab === 'phys') return inc(physList.map(p => p.name + ' ' + p.sap + ' ' + p.loc + ' ' + (p.remark || '')));
    if (activeNotifTab === 'bin') return inc(binPending.map(p => p.loc + ' ' + p.reason));
    return 0;
  }

  function pPut(v) {
    const el = panelBox();
    if (!el) return false;
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  // bole hue shabdon se sabse sahi search: series SAP → number → poora naam → sahi spelling → ek shabd
  function tabSearch(texts) {
    stopAuto(); stopTick();
    if (!panelBox()) return say('Is tab me search box nahi hai');
    const hit = voiceSeries(texts, null, true);
    const cands = [];
    if (hit && hit.sap) cands.push(hit.sap);
    else {
      texts.forEach(t => { const d = digitsOf(t); if (d) cands.push(d); cands.push(t); });
      const fixed = pick(texts);
      if (fixed) cands.push(fixed);
    }
    // bin tab location se chalta hai: SAP ho to us item ki location
    if (activeNotifTab === 'bin') cands.slice().forEach(c => {
      const it = (typeof itemMaster !== 'undefined' ? itemMaster : []).find(i => String(i.sap).trim() === c);
      if (it && it.location) cands.unshift(String(it.location));
    });
    let q = cands.find(c => pCount(c) > 0);
    if (!q && !(hit && hit.sap)) {
      // poora vaakya na mile to sabse kam (sabse khaas) result wala shabd
      const words = cands.join(' ').split(/\s+/).filter(w => w.length > 1 && pCount(w) > 0);
      words.sort((a, b) => pCount(a) - pCount(b) || b.length - a.length);
      q = words[0];
    }
    const text = q || cands[0];
    if (!text) return;
    pPut(text);
    const n = q ? pCount(q) : 0;
    // filter (Critical / Fast / Short) ki wajah se chhup raha ho to All
    if (n) {
      if (activeNotifTab === 'alert' && alertFilter !== 'all' && !pRows().length) setAlertFilter('all');
      if (activeNotifTab === 'mov' && movFilter !== 'all' && !pRows().length) setMovFilter('all');
      if (activeNotifTab === 'phys' && physFilter !== 'all' && !pRows().length) setPhysFilter('all');
    }
    pList().scrollTop = 0;
    say(n ? text + ': ' + n + ' item' : text + ' is tab me nahi mila');
  }

  // true = panel wala bol tha aur sambhal liya
  function panelSmart(alts) {
    if (!isOpen('notifPanel') || gpShown() || $id('micHelp') || isOpen('phSheet') || seen($id('prmList')) || cFind(alts)) return false;
    const list = alts.slice(0, 3).map(pNorm);
    const t = list[0];
    const w = t.split(' ').filter(Boolean);
    const core = w.filter(x => !P_FILL.has(x));

    if ((auto || tickAuto) && /^(?:(?:scroll|tick) )?(?:ruko|ruk|ruk jao|rukja|ruk ja|roko|rok do|stop|bas|band)(?: (?:karo|scroll|tick))?$/.test(t)) {
      stopAuto(); stopTick(); say('Ruk gaya'); return true;
    }

    if (/^(?:ruko|ruk jao|rukja|ruk ja|roko|rok do)(?: karo)?$/.test(t)) return true;   // ruka hua ho to bhi search na bane

    // "clear kar / saaf karo / remove kar": sirf search box khali, list ka kuch nahi hatega
    if (core.some(x => P_CLEAR.has(x)) && core.every(x => P_CLEAR.has(x) || P_CLEARX.has(x))) {
      stopAuto(); stopTick();
      if (pPut('')) say('Search saaf ✓');
      return true;
    }

    if (codeTick(alts)) return true;

    // "scroll slow", "tez karo", "tick lagate hue dheere scroll"
    const sp = speedAsk(core, !!auto);
    if (sp) {
      pSpeed = sp;
      const tick = tickAuto || w.includes('tick');
      const dir = /\b(?:upar|up|top)\b/.test(t) ? -1 : /\b(?:neeche|down|bottom|end)\b/.test(t) ? 1 : lastDir || 1;
      if (w.includes('scroll') || (auto && tick && !tickAuto)) { pScroll(dir); if (tick) tickWhileScroll(); }
      say('Scroll ' + (sp === 1 ? 'slow' : sp === 6 ? 'fast' : 'normal'));
      return true;
    }

    if (w.includes('tick') || w.includes('untick')) {
      const off = w.includes('untick') || w.some(x => P_CLEAR.has(x) || x === 'nikalo');
      const plainTick = core.every(x => P_TICKF.has(x));
      if (off && tickAuto) { stopTick(); say('Auto tick band'); return true; }
      if (!off && plainTick) {
        const move = core.some(x => /^(?:scroll|lagate|lagata|lagaate|chalte|chalo|raho|hue|huye)$/.test(x));
        if (move && !auto) pScroll(core.includes('upar') || core.includes('up') ? -1 : 1);
        if (auto) { tickWhileScroll(); if (tickAuto) say('Tick lagate hue scroll'); }
        else tickOne();
        return true;
      }
      // "sab tick", "number 3 tick", "bearing tick"
      return tickRows(t.replace(/\b(?:lagao|laga|lagado|lagade)\b/g, ' ').replace(/\s+/g, ' ').trim());
    }

    if (w.includes('scroll') && core.every(x => P_SCROLL.has(x))) {
      const dir = /\b(?:upar|up|top)\b/.test(t) ? -1 : /\b(?:neeche|down|bottom|end)\b/.test(t) ? 1 : lastDir || 1;
      if (/\b(?:sabse|bilkul|top|bottom|end|pura|poora)\b/.test(t)) { stopAuto(); stopTick(); pList().scrollTop = dir < 0 ? 0 : pList().scrollHeight; }
      else if (/\b(?:thoda|thora)\b/.test(t)) { stopAuto(); stopTick(); pList().scrollBy({ top: dir * pList().clientHeight * 0.35, behavior: 'smooth' }); }
      else { const keep = tickAuto; pScroll(dir); if (keep) tickWhileScroll(); }
      return true;
    }

    // physical tab: sirf naam, ya "search / dhundo + naam", ya "naam search karo"
    if (activeNotifTab === 'phys') {
      for (const a of alts.slice(0, 3)) {
        const x = pNorm(a), k = pKey(x), name = personOf(k === null ? x : k);
        if (name) { nameSearch(name); return true; }
      }
    }

    // "search this item", "es item ko search kar"
    const isThis = x => { const k = x.split(' ').filter(y => !P_FILL.has(y)); return k.includes('search') && k.some(y => P_THIS.has(y)) && k.every(y => y === 'search' || y === 'item' || y === 'wala' || P_THIS.has(y)); };
    if (list.some(isThis)) {
      const it = typeof currentItem !== 'undefined' && currentItem;
      if (!it) { say('Pehle item select karo'); return true; }
      if (activeNotifTab === 'bin') {
        if (!it.location) say('Is item ki location nahi hai');
        else tabSearch([String(it.location)]);
      } else tabSearch([String(it.sap).trim()]);
      return true;
    }

    // "search bearing", "find 6205", "new search karo 6205" (keyword pehle)
    const keyed = list.map(pKey).filter(x => x !== null);
    if (keyed.length) {
      const texts = keyed.filter(Boolean);
      if (!texts.length) {
        stopAuto(); stopTick();
        if (pPut('')) say('"search" ke saath naam ya number bolo');
        else say('Is tab me search box nahi hai');
      } else tabSearch(texts);
      return true;
    }
    return false;
  }

  /* ══ list me SAP code ke aakhri ank bolkar select / tick: "43 wala", "tiyalis code tick" ══ */
  // number ke aur roop: 'value:shabd,shabd'
  const HARD = w => w.replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/w/g, 'v').replace(/sh/g, 's').replace(/chh/g, 'ch').replace(/(.)\1+/g, '$1');
  const HKEY = {};
  ('21:ikis,ikees,ekkis|22:baees,bayees|23:teyis,teish|24:chobis,chobees|25:pachhis|26:chabis|27:satais,sataees|28:athais,athaees|29:unatis|31:ikatis,ektis,iktis|32:batis|' +
   '33:tetis,tentis,tetees|34:chautees,chontis,chauntis|35:pentees,pantis|36:chatis|37:sentis,setis|38:artis,adtees|39:unchalis,unatalis|40:chalish|41:ektalis|42:byalis,bealis|' +
   '43:tetalis,tentalis,taitalis,tirtalis,titalis,tiyalis,tiyalish,tirtalish|44:chavalis,chauvalis,chovalis,chaualis,chavalish|45:pantalis,patalis,pentalish|46:chialis,chiyalis|' +
   '47:sentalis,setalis|48:artalis|49:unanchas,unchas|51:ikyaavan,ikkyavan|52:bavan|53:trepan,tirepan|54:chovan,chauvan|56:chapan|57:satavan|58:athavan|59:unsath|61:eksath|' +
   '62:bansath|63:tresath|64:chonsath|65:pensath|67:sarsath,satsath|68:arsath|69:unhatar|71:ikahattar|74:chohattar|75:pichattar|76:chiyattar|77:satahattar|79:unnasi|80:asi|' +
   '82:beyasi|83:terasi|84:chorasi|85:pichasi|91:ikyanbe|92:banbe|93:tiranbe|94:choranve|95:pichanve|97:satanve|99:ninanve,ninyanbe')
    .split('|').forEach(g => { const [n, l] = g.split(':'); l.split(',').forEach(w => (HKEY[HARD(w)] = +n)); });
  Object.keys(BNUM).forEach(w => { if (!(HARD(w) in HKEY)) HKEY[HARD(w)] = BNUM[w]; });

  const CUE = new Set('wala wali wale vala vali vale code kod cod coad koad sap last lost aakhri akhri ending end select selact silect selet tick untick chuno choose chun'.split(' '));
  const CSTRONG = /\b(?:code|kod|cod|coad|koad|sap|select|selact|silect|selet|tick|untick|chuno|choose|chun)\b/;
  const CFILL = new Set('karo kar kardo karde de dena dedo ko ka ki ke is isko iska ise ye yeh item items number no me mein par pe hai ho please plz bhai lagao laga lagado lo le this that the ank digit digits ok okay yes wapas hatao nikalo'.split(' '));

  // "43 wala aur 27 select karo" → { codes: ['43','27'], cue }, warna null
  function codeAsk(text) {
    const s = pNorm(text).replace(/(\d)(?=[a-z])/g, '$1 ').replace(/\b(?:kar|de|kr) (?:do|de)\b/g, ' ')
      .replace(/\b(tick|untick|select|wala|karo|lagao|laga) do\b/g, '$1').replace(/\b(wala|wali) one\b/g, '$1');
    const groups = [[]];
    let cue = false;
    for (const w of s.split(' ').filter(Boolean)) {
      if (/^(?:aur|and|phir|fir)$/.test(w)) { groups.push([]); continue; }
      if (CUE.has(w)) { cue = true; continue; }
      if (CFILL.has(w)) continue;
      if (/^\d+$/.test(w) || w in BNUM || w === 'double' || w === 'triple' || /^(?:hundred|sau|thousand|hazar|hazaar|hajar)$/.test(w)) groups[groups.length - 1].push(w);
      else if (w === 'ti') groups[groups.length - 1].push('3');
      else if (HARD(w) in HKEY) groups[groups.length - 1].push(String(HKEY[HARD(w)]));
      else return null;   // koi aur shabd: ye code wala bol nahi
    }
    const codes = groups.filter(g => g.length).map(g => bolDigits(g));
    return codes.length && codes.every(c => c.length >= 2 && c.length <= 10) ? { codes, cue, strong: CSTRONG.test(s) } : null;
  }
  const sapOf = el => { const e = el.querySelector('.dd-sap, .sa-nsap'); return ((e && e.textContent.match(/\d{4,}/)) || [''])[0]; };

  // main / Gate Pass ki khuli list; true = sambhal liya
  function codePick(alts, inGate) {
    if ((!inGate && isOpen('notifPanel')) || $id('micHelp') || cFind(alts)) return false;
    const rows = Array.from(document.querySelectorAll(inGate ? '.gp-dd .dd-item' : '.dd-item[data-i]'))
      .filter(e => sapOf(e) && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
    if (!rows.length) return false;
    // Gate Pass me akela number qty hota hai, isliye wahan "wala / code / select" zaroori
    const asks = alts.slice(0, 3).map(codeAsk).filter(a => a && a.codes.length === 1 && (a.cue || !inGate || a.codes[0].length >= 5));
    for (const a of asks) {
      const hit = rows.filter(r => sapOf(r).endsWith(a.codes[0]));
      if (hit.length !== 1) continue;
      if (inGate) hit[0].click(); else { remember(); pickItem(+hit[0].dataset.i); }
      return true;
    }
    for (const a of asks) {
      const n = rows.filter(r => sapOf(r).endsWith(a.codes[0])).length;
      if (n > 1) { say(a.codes[0] + ' wale ' + n + ' item hain, ek-do ank aur bolo'); return true; }
    }
    if (asks.length && asks[0].strong) { say(asks[0].codes[0] + ' wala code list me nahi hai'); return true; }
    return false;
  }

  // notification: code wale item par tick / untick
  function codeTick(alts) {
    if (!P_TICKSEL[activeNotifTab]) return false;
    const list = alts.slice(0, 3);
    const asks = list.map(codeAsk).filter(a => a && /\b(?:tick|untick|select|selact|silect|selet|chuno|choose|chun)\b/.test(pNorm(list[0])));
    if (!asks.length) return false;
    const rows = pRows();
    const off = /\b(?:untick|hatao|nikalo)\b/.test(pNorm(list[0]));
    const find = c => rows.filter(r => sapOf(r).endsWith(c));
    const a = asks.find(x => x.codes.every(c => find(c).length === 1)) || asks[0];
    const found = a.codes.map(c => ({ c, m: find(c) }));
    // code na mile to purana tareeka (row number) chale
    if (found.every(x => !x.m.length) && !/\b(?:code|kod|cod|sap)\b/.test(pNorm(list[0]))) return false;
    const msg = [];
    for (const { c, m } of found) {
      if (m.length !== 1) { msg.push(m.length ? c + ' wale ' + m.length + ' item, aur ank bolo' : c + ' nahi mila'); continue; }
      if (pTicked(m[0]) === off) {
        if (!off && pFull()) { msg.push('Max ' + PH_SEND_MAX + ' item'); break; }
        pToggle(m[0]);
      }
      if (!auto) m[0].scrollIntoView({ block: 'nearest' });
      msg.push(c + (off ? ' untick' : ' tick ✓'));
    }
    say(msg.join(', '));
    return true;
  }

  /* ══ code word: "description / material / item ..." → uske baad wala naam search ══ */
  // false karoge to bina code word ke bhi naam search box me bharega (purana tareeka)
  const NEED_KEY = true;
  const DKEY = new RegExp('^(?:(?:ok|okay|bhai|please|plz|zara|ab|accha|search|serch|sarch|find|new|naya|next|add)\\s+)*(?:' +
    // description
    'd[aei]s+[ck]?r[iey]*p[a-z]*|descrip[a-z]*|discrip[a-z]*|discretion|decryption|prescription|desc|the script(?:ion)?|डिस्क्रिप्शन|' +
    // material ("metal" nahi)
    'm[aei]{0,2}t[aei]{0,2}r[aeiy]{0,3}ls?|मटेरियल|मैटेरियल|मटीरियल|' +
    // item
    'items?|itam|itum|item s|iten|aitem|aitam|aytem|eitem|i tem|atom|आइटम|आईटम' +
    ')(?![a-z])\\s*(.*)$');
  const DONLY = /^(?:name|naam|nam|batao|bata|dikhao|save|tick|untick|select|chuno|focus|code|number|no|update|location|stock|search|kya|hai|add|jodo|banao|form|kholo|delete|remove|hatao|clear|wala|wali|karo|kar|do|map|photo|list|cancel|\d{1,2})$/;
  const isCmd = a => !!(match(MAIN, [a]) || match(UI, [a]) || oldCommand([a]));
  // null = code word nahi; [] = sirf code word bola; [naam...] = ye search karo
  function descAsk(alts) {
    if (cFind(alts) || isCmd(alts[0])) return null;   // app ke apne command pehle
    if (!alts.slice(0, 3).some(a => DKEY.test(clean(a)))) return null;
    const rest = alts.map(a => clean(a).match(DKEY)).filter(Boolean).map(m => m[1]
      .replace(/^(?:(?:ka|ke|ki)\s+)?(?:(?:name|naam|nam)(?:\s+|$))?(?:(?:hai|is)\s+)?/, '')
      .replace(/(?:\s+(?:search|serch|sarch))?(?:\s+(?:karo|kar do|kardo|dikhao|dikha do))*$/, '').trim());
    if (rest[0] && rest[0].split(' ').every(w => DONLY.test(w))) return null;   // "item save", "item 3 tick"
    return rest.filter(Boolean);
  }
  // master me kuch mile tabhi box me bharo
  function descText(texts) {
    const t = pick(texts), d = data();
    return t && t.split(' ').some(w => d.rows.some(r => has(r, w))) ? t : '';
  }

  /* ══ staff ke naam: naya naam jodna ho to yahan ek line: [sahi naam, pehla naam, surname] ══ */
  const PEOPLE = [
    ['Ranjeet Choubey', 'ran ?j(?:ee|i|ea)(?:th|t|d)?|रंजीत', 'ch(?:ou|au|o|u|ow)b(?:ey|e|ay|y|ee|i)|चौबे'],
    ['Abhishek Sharma', 'ab(?:h)?i ?s(?:h)?(?:ek|ekh|ake|aik)|अभिषेक', 's(?:h)?ar(?:a)?ma|शर्मा'],
    ['Pawan Satwal', 'pa(?:w|v|b)(?:a|aa)?[nm]|पवन', 'sa+(?:t|th) ?(?:w|v)a+l|सतवाल'],
    ['Bhuwan Tiwari', 'b(?:h)?u ?(?:w|v|b)a+n|भुवन', 't(?:i|e|ee) ?(?:w|v)a+(?:r|d)(?:i|y|ee)|तिवारी'],
    ['Rachit Choudhary', 'ra(?:ch|chh)i(?:th|t|d)|रचित', 'ch(?:ou|au|o|ow)(?:dh|d)(?:a)?(?:r|u?r)(?:y|i|ee)|चौधरी'],
    ['Sompal', 's(?:o|u|a)[mn] ?pa+l|सोमपाल', '']
  ].map(([name, first, last]) => [name, new RegExp('^(?:' + (last ? '(?:' + first + ')(?: ?(?:' + last + '))?|(?:' + last + ')' : first) + ')$')]);
  const bare = t => clean(t).replace(/(?: (?:ji|jee|g|जी))+(?= |$)/g, '').replace(/^(?:(?:shri|sri|mr|mister) )+/, '').replace(/(?: (?:ko|ka|ke|ki))+$/, '').trim();
  // mic thoda galat sune to bhi: awaaz jaisi chaabi + ek-do akshar ka farak
  const nameKey = t => t.replace(/ /g, '').replace(/ph/g, 'f').replace(/chh/g, 'ch').replace(/sh/g, 's').replace(/([tdbgk])h/g, '$1')
    .replace(/[wb]/g, 'v').replace(/ee|ey|ay|y/g, 'i').replace(/oo/g, 'u').replace(/ou|au|ow/g, 'o').replace(/(.)\1+/g, '$1');
  const NKEYS = [];
  PEOPLE.forEach(([name]) => {
    const [a, b] = name.toLowerCase().split(' ');
    [a + (b || ''), a, b].filter(Boolean).forEach(w => NKEYS.push([nameKey(w), name]));
  });
  const personOf = t => {
    const x = bare(t);
    const p = PEOPLE.find(y => y[1].test(x));
    if (p) return p[0];
    if (!/^[a-z]+(?: [a-z]+){0,2}$/.test(x)) return '';
    const k = nameKey(x);
    let top = 9, found = new Set();
    NKEYS.forEach(([n, name]) => {
      const d = dist(k, n), max = n.length >= 10 ? 3 : n.length >= 7 ? 2 : n.length >= 5 ? 1 : 0;
      if (d > max || k[0] !== n[0] || d > top) return;
      if (d < top) { top = d; found = new Set(); }
      found.add(name);
    });
    return found.size === 1 ? [...found][0] : '';   // do naam takrayein to koi nahi
  };
  const ISSUE = /^(?:(?:remark|rimark|note)(?: me)? )?(?:issued?|ishu|ishue|isu|इशू|इश्यू) (?:to|2|two|tu|too|टू) |^(?:remark|rimark|note|रिमार्क)(?: me)? (?:(?:likho|likh do) )?/;

  // stock form: naam bola → "Issue To Naam Ji"
  function issueTo(alts) {
    const SVE = new RegExp(' ' + SAVE_W + '(?: ?' + SAVE_END + ')*$');
    for (const a of alts.slice(0, 5)) {
      let t = clean(a);
      const save = SVE.test(t);
      t = t.replace(SVE, '').replace(/(?: (?:likho|likh do|dalo|daal do|karo|kar do|add karo))+$/, '');
      let name = personOf(t.replace(ISSUE, ''));
      const m = t.match(ISSUE);
      if (!name && m && /(?:to|2|two|tu|too|टू) $/.test(m[0])) name = bare(t.slice(m[0].length)).replace(/\b[a-z]/g, c => c.toUpperCase());   // "issue to Ramesh"
      const box = $id('phRem');
      if (!name || !box) continue;
      const old = box.value, val = 'Issue To ' + name + ' Ji', sn = PH.sn;
      const put = v => { box.value = v; box.dispatchEvent(new Event('input', { bubbles: true })); };
      put(val);
      DRAFT.push({ alive: () => isOpen('phSheet') && PH.sn === sn && box.value === val, back: () => put(old) });
      if (save) savePhys(); else say(val);
      return true;
    }
    return false;
  }

  // khula form ho aur "save" bola → seedha save
  function quickSave(alts) {
    if (!alts.some(a => SAVE_CMD.test(clean(a))) || /^(?:isko|ise) save$/.test(clean(alts[0])) || $id('micHelp') || cFind(alts)) return false;
    if (gpShown()) return false;
    if (isOpen('phSheet')) { DRAFT.length = 0; window.voBall('#phSv', () => savePhys()); return true; }
    const box = $id('updateLocation');
    if (!box || !shown(box) || isOpen('notifPanel') || /Updated/.test($id('updateBtn')?.textContent || '')) return false;
    if (!box.value.trim()) say('Pehle location bolo');
    else { DRAFT.length = 0; window.voBall('#updateBtn', () => updateLocation()); }
    return true;
  }

  // physical list: naam se search (poora naam na mile to aadha)
  function nameSearch(name) {
    stopAuto(); stopTick();
    const q = [name, ...name.split(' ')].find(x => pCount(x) > 0);
    if (!pPut(q || name)) return say('Is tab me search box nahi hai');
    if (q && physFilter !== 'all' && !pRows().length) setPhysFilter('all');
    pList().scrollTop = 0;
    say(q ? name + ': ' + pCount(q) + ' item' : name + ' is list me nahi mila');
  }

  // music command (theme-addon.js ka); sikhaye hue command pehle
  /* ══ ZCAP Upload tab + ZCAP List ke voice command (sikhaye hue command ko pehle mauka) ══ */
  const ZN = { ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, chaar: 4, four: 4, paanch: 5, panch: 5, five: 5, chhe: 6, che: 6, six: 6, saat: 7, seven: 7, aath: 8, eight: 8, nau: 9, nine: 9, das: 10, ten: 10 };
  const zNum = w => (w in ZN ? ZN[w] : +w);
  const ZNUM = '(\\d{1,4}|' + Object.keys(ZN).join('|') + ')';
  const ZV = '(?: (?:karo|kar|kardo|kar do|do|de|de do))?';
  const ZGO = '(?: (?:pe|par|pr|me|mein))?(?: (?:jao|chalo|dikhao|dikha do|dikha|kholo|lagao|karo))?';
  const zText = t => clean(t).replace(/\b(?:z ?cap|zed ?cap|jet ?cap|z ?cab|zee ?cap|j ?cap)\b/g, 'zcap').replace(/\b(?:please|zara|jara)\b ?/g, '').trim();
  const zRe = s => new RegExp('^(?:' + s + ')$');
  const zPaneOn = () => ctxNow() === 'main' && !!document.querySelector('#stx.open [data-ox="zcap"]:not([hidden])');
  function zPane() {
    const x = document.getElementById('stx');
    if (!x) { say('Pehle item search karo'); return false; }
    if (!x.classList.contains('open')) stkTog();
    return true;
  }
  function zFind(v) {
    const box = document.querySelector('#zcModal .zc-find');
    if (!box) return;
    box.value = v; box.dispatchEvent(new Event('input', { bubbles: true }));
    say(v ? 'ZCAP search: ' + v + ' (' + zcShown().length + ')' : 'Search saaf');
  }
  /* number bola ho to wo card, warna select kiya hua ya akela card */
  function zRow(n) {
    const rows = zcShown();
    const r = n ? rows[zNum(n) - 1] : zc.sel.size === 1 ? rows.find(x => zc.sel.has(x.id)) : rows.length === 1 ? rows[0] : null;
    if (!r) say(n ? 'Us number par koi item nahi' : 'Kaunsa item? Jaise "2 number delete" bolo');
    return r;
  }
  function zOne(t) {
    let m;
    const modal = !!document.getElementById('zcModal'), pane = !modal && zPaneOn(), on = modal || pane;
    const is = s => (m = t.match(zRe(s)));
    if (is('(?:others?|adars?)(?: section)?' + ZGO)) { if (modal) zcClose(); zPane(); return true; }
    if (is('zcap(?: upload| section| tab)?' + ZGO)) { if (modal) zcClose(); if (zPane()) oxSet('zcap'); return true; }
    if (is('zcap(?: upload)?(?: pending)? list' + ZGO) || (pane && is('(?:pending )?list' + ZGO))) { zcOpen(); return true; }
    if (is('zcap(?: list)?(?: me| mein)? (?:search|dhundo|dhundho) (.+)') || is('zcap(?: list)?(?: me| mein)? (.+) (?:search|dhundo|dhundho)' + ZV)) { if (!modal) zcOpen(); zFind(m[1]); return true; }
    if (!on) return false;
    if (is('(received|receive|recieve|recive|rece|issue|issued|all)(?: (?:pe|par|me|mein))?(?: (?:jao|chalo|dikhao|karo|lagao|wala|wale))?')) {
      const v = m[1][0] === 'i' ? 'I' : m[1] === 'all' ? 'A' : 'R';
      if (modal) zcSet('view', v); else if (v !== 'A') zcSet('type', v);
      return true;
    }
    if (is('(pending|mailed|uploaded)(?: (?:list|tab|wala|wale))?(?: (?:pe|par|me|mein))?(?: (?:jao|chalo|dikhao|dikha do|kholo))?')) {
      if (!modal) zcOpen();
      zcSet('tab', { p: 'P', m: 'M', u: 'U' }[m[1][0]]);
      return true;
    }
    if (pane) {
      if (is('(?:tag|shift|tag shift)' + ZGO)) { oxSet('tag'); return true; }
      if (is('(?:qty|quantity) ' + ZNUM + '(?: set)?' + ZV) || is(ZNUM + ' (?:set|qty|quantity)' + ZV)) { zc.qty = zNum(m[1]) || 1; zcRefresh(); say('Qty ' + zc.qty); return true; }
      if (is('(?:plus|badhao|qty badhao)')) { zcStep(1); return true; }
      if (is('(?:minus|ghatao|qty kam karo)')) { zcStep(-1); return true; }
      if (is('(?:add(?: (?:to|in|into|2))?(?: zcap)?(?: list)?|list (?:me|mein) (?:add|dalo|daalo|jodo))' + ZV)) { zcAdd(); return true; }
      if (is('(?:location|loc) ?n? ?(?:0 ?){0,3}([147])(?: set)?' + ZV)) { zc.sloc = 'N00' + m[1]; zcRefresh(); say('Location ' + zc.sloc); return true; }
      if (is('(?:val|value|wal|wall)(?: type)? (ref|new|spl|special|def|defective)' + ZV)) { zc.val = { special: 'SPL', defective: 'DEF' }[m[1]] || m[1].toUpperCase(); zcRefresh(); say('Val type ' + zc.val); return true; }
      if (is('remark (.+)')) { zc.rem = m[1].toUpperCase().slice(0, 40); zcRefresh(); return true; }
      return false;
    }
    /* yahan se sirf ZCAP List khuli ho tab */
    if (is('(?:(?:zcap )?(?:list )?(?:band|close)' + ZV + '|wapas(?: jao)?|back)')) { zcClose(); return true; }
    if (is('(?:search )?(?:clear|saaf|hatao|hata do)' + ZV) && (t.startsWith('search') || !t.startsWith('hata'))) { zFind(''); return true; }
    if (is('(?:sab|all|saare|sare) (?:select|tick|chuno)' + ZV)) { zcShown().forEach(r => zc.sel.add(r.id)); zcList(); return true; }
    if (is('(?:sab )?(?:unselect|untick)' + ZV + '|select hatao')) { zc.sel.clear(); zcList(); return true; }
    const nth = '(?:(?:number )?' + ZNUM + '(?: number)?(?: (?:wala|wale|wali))? )?';
    if (is(nth + '(?:select|tick|chuno)' + ZV)) { const r = zRow(m[1]); if (r) zcTog(r.id); return true; }
    if (is(nth + '(?:delete|remove|hatao)' + ZV) || is('(?:delete|remove) (?:number )?' + ZNUM + ZV)) {
      const r = zRow(m[1]);
      if (r && r.st !== 'P') say('Delete sirf Pending me hota hai');
      else if (r) zcDel(r.id);
      return true;
    }
    if (is(nth + 'copy' + ZV) || is('(?:sap )?copy (?:number )?' + ZNUM + ZV)) {
      const r = zRow(m[1]);
      if (r) [...document.querySelectorAll('#zcList .zc-it')].find(e => e.dataset.id === r.id)?.querySelector('.cp')?.click();
      return true;
    }
    if (is('(?:mail|email)(?: (?:bhejo|bhej do))?' + ZV)) { if (zc.tab === 'P') zcMail(); else say('Mail Pending tab se hota hai'); return true; }
    if (is('upload' + ZV)) { if (zc.tab === 'M') zcMove('U'); else say('Upload Mailed tab se hota hai'); return true; }
    if (is('pending (?:karo|kar do|me dalo|me daalo|me bhejo|me move karo)')) { if (zc.tab === 'M') zcMove('P'); else say('Ye Mailed tab se hota hai'); return true; }
    if (is('(?:move|shift)' + ZV)) { if (zc.tab === 'P') zcMail(); else if (zc.tab === 'M') zcMove('U'); else say('Uploaded ke aage move nahi hota'); return true; }
    if (is('(?:excel|download)(?: download)?' + ZV)) { zcDownload(); return true; }
    if (is('status(?: (on|off|chalu|band))?' + ZV)) {
      const b = document.querySelector('#zcModal .zc-ws button');
      if (!m[1] || /^(?:on|chalu)$/.test(m[1]) !== zc.withStatus) b.click();
      return true;
    }
    if (is('(?:search|dhundo|dhundho|find|khojo|date) (.+?)' + ZV) || is('(.+?) (?:search|dhundo|dhundho|find|khojo|dikhao)' + ZV)) {
      zFind(m[1].replace(/^date /, '').replace(/ (?:wala|wale|ka|ki)$/, '').replace(/^(\d\d?) (\d\d?)$/, '$1-$2'));
      return true;
    }
    return false;
  }
  function zcTalk(alts) {
    if (typeof zc === 'undefined' || $id('micHelp')) return false;
    /* "mic band kar": list me search na bane, mic band ho */
    if ($id('zcModal') && MICOFF.test(clean(alts[0]))) { stopMain(); say('Mic band'); return true; }
    const list = alts.slice(0, 5).map(zText);
    /* "delete / move" ke baad haan ya nahi */
    const ask = $id('zcAsk');
    if (ask) {
      if (/^(?:yes|haan|ha|han|ok|okay|confirm|kar do|haan karo|delete karo|move karo)$/.test(list[0])) {
        const b = ask.querySelector('.yes');
        /* share sheet sirf ungli ke tap se khulti hai */
        if (navigator.share && b.textContent.trim() === 'Mail') point(b); else b.click();
      } else if (/^(?:no|nahi|nahin|na|cancel|rehne do|mat karo)$/.test(list[0])) ask.querySelector('.no').click();
      else say('"haan" ya "nahi" bolo');
      return true;
    }
    const modal = !!$id('zcModal'), mine = cFind(alts);
    if (mine && (modal || zPaneOn())) { if (!taught) { cRun(mine); return true; } }
    if (mine) return false;
    if (list.some(zOne)) return true;
    if (!modal || match(MAIN, alts) || match(UI, alts) || STOP.test(list[0])) return false;
    zFind(list[0]);   // list khuli ho to jo bole wahi list me search, peeche wale main search me nahi
    return true;
  }
  let zcOwn = false;   // ZCAP ke button se chalu hua mic, list band hote hi band
  const micLive = () => !!$id('micBtn')?.classList.contains('live');
  window.zcMic = () => {
    if (micLive()) { zcOwn = false; return stopMain(); }
    if (!SR) return toast('Is browser me voice search nahi chalta, Chrome me kholo');
    zcOwn = true;
    stopMain.start();
  };
  // gate pass jaisa: search box chhua ya usme type kiya to mic band
  ['pointerdown', 'keydown', 'input'].forEach(ev => document.addEventListener(ev, e => {
    if (e.isTrusted && !recSteps && e.target.matches?.('#zcModal .zc-find')) stopMain();
  }, true));
  // "Sun raha hoon" aur bole ja rahe shabd ZCAP search box me bhi dikhen
  function zcPaint() {
    const inp = document.querySelector('#zcModal .zc-find');
    if (!inp) {
      if (zcOwn) { zcOwn = false; stopMain(); }
      return;
    }
    let btn = $id('zcMic');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'zcMic';
      btn.setAttribute('aria-label', 'Speak to search');
      btn.innerHTML = MIC;
      btn.addEventListener('click', window.zcMic);
      inp.parentNode.appendChild(btn);
    }
    btn.classList.toggle('live', micLive());
    if (!inp.dataset.hint) inp.dataset.hint = inp.placeholder;
    const main = $id('searchBox');
    const text = micLive() && main && !main.placeholder.startsWith('Search SAP') ? main.placeholder : inp.dataset.hint;
    if (inp.placeholder !== text) inp.placeholder = text;
  }
  const zcWatch = new MutationObserver(zcPaint);
  zcWatch.observe(document.body, { childList: true });
  [['micBtn', 'class'], ['searchBox', 'placeholder']].forEach(([id, a]) => {
    const el = $id(id);
    if (el) zcWatch.observe(el, { attributes: true, attributeFilter: [a] });
  });
  zcPaint();

  // pehle ball ka dance, phir music ke command (sikhaye hue command sabse upar)
  const musicCmd = alts => !cFind(alts) && (!!window.voSize?.(alts) || !!window.voDance?.(alts) || (!!window.siMusicCmd && alts.slice(0, 3).some(a => window.siMusicCmd(a))));

  // ek search box par mic lagao; showList batata hai ki number wali list kahan dikhani hai
  function addMic(box, scan, showList, setup) {
    const btn = document.createElement('button');
    btn.type = 'button';
    setup(btn);
    btn.setAttribute('aria-label', 'Speak to search');
    btn.innerHTML = MIC;
    scan.parentNode.insertBefore(btn, scan);

    const hint = box.placeholder;
    let rec = null, held = null, descTill = 0;
    // scanner jaisa: mic chalu rehta hai, itni der kuch kaam ka na bolo to khud band
    const IDLE_MS = 15000;
    let live = false, locked = false, idle = 0, again = 0, lastSound = 0;
    const type = v => { box.value = v; box.dispatchEvent(new Event('input', { bubbles: true })); };
    const ui = { showList, openOne: type };

    function done() {
      live = false;
      held = null;
      clearTimeout(idle);
      clearTimeout(again);
      btn.classList.remove('live');
      box.placeholder = hint;
    }

    function stop() {
      if (!live) return;
      if (rec) {
        rec.onresult = rec.onerror = rec.onend = null;
        try { rec.abort(); } catch (e) {}
        rec = null;
      }
      done();
    }

    // mic tab tak chalu jab tak khud band na karo
    function arm() {}

    function heard(alts) {
      activeRun = heard;
      if (GATE.hear(alts)) return;
      const fm = window.voFollow && window.voFollow(alts);
      if (fm) { voice(fm); return; }
      if (learnHear(alts, stop)) return;
      if (hearAsk(alts)) return;
      if (musicCmd(alts)) return;
      if (zcTalk(alts)) return;
      if (quickSave(alts)) return;
      if (locTalk(alts)) return;
      if (binTalk(alts)) return;
      if (mapTalk(alts)) return;
      if (formMode(alts)) return;
      if (panelSmart(alts)) return;
      if (codePick(alts)) return;
      if (bareek(alts)) return;
      let desc = descAsk(alts);
      if (!desc && Date.now() < descTill && !cFind(alts) && !isCmd(alts[0]) && !STOP.test(clean(alts[0]))) desc = alts;
      if (desc) return descSearch(desc);
      if (!cFind(alts)) alts = alts.map(soft);   // sikhaye hue command jaise bole waise hi
      if (samjho(alts, heard, true)) return;
      if (uiCommand(alts)) return;
      if (STOP.test(clean(alts[0]))) return stop();
      const cmd = command(alts);
      if (cmd) { held = null; if (runCommand(cmd) === 'unlock') locked = false; return; }
      if ($id('micHelp')) return;
      if (samjho(alts, heard)) return;
      if (sentence(alts)) { held = null; locked = true; arm(); return; }

      

      if (onlyAction(alts)) return say('"' + alts[0] + '" yahan nahi chala');   // search me mat daalo
      const fresh = alts.some(a => a.search(NEXT) >= 0);
      if (fresh) alts = alts.map(a => a.replace(NEXT, ' ').trim()).filter(Boolean);
      const map = document.getElementById('mpBack');
      const mapOpen = !!map && map.classList.contains('open');
      // ek search ho chuki ho (ya map khula ho) to bina "naya" ke naya search nahi
      if (!fresh && !held && (mapOpen || (locked && box.value))) return say('Naya search ke liye "naya" bolo');
      if (fresh) {
        remember();
        locked = false;
        held = null;
        if (mapOpen) closeMap();
        if (!alts.length) { type(''); descTill = Date.now() + 12000; return say('Item ka naam ya number bolo'); }
      }

      const hit = voiceSeries(alts, held);
      held = null;
      if (hit && hit.wait) { arm(); held = { code: hit.wait, at: Date.now() }; return say('Series ' + hit.wait + ', number bolo'); }
      if (hit) { arm(); locked = true; return openSap(hit, ui); }
      if (numberSearch(alts, ui)) { arm(); locked = true; return; }
      // bina code word ke sirf number / part code (jisme ank ho) ya "naya ..." hi search hoga
      if (NEED_KEY && !fresh && !/\d/.test(alts[0] || '')) return say('Naam se dhundne ke liye "item", "material" ya "description" bolo');
      const text = pick(alts);
      if (!text) return;
      type(text);
      locked = text.split(' ').some(t => data().rows.some(r => has(r, t)));
      if (locked) arm();
      say(locked ? 'Suna: ' + alts[0] + (text !== alts[0].toLowerCase() ? ' → ' + text : '') : alts[0] + ' samajh nahi aaya');
    }

    function descSearch(texts) {
      held = null;
      if (!texts.length) { descTill = Date.now() + 12000; return say('Naam bolo'); }
      descTill = 0;
      remember();
      const map = document.getElementById('mpBack');
      if (map && map.classList.contains('open')) closeMap();
      const hit = voiceSeries(texts, null, true);
      if (hit && hit.sap) { locked = true; return openSap(hit, ui); }
      if (numberSearch(texts, ui)) { locked = true; return; }
      const text = descText(texts);
      if (!text) return say(texts[0] + ' master me nahi mila');
      type(text);
      locked = true;
      say('Search: ' + text);
    }

    let netFail = 0, micFail = 0;
    function listen() {
      if (!live || rec) return;
      clearTimeout(again);
      rec = new SR();
      rec.lang = 'en-IN';
      rec.interimResults = true;
      rec.maxAlternatives = 5;
      rec.onresult = ev => {
        const res = ev.results[ev.resultIndex ?? (ev.results.length - 1)];
        if (!res || !res.length) return;
        lastSound = Date.now();
        netFail = 0;
        micFail = 0;
        if (!res.isFinal) { box.placeholder = res[0].transcript; return; }
        const alts = Array.from(res, x => x.transcript.trim()).filter(Boolean);
        // apni hi awaaz mat suno, par haan / nahi ka jawab le lo
        if (window.speechSynthesis && (speechSynthesis.speaking || Date.now() - talkedAt < 1000)) { if (!GATE.answering(alts)) return; speechSynthesis.cancel(); }
        if (alts.length) heard(alts);
      };
      rec.onerror = ev => {
        if (ev.error === 'no-speech' || ev.error === 'aborted') return;   // onend dobara chalu karega
        if (ev.error === 'network' && navigator.onLine && ++netFail <= 3) return;   // thodi der ki dikkat: onend dobara chalu karega
        if (ev.error !== 'not-allowed' && ev.error !== 'service-not-allowed' && ev.error !== 'network' && ++micFail <= 5) return;
        toast(ev.error === 'network' ? 'Internet slow ya band hai, dobara mic dabao' : ev.error === 'not-allowed' || ev.error === 'service-not-allowed' ? 'Mic ki permission do' : 'Mic me dikkat: ' + ev.error);
        stop();
      };
      rec.onend = () => {
        rec = null;
        if (!live) return;
        box.placeholder = hint;
        again = setTimeout(listen, 250);
      };
      try { rec.start(); } catch (e) {
        rec = null;
        if (++micFail <= 5) again = setTimeout(listen, 700);
        else { done(); toast('Mic band ho gaya, dobara dabao'); }
      }
    }

    function start() {
      if (!SR) { toast('Is browser me voice search nahi chalta, Chrome me kholo'); return; }
      box.blur();
      live = true;
      netFail = 0;
      micFail = 0;
      locked = false;       // mic dabane ke baad pehli search bina "naya" ke
      btn.classList.add('live');
      box.placeholder = hint;
      arm();
      listen();
    }

    btn.addEventListener('click', () => (live ? stop() : start()));
    scan.addEventListener('click', () => { if (!recSteps) stop(); });
    let tapOff = 0;
    box.addEventListener('pointerdown', () => { if (recSteps) return; if (live) tapOff = Date.now(); stop(); });
    // abhi chalu tha (ya box par double tap se abhi band hua)
    stop.wasOn = () => live || Date.now() - tapOff < 1500;
    let resume = false;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { resume = live; stop(); }
      else if (resume) start();
    });
    stop.start = () => { if (!live) start(); };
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
  let gpListen = null;   // voice se Gate Pass khule to uska mic chalu
  let gpAdd = null;   // main search se Gate Pass me item + qty daalne ke liye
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
    let noAuto = false, snap = null, on = false, rec = null, quiet = 0, netErr = 0;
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

    /* ── cancel / undo ── */
    const hist = [];      // har badlaav se pehle ki haalat
    let added = [];       // add kiye item, cancel ke liye
    let restoring = false;
    const shot = () => ({
      rows: rows().map(r => ({ sap: r.sap, q: r.q.value, f: r.f.value, t: r.t.value })),
      F: FR.value, T: TO.value, P: (personBox() || {}).value || '', added: added.slice()
    });
    function record() {
      if (restoring) return;
      hist.push(shot());
      if (hist.length > 30) hist.shift();
    }
    const delRow = r => r.el.querySelector('[data-a="d"]').click();

    function addBySap(x) {
      const full = itemMaster;
      const one = full.filter(i => String(i.sap).trim() === x.sap);
      if (!one.length) return;
      FR.value = x.f; TO.value = x.t; pending = null;
      try { itemMaster = one; set(Q, x.sap, 'input'); } finally { itemMaster = full; }
      const hit = DD.querySelector('.dd-item');
      if (hit) hit.click();
    }

    gpListen = () => start();
    gpAdd = (sap, qty) => {
      const full = itemMaster;
      const one = full.filter(i => String(i.sap).trim() === sap);
      if (!one.length) return say(sap + ' master me nahi hai');
      pending = { qty }; noAuto = false;
      try { itemMaster = one; set(Q, sap, 'input'); } finally { itemMaster = full; }
      const hit = DD.querySelector('.dd-item');
      if (hit) hit.click(); else say('Item add nahi hua, list se select karo');
    };

    function undo() {
      const now = JSON.stringify(shot());
      let old = hist.pop();
      while (old && JSON.stringify(old) === now) old = hist.pop();
      if (!old) return say('Undo ke liye kuch nahi hai');
      restoring = true;
      let missed = 0;
      try {
        const want = old.rows.slice();
        const extra = [];
        rows().forEach((r, i) => {
          const k = want.findIndex(x => x && x.sap === r.sap);
          if (k < 0) extra.push(i); else want[k] = null;
        });
        extra.reverse().forEach(i => delRow(rows()[i]));
        want.filter(Boolean).forEach(addBySap);
        const used = new Set();
        old.rows.forEach(x => {
          const i = rows().findIndex((r, k) => !used.has(k) && r.sap === x.sap);
          if (i < 0) { missed++; return; }
          used.add(i);
          [['q', 'input'], ['f', 'change'], ['t', 'change']].forEach(([key, ev]) => {
            const r = rows()[i];
            if (r[key].value !== x[key]) set(r[key], x[key], ev);
          });
        });
        FR.value = old.F; TO.value = old.T;
        const el = personBox();
        if (el && el.value !== old.P) set(el, old.P, 'input');
        added = old.added;
      } finally { restoring = false; }
      pending = last = held = null; waitName = waiting = false;
      set(Q, '', 'input');
      DD.style.display = 'none';
      say(missed ? 'Undo adhura: ' + missed + ' item wapas nahi aaya' : 'Undo ✓');
    }

    // sabse aakhri add hatao; pehle se list me tha to sirf purani qty wapas
    function cancelLast() {
      const stack = added.slice();
      while (stack.length) {
        const a = stack.pop();
        const r = rows().find(x => x.sap === a.sap);
        if (!r) continue;
        record();
        added = stack;
        if (a.base) set(r.q, a.base, 'input'); else delRow(r);
        pending = last = held = null; waiting = false;
        set(Q, '', 'input');
        DD.style.display = 'none';
        return say(a.base ? 'Cancel ✓ qty wapas ' + a.base : 'Cancel ✓ ' + a.sap + ' hata diya');
      }
      say('Cancel karne ke liye koi item nahi hai');
    }

    gp.addEventListener('click', e => { if (e.isTrusted && e.target.closest('.gp-it [data-a="d"]')) record(); }, true);

    // list par tap ho ya mic se click: add se pehle aur baad me
    DD.addEventListener('click', e => {
      if (!e.target.closest('.dd-item')) return;
      record();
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
      if (!restoring) added.push({ sap: r.sap, base: old[i] || 0 });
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
    const ALL = '(?:all|aal|ol|oll|hall|sab|sara|saara|pura|poora|form|from|farm|foram|forum|forn|fom|frm|foarm|phorm|foam|firm|only|onli|list|everything|evrithing)';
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
      s = s.replace(/\b(?:move|muv|mov|send|sand|sent)\b/g, ' ');
      s = s.replace(/\b(?:aik|eik)\b/g, 'ek');          // "ek" sirf qty hai
      s = s.replace(/\b(?:search|serch|sarch|surch)\b(?!\s+(?:a\s+)?(?:new|naya))/g, ' ');
      s = s.replace(NEW, fresh)
        .replace(/\bset\s+(?:karo|kar do|kardo|ho\s*(?:jaye|jaaye|jao|gaya))\b/g, ' ')
        .replace(/\b(?:(?:add|ad|aid)(?:\s+kar(?:o| do)?|\s+kardo)?|ok|okk|oke|okey|okay|haan|yes|done|(?:theek|thik|thick|sahi)(?:\s+hai)?)\b/g, () => { v.add = true; return ' '; })
        .replace(/\b(?:bhej(?:na|o| do)?|kar do|kardo|karo)\b/g, ' ');
      if (v.qty != null || v.from || v.to) s = s.replace(/\b(?:set|ho|jaye|jaaye|jao|location|store|kar|rakho|lagao|bhi|and|hai)\b/g, ' ');
      // location hatne ke baad sirf qty + unit bacha ho ("100 kg C3 me")
      if (v.qty == null && (v.from || v.to)) {
        const q = qtyOf(s.replace(/\b(?:set|ho|jaye|jaaye|jao|location|store|rakho|lagao|bhi|me|mein|se|ko)\b/g, ' '));
        if (q != null && q < 1e9) { v.qty = q; s = ' '; }
      }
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
    const PERSON = /^(?:(?:ok|add)\s+)?(?:(?:(?:person|persan|persen|parson|pearson|prson|pershan|purson|receiver|risiver|reciver)s?(?:\s*(?:ka|ke))?(?:\s*(?:name|nem|neme|naam|nam))?)|(?:name|neme|naam|naame|nam|naem)(?!\s+(?:batao|bata|kya)))(?![a-z])\s*(.*)$/i;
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
      record();
      set(el, name, 'input');
      el.dispatchEvent(new Event('change', { bubbles: true }));
      say('Person: ' + name);
    }

    // form ke saare item hatao (From, To aur naam waise hi rehte hain)
    function clearAll() {
      const total = rows().length;
      record();
      added = [];
      for (let n = total; n > 0 && rows().length; n--) rows()[0].el.querySelector('[data-a="d"]').click();
      pending = last = held = null; waitName = waiting = false;
      set(Q, '', 'input');
      say(total ? 'Form clear ✓' : 'Form pehle se khali hai');
    }

    /* qty: "do", "eek", "qty 5", "1,00,000", "do hazar", "ek lakh" */
    const QW = { ...WORDS, eek: 1, aik: 1, doo: 2, doh: 2, two: 2, to: 2, too: 2, tin: 3, for: 4, cheh: 6, sat: 7,
      gyarah: 11, barah: 12, terah: 13, chaudah: 14, solah: 16, satrah: 17, atharah: 18, unnis: 19, pachaas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90 };
    const MULT = { sau: 100, so: 100, sou: 100, soo: 100, sao: 100, saw: 100, sow: 100, hundred: 100, hundered: 100, hunderd: 100, handred: 100, hundread: 100, hazar: 1000, hazaar: 1000, hajar: 1000, thousand: 1000, lakh: 100000, lac: 100000, lakhs: 100000, crore: 10000000 };
    // qty ke saath bole jane wale unit (mic jo jo sun sakta hai)
    const QUNIT = UNIT + '|kg|kgs|k g|kay ji|kilo|kilos|kilogram|kilograms|kilo gram|gram|grams|gm|gms|ton|tonne|' +
      'ltr|ltrs|liter|liters|litre|litres|ml|mtr|mtrs|meter|meters|metre|metres|feet|foot|ft|inch|' +
      'p c s|pc s|pis|pics|pcses|peas|nas|noss|nus|nons|nosse|pear|pears|peyar|jode|joda|sets|each|ea|sheet|sheets|patta|patte|kejee|kaji|kejis|kgm|kg s|mtrs s|ltr s|nose|noz|no s|unit|units|roll|rolls|bag|bags|box|boxes|drum|drums|packet|packets|pkt|pkts|pair|pairs|jodi|coil|coils|bundle|bundles|dabba|dibba|bori|adad';
    function qtyOf(text) {
      // decimal (2.5) bachana hai, isliye clean() nahi
      const t = text.toLowerCase().replace(/[’']/g, '').replace(/\bk\.\s*g\.?/g, 'kg').replace(/₹/g, ' ').replace(/(\d),(?=\d)/g, '$1').replace(/[?!,\-]+|\.(?!\d)/g, ' ')
        .replace(/(\d)(?=[a-z])/g, '$1 ').replace(/\s+/g, ' ').trim();
      const w = t.replace(/^(?:(?:only|onli|sirf|bas|total|qty|qt|qnty|quantity|quantiti|qwantity|q t y|cutie)\s+(?:(?:is|hai|me|mein|main)\s+)?)+/, '')
        .replace(new RegExp('(?:\\s+(?:' + QUNIT + '|only|onli|sirf|qty|quantity|ka|ki|ke|kar|karo|kardo|do kar|kar do|likho|likh do|dalo|daal do|bhar do|bharo|rakho|hai))+$'), '')
        .split(' ').filter(x => x && x !== 'and' && x !== 'aur');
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
      record();
      // location turant upar wale From/To me bhi dikhe
      [[FR, extra.from], [TO, extra.to]].forEach(([sel, code]) => { if (code) sel.value = optionOf(sel, code) ?? sel.value; });
      // purane item form me hain aur "naya" nahi bola: qty aakhri item me bharo
      if (!listOpen() && !waiting && !pending && extra.qty != null && !(last && findLast()) && rows().length) {
        const all = rows(), i = all.length - 1;
        last = { sap: all[i].sap, i, base: 0 };
      }
      if (listOpen()) { pending = Object.assign(pending || {}, extra); say(extra.qty != null ? 'Qty ' + extra.qty + ' · ab item select karo' : 'Ab item select karo'); }
      else if (last && findLast()) { apply(extra); tell(); }
      else {
        pending = Object.assign(pending || {}, extra);
        if (extra.from) setLoc(FR, extra.from);
        if (extra.to) setLoc(TO, extra.to);
        say(extra.qty != null ? 'Qty ' + extra.qty + ' yaad rakhi, ab item bolo' : 'From ' + FR.value + ' → To ' + TO.value);
      }
    }

    // NEXT (naya / add new ...) upar main search ke saath shared hai
    let waiting = false;   // "naya" bol diya, ab item ka naam aana hai

    const CANCEL = /^(?:(?:ok|last|lest|item|aitem)\s+)*(?:cancel|cancle|cansel|cancil|cancell|cancelled|canceled|kensal|kansal|kainsal|council|counsel|remove|rimove|delete|delet|dilit|delit|hatao|hata do|hata|nikal do|radd)(?:\s+(?:it|eat|eet|id|this|that|last|item|aitem|karo|kar do|kardo|do))*$/;
    const UNDO = /^(?:undo|un do|undu|undoo|andu|ando|and do|anddo|on do|wapas|vapas|wapis|waapas|pehle jaisa|galti ho gayi|galati ho gayi)(?:\s+(?:it|karo|kar do|kardo|lao|le aao|do))*$/;

    /* ── search box ka ✕ cross (main search jaisa) ── */
    let X = gp.querySelector('.gp-x');
    if (!X) {
      const css = document.createElement('style');
      css.textContent =
        '#gpOv .gp-sr button.gp-x{display:none;right:42px;width:26px;height:26px;border-radius:50%;background:var(--surface2);color:var(--muted);font-size:14px}' +
        '#gpOv .gp-sr button.gp-mic~button.gp-x{right:76px}' +
        '#gpOv .gp-sr input:not(:placeholder-shown)~button.gp-x{display:flex}' +
        '#gpOv .gp-sr input:not(:placeholder-shown){padding-right:108px!important}';
      document.head.appendChild(css);
      X = document.createElement('button');
      X.type = 'button';
      X.className = 'gp-x';
      X.textContent = '✕';
      X.setAttribute('aria-label', 'Clear search');
      SC.after(X);      // scan ke baad, taaki pehla button scan hi rahe
      X.addEventListener('mousedown', e => e.preventDefault());
      X.addEventListener('click', () => { set(Q, '', 'input'); Q.focus(); });
    }
    X.addEventListener('click', () => { pending = held = null; waiting = false; });

    // "ok / select / yahi wala" bolne ke tareeke
    const PICKW = /^(?:ok|okay|oke|okey|okk|okke|okka|o|kay|hokey|yes|haan|done|select|selct|selet|selat|slect|silect|selekt|silekt|celect|selec|selected|salect|sellect|selects|choose|chuno|chun|yahi|yehi)$/;
    const PICKF = /^(?:k|kar|karo|kardo|karde|kare|car|kr|karlo|do|de|dedo|lo|le|it|this|that|item|items|aitem|wala|wali|isko|ise|is|ye|yeh|ko|hai|please|add|one|bhai)$/;
    const isPick = t => {
      const w = clean(t).split(' ');
      return w.some(x => PICKW.test(x)) && w.every(x => PICKW.test(x) || PICKF.test(x));
    };

    let descTill = 0;
    function descSearch(texts) {
      held = null;
      if (!texts.length) { descTill = Date.now() + 12000; waiting = true; set(Q, '', 'input'); return say('Naam bolo'); }
      descTill = 0;
      // saath me boli qty / From / To bhi lagegi
      const all = texts.map(asLocation).map(parse);
      const weight = v => (v.qty != null) + !!v.from + !!v.to;
      const v = all.reduce((a, b) => (weight(b) > weight(a) ? b : a));
      const extra = {};
      if (v.qty != null) extra.qty = v.qty;
      if (v.from) extra.from = v.from;
      if (v.to) extra.to = v.to;
      const names = all.map(x => x.item).filter(Boolean);
      if (!names.length) { if (weight(v)) setExtra(extra); return; }
      waiting = true;
      search(() => {
        const hit = voiceSeries(names, null, true);
        if (hit && hit.sap) return openSap(hit, ui);
        if (numberSearch(names, ui)) return;
        const t = descText(names);
        if (t) { set(Q, t, 'input'); say('Search: ' + t); }
        else say(names[0] + ' master me nahi mila');
      }, extra);
      waiting = false;   // agli unchahi baat search me na bhare
    }

    function handle(alts) {
      if (GATE.hear(alts)) return;
      if (MICOFF.test(clean(alts[0]))) backToMain = false;
      if (learnHear(alts, stop)) return;
      const mine = !taught && cFind(alts);
      if (mine) { activeRun = handle; return cRun(mine); }
      if (hearAsk(alts)) return;
      if (musicCmd(alts)) return;
      if (formMode(alts)) return;
      if (codePick(alts, true)) return;
      if (bareek(alts)) return;
      let desc = descAsk(alts);
      if (!desc && Date.now() < descTill && !cFind(alts) && !isCmd(alts[0]) && !STOP.test(clean(alts[0]))) desc = alts;
      if (desc) return descSearch(desc);
      // select / ok: soft() se PEHLE, warna "ok karo" ka "ok" hat jata hai
      if (alts.some(isPick)) {
        const list = listOpen() ? results() : [];
        if (list.length === 1) return list[0].click();
        if (list.length > 1) return say(list.length + ' item hain, pehla ya dusra bolo');
      }
      alts = alts.map(soft);
      if (samjho(alts, handle, true)) return;
      if (uiCommand(alts)) return;
      if (alts.some(isClear)) return clearAll();
      const said = alts.slice(0, 3).map(clean);
      if (said.some(t => UNDO.test(t))) return undo();
      if (said.some(t => CANCEL.test(t))) return cancelLast();
      const person = alts.map(a => a.trim().match(PERSON)).find(Boolean);
      if (person) return setPerson(person[1]);
      if (STOP.test(clean(alts[0]))) { backToMain = false; return stop(); }
      if (waitName) return setPerson(alts[0]);
      if (samjho(alts, handle)) return;

      if (onlyAction(alts)) return say('"' + alts[0] + '" yahan nahi chala');   // search me mat daalo
      const fresh = alts.some(a => a.search(NEXT) >= 0);
      if (fresh) {
        alts = alts.map(a => a.replace(NEXT, ' ').replace(/^\s*(?:items?|aitem)\b/i, ' ').trim()).filter(Boolean);
        waiting = true; pending = last = held = null;
        set(Q, '', 'input');
        if (!alts.length) return say('Item ka naam ya number bolo');
      }
      // "naya" bol chuke ho to agla bol naam hi hai
      const named = fresh || waiting;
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
      if (v.pos >= 0 && listOpen()) { if (weight(v)) setExtra(extra); return choose(v.pos); }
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
        if (NEED_KEY && !named && !/\d/.test(alts[0] || '')) return say('Naam se dhundne ke liye "item", "material" ya "description" bolo');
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
        const res = ev.results[ev.resultIndex ?? (ev.results.length - 1)];
        if (!res || !res.length) return;
        if (!res.isFinal) { Q.placeholder = res[0].transcript; return; }
        quiet = 0;
        netErr = 0;
        Q.placeholder = hint;
        const alts = Array.from(res, x => x.transcript.trim()).filter(Boolean);
        // apni hi awaaz mat suno, par haan / nahi ka jawab le lo
        if (window.speechSynthesis && (speechSynthesis.speaking || Date.now() - talkedAt < 1000)) { if (!GATE.answering(alts)) return; speechSynthesis.cancel(); }
        if (alts.length) handle(alts);
      };
      rec.onerror = ev => {
        if (ev.error === 'no-speech') { if (++quiet >= 8) { stop(); say('Mic band ho gaya'); } return; }
        if (ev.error === 'aborted') return;
        if (ev.error === 'network' && navigator.onLine && ++netErr <= 3) return;   // onend dobara chalu karega
        stop();
        toast(ev.error === 'network' ? 'Internet slow ya band hai, dobara mic dabao' : ev.error === 'not-allowed' || ev.error === 'service-not-allowed' ? 'Mic ki permission do' : 'Mic me dikkat: ' + ev.error);
      };
      rec.onend = () => { rec = null; if (on) setTimeout(() => { if (on && !rec) listen(); }, 250); };
      try { rec.start(); } catch (e) { stop(); }
    }

    function start() {
      if (on || !SR) return;
      stopMain();
      Q.blur();
      on = true; quiet = 0; netErr = 0;
      btn.classList.add('live');
      Q.placeholder = hint;
      listen();
    }
    btn.addEventListener('click', () => {
      if (on) { backToMain = false; return stop(); }
      if (!SR) return toast('Is browser me voice search nahi chalta, Chrome me kholo');
      start();
    });
    // search box ya scan chhua to mic band
    let timer = 0, resume = false;
    const off = () => { clearTimeout(timer); resume = false; stop(); };
    const touchOff = () => { if (!recSteps) off(); };
    gpStart = start; gpOff = off;
    SC.addEventListener('click', touchOff);
    Q.addEventListener('pointerdown', touchOff);
    Q.addEventListener('keydown', touchOff);
    Q.addEventListener('input', e => { if (e.isTrusted) pending = null; });   // haath se likha to purani baat bhool jao
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { resume = on; stop(); }
      else if (resume && gp.classList.contains('show')) start();
    });
    document.addEventListener('pointerdown', e => {
      if (!e.target.closest('.gp-dd,.gp-sr')) DD.style.display = 'none';
    });
    // gate pass khulte hi mic chalu, band hote hi mic band
    let open = false, backToMain = false;
    // auto mic sirf mobile me aur setting on ho tab; warna mic button dabane se
    function sync() {
      const now = gp.classList.contains('show');
      if (now) { requestAnimationFrame(alignMic); setTimeout(alignMic, 350); }
      if (now === open) return;
      open = now;
      if (!now) { hist.length = 0; added = []; }
      if (open) { backToMain = !!(stopMain.wasOn && stopMain.wasOn()); stopMain(); if (recSteps || (MOBILE && autoOn('gp'))) timer = setTimeout(start, 400); }
      else { off(); pending = last = held = null; waitName = waiting = false; DD.style.display = 'none';
        // main search ka mic pehle chalu tha to wapas chalu
        if (backToMain) setTimeout(() => { if (!gp.classList.contains('show') && !document.hidden) stopMain.start(); }, 400);
        backToMain = false;
      }
    }
    new MutationObserver(sync).observe(gp, { attributes: true, attributeFilter: ['class'] });
    sync();
  }
})();
/* ═══ VOICE ORB: mic chalu ho to ball dikhe, bolne par react kare ═══ */
(function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;
  const css = document.createElement('style');
  css.textContent = `
#voOrb,#voDrop{position:fixed;display:none;z-index:2147483000}
#voOrb{width:104px;height:104px;border-radius:50%;touch-action:none;cursor:grab;filter:drop-shadow(0 0 18px #26a9ff88);scale:var(--s,1);transition:scale .15s}
#voOrb:before,#voOrb:after{content:"";position:absolute;inset:-12px;border:2px solid #258dff55;border-radius:50%;animation:voP 2s infinite}
#voOrb:after{inset:-22px;animation-delay:.7s;opacity:.6}
#voOrb i{position:absolute;inset:7px;border-radius:50%;overflow:hidden;border:2px solid #91dcff99;background:radial-gradient(circle at 50% 55%,#e8ffff 0 3%,transparent 14%),radial-gradient(ellipse at 62% 28%,#fa4b9d 0 18%,transparent 48%),radial-gradient(ellipse at 28% 70%,#1c9bff 0 20%,transparent 55%),radial-gradient(ellipse at 80% 75%,#4affc2 0 12%,transparent 48%),#162d68;box-shadow:inset 0 0 15px #d6faffaa,0 0 20px #299dff66}
#voOrb i:before,#voOrb i:after{content:"";position:absolute;width:120%;height:45%;left:-10%;top:28%;border-radius:50%;border:8px solid #8df4ff99;transform:rotate(-28deg);filter:blur(2px);animation:voW 2.8s ease-in-out infinite}
#voOrb i:after{border-color:#ff83d5aa;transform:rotate(55deg);animation-delay:-1.2s}
#voOrb.talk{filter:drop-shadow(0 0 30px #ff6fcf)}
#voOrb.talk:before,#voOrb.talk:after{animation-duration:.6s;border-color:#ff83d5aa}
#voOrb.talk i:before,#voOrb.talk i:after{animation-duration:.55s}
#voOrb b{position:absolute;inset:-3px;border-radius:50%;background:conic-gradient(#4affc2,#258dff,#a56bff,#fa4b9d,#4affc2);-webkit-mask:radial-gradient(farthest-side,#0000 calc(100% - 4px),#000 calc(100% - 3px));mask:radial-gradient(farthest-side,#0000 calc(100% - 4px),#000 calc(100% - 3px));animation:voR 3s linear infinite}
#voOrb.talk b{animation-duration:.8s}
#voOrb.in{opacity:.55;scale:.7}
#voDrop{left:50%;translate:-50% 0;bottom:calc(28px + env(safe-area-inset-bottom));width:64px;height:64px;border-radius:50%;align-items:center;justify-content:center;color:#fff;background:linear-gradient(135deg,#7c5cff,#ec4899);border:2px solid #ffffffcc;box-shadow:0 0 0 7px #a56bff33,0 8px 26px #ec489966;transition:scale .18s,background .18s;animation:voIn .22s ease-out}
#voDrop.hot{background:linear-gradient(135deg,#ff8a3d,#ef3b5d);border-color:#fff;scale:1.25;box-shadow:0 0 0 10px #e5484d33,0 8px 28px #0007}
#voOrb.dance{animation:var(--dn,voDance) var(--dt,.9s) ease-in-out infinite}
#voOrb.dance i{animation:voR 1.1s linear infinite}
.vo-note{position:fixed;z-index:2147482999;pointer-events:none;font-size:26px;animation:voNote 1.2s ease-out forwards}
@keyframes voDance{0%,100%{translate:0 0;rotate:-18deg}25%{translate:0 -22px;rotate:0deg}50%{translate:0 0;rotate:18deg}75%{translate:0 -22px;rotate:0deg}}
@keyframes voSway{0%,100%{translate:-16px 0;rotate:-28deg}50%{translate:16px 0;rotate:28deg}}
@keyframes voSpin{from{rotate:0deg}to{rotate:360deg}}
@keyframes voShake{0%,100%{translate:0 0;rotate:0deg}20%{translate:-12px -8px;rotate:-14deg}40%{translate:11px 6px;rotate:12deg}60%{translate:-9px 9px;rotate:-9deg}80%{translate:12px -7px;rotate:14deg}}
@keyframes voPulse{0%,100%{transform:scale(.85)}50%{transform:scale(1.3)}}
@keyframes voFlip{0%{transform:perspective(500px) rotateY(0)}100%{transform:perspective(500px) rotateY(360deg)}}
@keyframes voNote{to{opacity:0;translate:0 -70px;rotate:25deg}}
#voOrb.go{transition:left .5s cubic-bezier(.3,1.2,.5,1),top .5s cubic-bezier(.3,1.2,.5,1),scale .15s}
@keyframes voR{to{rotate:360deg}}
@keyframes voIn{from{opacity:0;transform:translateY(40px)}}
@keyframes voP{0%,100%{transform:scale(.95);opacity:.4}50%{transform:scale(1.08);opacity:1}}
@keyframes voW{0%,100%{translate:-8px 4px;rotate:-8deg}50%{translate:8px -5px;rotate:9deg}}`;
  document.head.appendChild(css);
  const make = (id, html) => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; document.body.appendChild(d); return d; };
  const orb = make('voOrb', '<b></b><i></i>'), drop = make('voDrop', '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>');
  const liveBtn = () => document.querySelector('.gp-mic.live') || document.querySelector('#zcMic.live') || document.querySelector('#micBtn.live');
  let x = null, y = null, drag = null, calm = 0;

  function place() {
    const px = Math.max(4, Math.min(innerWidth - (orb.offsetWidth || 104) - 4, x ?? innerWidth - (orb.offsetWidth || 104) - 22));
    const py = Math.max(8, Math.min(innerHeight - (orb.offsetHeight || 104) - 36, y ?? innerHeight - 320));
    orb.style.left = px + 'px'; orb.style.top = py + 'px';
  }
  function sync() {
    const on = !!liveBtn();
    if (on === (orb.style.display === 'block')) return;
    orb.style.display = on ? 'block' : 'none';
    drop.style.display = 'none';
    drag = null;
    if (on) place(); else { stopDance(); rest(); }
  }
  function rest() { clearTimeout(calm); orb.classList.remove('talk'); orb.style.setProperty('--s', 1); }
  function react(size) {
    orb.classList.add('talk');
    orb.style.setProperty('--s', size);
    clearTimeout(calm);
    calm = setTimeout(rest, 1200);
  }

  /* ── bolkar ball hatana (spelling thodi idhar-udhar chalegi) ── */
  const DIR = { r: /^(right|rite|raight|wright|rait|daye|dayen|daayen|dahine|dahini)$/, l: /^(left|lept|lift|laft|baye|bayen|baayen|bayi)$/,
    b: /^(bottom|botom|bottam|buttom|down|niche|neeche|nichay|niche)$/, t: /^(top|tap|upar|uper|oopar|up)$/, c: /^(center|centre|senter|middle|midle|beech|bich|bichme)$/ };
  const KEY = /^(ball|boll|bol|baal|orb|gend|corner|korner|cornar|conner|kona|kone|move|muv|moov|mov|shift|sift|hato|hatja|hat|go)$/;
  const FILL = /^(to|the|a|ja|jao|jaa|chalo|chal|karo|kar|do|de|ko|ka|ki|ke|me|mein|par|pe|side|sid|taraf|yahan|yaha|yha|idhar|se|here|from|current|location|lokeshan|dusri|doosri|dusre|another|other|jagah|jaga|please|plz|wala)$/;
  let spot = 0;
  /* ── ball follow: bole hue command wale button par ball jaakar kaam kare (default band) ── */
  let follow = false, back = 0;
  const FOLLOW = /^(?:(?:ok|okay|bhai|please|plz|ab|अब|भाई) )*(?:(?:ball|boll|bol|bal|baal|bool|gend|बॉल|बाल|बोल|गेंद) (?:(?:kaa?m|काम)(?: ?(?:karo|karoo|kar|kr|kro|kardo|krdo|kijiye|do|करो|कर|दो|कीजिए))?(?: (?:pe|par) lago)?|(?:follow|folow|folo|falo|phalo|fallow|फॉलो|फालो|फोलो) (?:on|aan|chalu|chaalu|chaloo|shuru|ऑन|चालू|शुरू)(?: ?(?:karo|karoo|kar|kr|kro|kardo|krdo|kijiye|do|करो|कर|दो|कीजिए))?)|(?:follow|folow|folo|falo|phalo|fallow|फॉलो|फालो|फोलो) (?:on|aan|chalu|chaalu|chaloo|shuru|ऑन|चालू|शुरू)(?: ?(?:karo|karoo|kar|kr|kro|kardo|krdo|kijiye|do|करो|कर|दो|कीजिए))?)$/;
  const UNFOLLOW = /^(?:(?:ok|okay|bhai|please|plz|ab|अब|भाई) )*(?:(?:ball|boll|bol|bal|baal|bool|gend|बॉल|बाल|बोल|गेंद) (?:aa?raa?m|आराम)(?: ?(?:karo|karoo|kar|kr|kro|kardo|krdo|kijiye|do|करो|कर|दो|कीजिए))?|(?:(?:ball|boll|bol|bal|baal|bool|gend|बॉल|बाल|बोल|गेंद) )?(?:follow|folow|folo|falo|phalo|fallow|फॉलो|फालो|फोलो) (?:off|of|band|bandh|ऑफ|बंद|बन्द)(?: ?(?:karo|karoo|kar|kr|kro|kardo|krdo|kijiye|do|करो|कर|दो|कीजिए))?)$/;
  window.voFollow = alts => {
    const list = alts.slice(0, 3).map(a => a.toLowerCase().replace(/[.?!,।]+/g, ' ').replace(/\s+/g, ' ').trim());
    const on = list.some(t => FOLLOW.test(t));
    if (!on && !list.some(t => UNFOLLOW.test(t))) return false;
    follow = on;
    return on ? 'Ball ab kaam karegi' : 'Ball aaram karegi';
  };
  function fly(el) {
    if (!follow || !el || orb.style.display !== 'block' || document.documentElement.dataset.orb === '0') return false;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    orb.style.transition = 'left .4s ease, top .4s ease';
    orb.style.zIndex = 2147483646;
    orb.style.pointerEvents = 'none';
    orb.style.left = (r.left + r.width / 2 - orb.offsetWidth / 2) + 'px';
    orb.style.top = (r.top + r.height / 2 - orb.offsetHeight / 2) + 'px';
    react(1.25);
    clearTimeout(back);
    back = setTimeout(() => {
      orb.style.zIndex = orb.style.pointerEvents = '';
      place();
      back = setTimeout(() => { orb.style.transition = ''; }, 450);
    }, 1100);
    return true;
  }
  window.voBall = (sel, fn) => { if (fly(document.querySelector(sel))) setTimeout(fn, 420); else fn(); };
  // code se hone wale click (awaaz ke 8 sec ke andar) par bhi ball wahan jaye; haath ke tap par nahi
  window.addEventListener('click', e => {
    if (!e.isTrusted && Date.now() - (window.voHeardAt || 0) < 8000 && e.target.closest) fly(e.target.closest('button,[role="button"],.chip'));
  }, true);
  window.voMove = alts => {
    if (orb.style.display !== 'block') return false;
    for (const a of alts.slice(0, 3)) {
      const words = a.toLowerCase().replace(/[^a-z ]+/g, ' ').split(' ').filter(Boolean);
      if (!words.some(w => KEY.test(w))) continue;
      const dirs = [];
      let other = false;
      words.forEach(w => {
        const d = Object.keys(DIR).find(k => DIR[k].test(w));
        if (d) dirs.push(d); else if (!KEY.test(w) && !FILL.test(w)) other = true;
      });
      if (other || (!dirs.length && !words.some(w => /^(move|muv|moov|mov|shift|sift|hato|hatja|hat)$/.test(w)))) continue;
      const L = 4, R = 9999, T = 70, B = 9999;
      if (!dirs.length) [x, y] = [[L, T], [R, T], [L, B], [R, B]][spot++ % 4];
      else if (dirs.includes('c')) { x = innerWidth / 2 - 52; y = innerHeight / 2 - 52; }
      else {
        if (dirs.includes('r')) x = R;
        if (dirs.includes('l')) x = L;
        if (dirs.includes('t')) y = T;
        if (dirs.includes('b')) y = B;
      }
      orb.classList.add('go');
      place();
      setTimeout(() => orb.classList.remove('go'), 550);
      return true;
    }
    return false;
  };

  /* ── dance: ball poori screen par naache ── */
  const words_ = x => new Set(x.split(' '));
  const D_DANCE = words_('dance dans danse dense daans daance dence dhans dains dens dancing dansing dancer dances naach naache naacho naachna nach nache nacho nachna nachle naachle nachiye naachiye thumka thumke thumaka डांस डान्स डाँस डैंस डेंस डान्श डांसिंग नाच नाचो नाचे नाचना नाचिए नाचिये नाचले ठुमका ठुमके');
  const D_MUSIC = words_('music musik gaana gana gaane gane song songs sangeet dhun म्यूजिक म्यूज़िक म्युजिक म्युज़िक गाना गाने गीत सॉन्ग सांग संगीत धुन');
  const D_STOP = words_('band bandh stop off roko rok rokdo ruk ruko rukja rukjao mat bas बंद बन्द स्टॉप स्टाप ऑफ रोक रोको रुक रुको रुकजा रुकजाओ मत बस');
  const D_FILL = words_('mic mik mike maik myk my ball bal baal boll bol bowl orb gend kar karo karu kr kro car kare karen karein karke karkar kardo krdo karde karna kariye kijiye do de dena dikha dikhao dikhaao dikhaiye dikhado ja jao jaa ho hoja hojao lagao laga lagake lagaake lagakar lagado ab abhi bhai yaar please plz pls zara jara thoda to too a an the me mein par pe wala wali with vith on an and end aur or ke ki ko saath sath sat chalu chaalu shuru suru start chalao chalaao chalake chalaake chalakar chala chalado bajao bajaao bajake bajaake bajakar baja bajado play माइक मइक बॉल बाल बोल गेंद कर करो करें करके करना करिए कीजिए दो दे देना दिखा दिखाओ दिखाइए जा जाओ हो लगाओ लगा लगाकर अब अभी भाई यार प्लीज प्लीज़ जरा ज़रा थोड़ा तो में पर पे वाला वाली विद ऑन एंड और के की को साथ चालू शुरू स्टार्ट चलाओ चलाकर चला बजाओ बजाकर बजा प्ले');
  // mic ke galat / alag spelling → wahi shabd jo music wali file samajhti hai
  const D_SAME = {};
  [['music', 'myujik myuzik myusic muzik muzic mujik musick musiq musics मयूजिक म्युजिक म्युज़िक'], ['gaana', 'gaanaa ganaa gano गीत'], ['song', 'sonng सॉन्ग सांग'],
    ['chalu', 'chaalu chaloo'], ['bajao', 'bajaao bajaw'], ['chalao', 'chalaao chalaw'], ['band', 'bandh bnd bund बन्द'],
    ['badlo', 'badlao badaldo badaldena badal बदल बदलें बदलिए बदलदो'], ['change', 'chenj chainj cheng chanj चेंज'], ['next', 'nekst nex नेक्स्ट'],
    ['volume', 'volum valume volyum walyum वोल्यूम वाल्यूम'], ['badhao', 'badao badhaao barhao']
  ].forEach(([to, list]) => list.split(' ').forEach(w => { D_SAME[w] = to; }));
  const clean_ = a => a.toLowerCase().replace(/[.?!,।'’"-]/g, ' ').replace(/(dance|डांस)(?=kar|कर)/g, '$1 ').replace(/(mic|ball)(?=dance)/g, '$1 ').split(/\s+/).filter(Boolean);
  let raf = 0, myMusic = false;
  function musicOff() {
    try { return (JSON.parse(localStorage.getItem('siTheme')) || {}).mu; } catch (e) { return undefined; }
  }
  /* ── har music ka apna dance: [raasta, chaal, raftaar, taal (sec), nishaan] ── */
  const sin = Math.sin, cos = Math.cos, tri = t => Math.abs((t / Math.PI) % 2 - 1) * 2 - 1;
  const PATH = {   // jawab -1 se 1 ke beech: [daaye-baaye, upar-neeche]
    free: t => [sin(t * 1.7), sin(t * 2.3 + 1)],
    circle: t => [cos(t * 1.5), sin(t * 1.5)],
    eight: t => [sin(t * 1.2), sin(t * 2.4)],
    bounce: t => [tri(t * .9), 1 - 2 * Math.abs(sin(t * 2.6))],
    zigzag: t => [tri(t * 2.6), tri(t * .55)],
    wave: t => [tri(t * .8), sin(t * 4) * .45]
  };
  const D_STYLE = [
    ['circle', 'voSway', .5, 2.4, '🕉️ ✨'],    // Shanti
    ['eight', 'voSway', .8, 1.6, '🪈 🎵'],     // Bansuri
    ['wave', 'voDance', .7, 1.3, '🎹 🎶'],     // Piano
    ['zigzag', 'voDance', .9, .7, '🎶 ✨'],    // Santoor
    ['wave', 'voSway', .6, 1.4, '🎧 🎵'],      // Lofi
    ['bounce', 'voShake', .8, .8, '🌧️ 💧'],    // Baarish
    ['eight', 'voSpin', 1.1, 1.1, '🪕 ✨'],    // Sitar
    ['circle', 'voFlip', .8, 1.8, '🎼 🎵'],    // Harp
    ['free', 'voPulse', .6, 1.6, '🔔 ✨'],     // Ghanti
    ['bounce', 'voSway', .7, 1.2, '🧸 🎈'],    // Jhula
    ['bounce', 'voShake', 1.5, .44, '🥁 💥'],  // Tabla
    ['eight', 'voPulse', .6, 2, '🌙 ⭐'],      // Yaman
    ['circle', 'voPulse', .5, 2.4, '🌅 ✨'],   // Bhairav
    ['zigzag', 'voFlip', 1.2, .5, '🪵 💃'],    // Marimba
    ['wave', 'voSway', .4, 3, '🌊 🐚'],        // Samundar
    ['free', 'voShake', 1.3, .6, '🐦 🪶'],     // Chidiya
    ['circle', 'voSpin', .7, 1.6, '🪷 ✨'],    // Veena
    ['free', 'voFlip', 1, 1, '💧 🎶']          // Jaltarang
  ];
  const D_PLAIN = ['free', 'voDance', 1, .9, '🎵 🎶 ✨ 💃 🕺'];
  // abhi kaunsa music chal raha hai (-1 = band)
  function trackNow() {
    const mu = musicOff(), d = new Date();
    if (mu === 'auto') return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) % D_STYLE.length;
    return D_STYLE[mu] ? +mu : -1;
  }
  function startDance(withMusic) {
    if (withMusic && window.siMusicCmd && trackNow() < 0) { window.siMusicCmd('music chalu'); myMusic = true; }
    if (raf) return;
    let track = null, style = D_PLAIN, from = null, t0 = 0, noteAt = 0, seen = 0;
    drag = null; drop.style.display = 'none';
    orb.classList.remove('go', 'in');
    orb.classList.add('dance');
    const step = now => {
      // music badla to dance bhi badle
      if (now - seen > 250) {
        seen = now;
        const k = trackNow();
        if (k !== track) {
          track = k; style = D_STYLE[k] || D_PLAIN;
          from = orb.getBoundingClientRect(); t0 = now;
          orb.style.setProperty('--dn', style[1]);
          orb.style.setProperty('--dt', style[3] + 's');
        }
      }
      const ms = Math.max(0, now - t0), k = Math.min(1, ms / 700);   // 0.7 sec me purani jagah se naye raaste par
      const [ux, uy] = PATH[style[0]](ms / 1000 * style[2]);
      const tx = 4 + Math.max(0, innerWidth - 112) * (.5 + .5 * ux);
      const ty = 30 + Math.max(0, innerHeight - 142) * (.5 + .5 * uy);
      const px = from.left + (tx - from.left) * k, py = from.top + (ty - from.top) * k;
      orb.style.left = px + 'px'; orb.style.top = py + 'px';
      if (now - noteAt > 220) {
        noteAt = now;
        const marks = style[4].split(' '), n = document.createElement('span');
        n.className = 'vo-note';
        n.textContent = marks[Math.floor(Math.random() * marks.length)];
        n.style.left = px + 35 + 'px'; n.style.top = py + 35 + 'px';
        document.body.appendChild(n);
        setTimeout(() => n.remove(), 1200);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  function stopDance() {
    if (raf) {
      cancelAnimationFrame(raf); raf = 0;
      orb.classList.remove('dance');
      place();
    }
    // music dance ne chalaya tha to band bhi wahi kare
    if (myMusic) { myMusic = false; window.siMusicCmd?.('music band'); }
  }
  window.voDance = alts => {
    if (orb.style.display !== 'block') return false;
    for (const a of alts.slice(0, 5)) {
      const said = clean_(a), words = said.map(w => D_SAME[w] || w);
      if (!words.length) continue;
      const dance = words.some(w => D_DANCE.has(w)), music = words.some(w => D_MUSIC.has(w)), halt = words.some(w => D_STOP.has(w));
      // koi anjaan shabd ho to dance command nahi (item search na ruke)
      if (words.every(w => D_DANCE.has(w) || D_MUSIC.has(w) || D_STOP.has(w) || D_FILL.has(w))) {
        if (halt && (dance || (raf && !music))) {
          stopDance();
          if (music) window.siMusicCmd?.('music band');
          return true;
        }
        if (dance && !halt) { startDance(music); return true; }
      }
      // music command alag spelling me bola ho to seedha karke bhejo
      if (words.join(' ') !== said.join(' ') && window.siMusicCmd?.(words.join(' '))) return true;
    }
    return false;
  };

  /* ── ball ka size bolkar: "size badhao / ghatao", phir sirf "aur", "more", "kam" ── */
  const noNukta = t => t.normalize('NFD').replace(/\u093c/g, '');
  const sizeSet = x => new Set(noNukta(x).split(' '));
  const Z_SIZE = sizeSet('size sizes siz saiz sais syze sise sieze seize cize sij saaij akar aakar साइज साईज सइज साइस आकार');
  const Z_BALL = sizeSet('ball boll bol bal baal bool orb gend बॉल बाल बोल गेंद');
  const Z_UP = sizeSet('increase increased increasing increse incrase incrase inkrease encrease badhao badhaao badhav badhado badha badhaiye badhayen badhaye badhana badao badaao badado vadhao bdhao barhao barao bada bara badi big bigger large larger इंक्रीज बढाओ बढा बढाइए बढाएं बढाना बडा बडी');
  const Z_DOWN = sizeSet('decrease decreased decreasing decrese decrase descrease descrase descrese discrease dicrease degrease reduce ghatao ghataao ghatado ghata ghataiye ghatayen ghataye ghatana ghtao gatao gataao gata kam chota chhota chhoti choti small smaller डिक्रीज घटाओ घटा घटाइए घटाएं घटाना कम छोटा छोटी');
  const Z_MORE = sizeSet('more mor moar aur or orr our jada jyada zyada ziada jyaada jaada और जादा ज्यादा');
  const Z_FILL = sizeSet('your yor ur you my apna apni apne aapna the a ko ka ki ke mic mik mike maik karo kar karu kr kro kardo krdo karde de do dena dijiye dijie kijiye please plz pls bhai yaar zara jara thoda thora thodasa little bit ab abhi अपना अपनी अपने योर का की के को करो कर दो दे दीजिए कीजिए थोडा माइक भाई');
  const Z_LITTLE = sizeSet('thoda thora thodasa little bit थोडा');
  const Z_WAIT = 30000;   // itni der tak sirf "aur" / "kam" bhi size hi badlega
  let sizeDir = 0, sizeTill = 0;
  function setSize(dir, step) {
    let st = {};
    try { st = JSON.parse(localStorage.getItem('siTheme')) || {}; } catch (e) {}
    const old = st.bsize || 100;
    const now = Math.max(60, Math.min(160, old + dir * step));   // Theme menu ke slider wali hi seema
    const say = m => { if (typeof showToast === 'function') showToast(m, 'blue'); };
    if (now === old) return say(dir > 0 ? 'Ball sabse badi hai (' + old + '%)' : 'Ball sabse chhoti hai (' + old + '%)');
    st.bsize = now;
    const value = JSON.stringify(st);
    try { localStorage.setItem('siTheme', value); } catch (e) {}
    // theme file ko batao taaki wo turant lagaye aur baad me purana size wapas na likhe
    window.dispatchEvent(new StorageEvent('storage', { key: 'siTheme', newValue: value }));
    document.documentElement.style.setProperty('--bsz', now / 100);
    if (orb.style.display === 'block' && !raf) place();
    say('Ball size ' + now + '%');
  }
  window.voSize = alts => {
    const follow = Date.now() < sizeTill;
    for (let i = 0; i < Math.min(alts.length, 5); i++) {
      const words = noNukta(alts[i].toLowerCase()).replace(/[.?!,।'’"-]/g, ' ').replace(/\b(in|de|des|dis) crease\b/g, (m, a) => (a === 'in' ? 'increase' : 'decrease')).split(/\s+/).filter(Boolean);
      const size = words.some(w => Z_SIZE.has(w)), ball = words.some(w => Z_BALL.has(w));
      // "up / down" sirf "size" ke saath, warna "ball up" ball ko hilata hai
      const up = words.some(w => Z_UP.has(w) || (size && w === 'up')), down = words.some(w => Z_DOWN.has(w) || (size && w === 'down'));
      const more = words.some(w => Z_MORE.has(w));
      // ek bhi anjaan shabd ho to ye size ka command nahi
      if (!words.every(w => Z_SIZE.has(w) || Z_BALL.has(w) || Z_UP.has(w) || Z_DOWN.has(w) || Z_MORE.has(w) || Z_FILL.has(w) || (size && (w === 'up' || w === 'down')))) continue;
      let dir = 0;
      if (size || ball) dir = down ? -1 : up ? 1 : more ? (follow ? sizeDir : 1) : 0;
      else if (follow && i < 2) dir = down ? -1 : up ? 1 : more ? sizeDir : 0;
      if (!dir) continue;
      sizeDir = dir;
      sizeTill = Date.now() + Z_WAIT;
      setSize(dir, words.some(w => Z_LITTLE.has(w)) ? 10 : 20);
      return true;
    }
    sizeTill = 0;   // beech me koi aur baat boli to "aur" phir purana kaam karega
    return false;
  };

  /* har recognition se awaaz ke events suno (purane handlers ko chhede bina) */
  const start = SR.prototype.start;
  SR.prototype.start = function () {
    if (!this.voHooked) {
      this.voHooked = true;
      this.addEventListener('speechstart', () => react(1.1));
      this.addEventListener('result', () => react(1.08 + Math.random() * .16));
    }
    return start.apply(this, arguments);
  };

  const near = e => { const r = drop.getBoundingClientRect(); return !!r.width && Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) < 80; };
  orb.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    if (raf) return stopDance();   // naachti ball par tap: ruk jaye
    const r = orb.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, sx: e.clientX, sy: e.clientY, moved: false };
    orb.setPointerCapture(e.pointerId);
  });
  orb.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 7) return;
    drag.moved = true;
    x = e.clientX - drag.dx; y = e.clientY - drag.dy; place();
    drop.style.display = 'flex';
    const hot = near(e);
    drop.classList.toggle('hot', hot);
    orb.classList.toggle('in', hot);
  });
  function end(e) {
    if (!drag) return;
    const close = drag.moved && e.type === 'pointerup' && near(e);
    drag = null;
    drop.style.display = 'none';
    drop.classList.remove('hot');
    orb.classList.remove('in');
    if (close) { const b = liveBtn(); if (b) b.click(); x = y = null; sync(); }
  }
  orb.addEventListener('pointerup', end);
  orb.addEventListener('pointercancel', end);
  orb.addEventListener('click', e => e.stopPropagation());
  addEventListener('resize', () => { if (orb.style.display === 'block' && !raf) place(); });
  setInterval(sync, 250);
})();
