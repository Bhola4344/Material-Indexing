/* recall-addon.js v5 : STORE BRAIN (Hinglish + English, mobile friendly)
   Tabs: Drill | Brainstorm | Interview (list, practice, mock, star) | Practice (numbers, SAP) | Lines (where materials are used, quiz, games incl. Store Match) | Updates
   Everything stays in localStorage. Old keys (recallSet, recallData) still work.
   Live news: 1) your Apps Script (?action=getNews, optional)  2) rss2json  3) allorigins. */
(function () {
  if (!sessionStorage.getItem('loggedIn')) return;
  const SK = 'recallSet', DK = 'recallData', BK = 'recallBrain', NK = 'recallNews';
  const GAP = [1, 3, 7, 21], DAY = 864e5, HR = 36e5, $ = id => document.getElementById(id);
  const ld = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k)) || {}); } catch (e) { return d; } };
  const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const S = ld(SK, { on: true, days: 1, mode: 'time', time: '11:00', n: 5, dead: false, style: 'mix', news: true, lang: 'hi', big: false });
  const D = ld(DK, { st: {}, next: 0, snz: 0, dk: '', stats: { streak: 0, last: '', ans: 0, ok: 0, best: 0 } });
  const B = ld(BK, { known: {}, sc: 0, tot: 0, ideas: [], wrong: {}, star: {}, mock: [], prac: { num: { ok: 0, tot: 0 }, sap: { ok: 0, tot: 0 } }, ln: { ok: 0, tot: 0, blitz: 0, ord: 0, sd: 0, bad: {} } });
  B.ln = Object.assign({ ok: 0, tot: 0, blitz: 0, ord: 0, sd: 0, bad: {} }, B.ln); if (!B.ln.bad || typeof B.ln.bad !== 'object') B.ln.bad = {};
  const N = ld(NK, { t: {}, seen: 0, ts: 0 });
  const t0 = Date.now(), today = () => new Date().toDateString(), esc = s => lmEsc(s), LT = ['A', 'B', 'C', 'D'];
  const shuf = a => { a = a.slice(); for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  const U = i => String(i.location || '').trim().toUpperCase();
  let touch = Date.now(), R = null, showSet = false, tab = 'drill';
  ['pointerdown', 'keydown', 'touchstart'].forEach(e => document.addEventListener(e, () => { touch = Date.now(); }, { passive: true, capture: true }));

  // ================= SCHEDULE / STATS =================
  function sched(a) {
    const d = new Date(); d.setDate(d.getDate() + a);
    let h, m;
    if (S.mode === 'random') { const x = 600 + Math.floor(Math.random() * 420); h = Math.floor(x / 60); m = x % 60; }
    else [h, m] = S.time.split(':').map(Number);
    d.setHours(h, m, 0, 0);
    return d.getTime();
  }
  const save = () => { sv(SK, S); D.next = D.dk === today() ? sched(S.days) : sched(0); sv(DK, D); };
  const yday = () => new Date(Date.now() - DAY).toDateString();
  const live = () => (D.stats.last === today() || D.stats.last === yday()) ? D.stats.streak : 0;
  function bump(ok) {
    const s = D.stats, t = today(); s.ans++; if (ok) s.ok++;
    if (s.last !== t) { s.streak = s.last === yday() ? s.streak + 1 : 1; s.last = t; s.best = Math.max(s.best || 0, s.streak); }
  }

  // ================= DRILL: question builder =================
  const stk = i => i && lmHasStock(i) && parseFloat(i.curr_stock) > 0;
  function pool(free) {
    const now = Date.now(), ks = S.dead ? ['sl', 'nm', 'dd'] : ['sl', 'nm'];
    return movList.filter(m => ks.includes(m.k)).map(m => ({ m, it: movItem(m.sap) }))
      .filter(x => stk(x.it) && U(x.it) && (free || !(D.st[x.m.sap] && D.st[x.m.sap].d > now)));
  }
  const pre = (a, b) => { let k = 0; while (k < a.length && k < b.length && a[k] === b[k]) k++; return k; };
  const qType = () => S.style === 'bin' ? 'b' : S.style === 'item' ? 'i' : (Math.random() < .5 ? 'b' : 'i');
  function mk(x, type, ctx) {
    const it = x.it, m = x.m, loc = U(it);
    const same = itemMaster.filter(i => i.sn !== it.sn && U(i) === loc);
    const fast = same.find(i => { const y = movList.find(z => z.sap === String(i.sap).trim()); return y && y.k === 'fa'; });
    const an = fast || same.find(stk) || same[0];
    const q = { sap: m.sap, sn: it.sn, name: it.name, cat: m.k, days: Math.floor((Date.now() - m.last) / DAY), loc,
      an: an ? an.name : '', anFast: !!fast, type, cnt: ctx.cnt[loc] || 1, lv: (D.st[m.sap] || {}).l || 0 };
    if (type === 'i') {
      const cat = getCategory(it.name), cand = ctx.stocked.filter(i => i.sn !== it.sn && U(i) !== loc);
      const sc = shuf(cand.filter(i => cat && getCategory(i.name) === cat)), rs = shuf(cand.filter(i => !(cat && getCategory(i.name) === cat)));
      const d = [], seen = new Set([it.name]);
      sc.concat(rs).forEach(i => { if (d.length < 3 && !seen.has(i.name)) { seen.add(i.name); d.push(i); } });
      if (d.length < 3) return mk(x, 'b', ctx);
      q.o = shuf([it].concat(d)).map(i => ({ v: String(i.sap).trim(), t: i.name, s: String(i.sap).trim() }));
      q.ans = m.sap;
    } else {
      const near = ctx.all.filter(l => l !== loc).map(l => ({ l, k: pre(l, loc) })).sort((a, b) => b.k - a.k);
      let o = shuf(near.slice(0, 8)).slice(0, 2).map(z => z.l).concat(shuf(near.slice(8).map(z => z.l)).slice(0, 1));
      near.forEach(z => { if (o.length < 3 && !o.includes(z.l)) o.push(z.l); });
      if (!o.length) return null;
      q.o = shuf([loc].concat(o)).map(l => ({ v: l, t: l }));
      q.ans = loc;
    }
    return q;
  }
  function session(n, free) {
    const p = pool(free); if (!p.length) return [];
    const fails = p.filter(x => D.st[x.m.sap] && D.st[x.m.sap].l === 0);
    const rest = p.filter(x => !fails.includes(x)).sort((a, b) => a.m.last - b.m.last);
    const chosen = free ? shuf(p).slice(0, n)
      : shuf(fails).slice(0, Math.ceil(n / 2)).concat(shuf(rest.slice(0, n * 3))).slice(0, n);
    const cnt = {}, locs = new Set(), stocked = [];
    itemMaster.forEach(i => { const l = U(i); if (!l) return; locs.add(l); if (stk(i)) { stocked.push(i); cnt[l] = (cnt[l] || 0) + 1; } });
    const ctx = { all: [...locs], stocked, cnt };
    return shuf(chosen).map(x => mk(x, qType(), ctx)).filter(Boolean);
  }
  const mkR = free => ({ q: session(S.n, free), i: 0, a: null, h: 0, f: 0, res: [], free: !!free });
  const inProg = () => R && R.q.length && R.i < R.q.length;


  // ================= LANGUAGE (Hinglish / English) =================
  const L = () => S.lang === 'en' ? 'en' : 'hi';
  const tr = (h, e) => S.lang === 'en' ? e : h;


  // ================= PRACTICE data: numbers + SAP =================
  const rI = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pA = a => a[Math.floor(Math.random() * a.length)], r1 = n => Math.round(n * 10) / 10;
  const fN = n => n.toLocaleString('en-IN');
  function nOpts(ans, wrong, u, cap) {
    const dec = u === '%', seen = new Set([ans]), w = [], norm = v => dec ? r1(v) : Math.round(v);
    const add = v => { v = norm(v); if (w.length < 3 && v > 0 && (!cap || v <= cap) && !seen.has(v)) { seen.add(v); w.push(v); } };
    wrong.forEach(add);
    const st = dec ? 1.5 : Math.max(1, Math.round(ans * .1));
    for (let k = 1; w.length < 3 && k < 40; k++) { add(ans + k * st); add(ans - k * st); }
    const fm = (v, k) => dec ? v.toFixed(1) + '%' : fN(v) + u[k];
    const o = shuf([ans].concat(w)).map(v => ({ v, t: [fm(v, 0), fm(v, 1)] }));
    return { o, a: o.findIndex(x => x.v === ans) };
  }
  const NLAB = ['Reorder level', 'Safety stock', 'EOQ', 'Turnover', 'Accuracy %', 'Days of stock', 'PR quantity', 'Fill rate'];
  const NG = [
    () => { const u = rI(2, 12) * 5, lt = rI(5, 30), ss = rI(2, 12) * 25, ans = u * lt + ss;
      return { ans, wrong: [u * lt, u * lt - ss, (u + ss) * lt, u * ss + lt], u: [' units', ' units'],
        q: [`Ek item ka average daily usage ${u} units hai, vendor lead time ${lt} din aur safety stock ${ss} units. Reorder level kitna hoga?`, `An item has an average daily usage of ${u} units, a vendor lead time of ${lt} days and a safety stock of ${ss} units. What is the reorder level?`],
        e: [`Reorder level = (roz ka usage × lead time) + safety stock = (${u} × ${lt}) + ${ss} = ${ans} units.`, `Reorder level = (daily usage × lead time) + safety stock = (${u} × ${lt}) + ${ss} = ${ans} units.`] }; },
    () => { const a = rI(2, 8) * 5, m = a + rI(1, 4) * 5, l = rI(5, 15), ml = l + rI(2, 10), ans = m * ml - a * l;
      return { ans, wrong: [m * ml, a * l, (m - a) * l, (m - a) * ml], u: [' units', ' units'],
        q: [`Average daily usage ${a} units, maximum daily usage ${m} units, average lead time ${l} din, maximum lead time ${ml} din. Safety stock kitna hoga?`, `Average daily usage is ${a} units, maximum daily usage ${m} units, average lead time ${l} days, maximum lead time ${ml} days. What is the safety stock?`],
        e: [`Safety stock = (max usage × max lead time) − (avg usage × avg lead time) = (${m} × ${ml}) − (${a} × ${l}) = ${ans} units.`, `Safety stock = (max usage × max lead time) − (avg usage × avg lead time) = (${m} × ${ml}) − (${a} × ${l}) = ${ans} units.`] }; },
    () => { let e, H, S, D, g = 0;
      do { e = pA([100, 150, 200, 250, 300, 400, 500]); H = pA([2, 4, 5, 10]); S = pA([50, 100, 200]); D = e * e * H / (2 * S); g++; } while ((!Number.isInteger(D) || D < 500 || D > 200000) && g < 300);
      if (!Number.isInteger(D)) { e = 200; H = 4; S = 100; D = 800; }
      return { ans: e, wrong: [e * 1.41, e / 1.41, e * 2, e / 2], u: [' units', ' units'],
        q: [`Saalana demand D = ${fN(D)} units, ek order ka cost S = ₹${S}, ek unit ka saalana holding cost H = ₹${H}. EOQ kitna hoga?`, `Annual demand D = ${fN(D)} units, cost of one order S = ₹${S}, annual holding cost per unit H = ₹${H}. What is the EOQ?`],
        e: [`EOQ = √(2 × D × S / H) = √(2 × ${D} × ${S} / ${H}) = √${e * e} = ${e} units.`, `EOQ = √(2 × D × S / H) = √(2 × ${D} × ${S} / ${H}) = √${e * e} = ${e} units.`] }; },
    () => { const avg = rI(4, 20) * 50000, t = rI(2, 12), cogs = avg * t;
      return { ans: t, wrong: [t + 1, t + 2, t - 1, t * 2], u: ['x', 'x'],
        q: [`Saal ka consumption (COGS) ₹${fN(cogs)} aur average inventory value ₹${fN(avg)} hai. Inventory turnover kitna hai?`, `Annual consumption (COGS) is ₹${fN(cogs)} and average inventory value is ₹${fN(avg)}. What is the inventory turnover?`],
        e: [`Turnover = COGS / average inventory = ${fN(cogs)} / ${fN(avg)} = ${t}x.`, `Turnover = COGS / average inventory = ${fN(cogs)} / ${fN(avg)} = ${t}x.`] }; },
    () => { const tot = pA([100, 200, 250, 400, 500]), err = rI(1, Math.max(2, Math.floor(tot * .06))), ans = r1((tot - err) / tot * 100);
      return { ans, cap: 100, wrong: [err / tot * 100, ans - 2, ans - 5, ans + (100 - ans) / 2], u: '%',
        q: [`${tot} items ginne gaye, unme se ${err} me mismatch mila. Inventory accuracy kitni hai?`, `${tot} items were counted and ${err} showed a mismatch. What is the inventory accuracy?`],
        e: [`Accuracy = sahi items / total items × 100 = ${tot - err} / ${tot} × 100 = ${ans}%.`, `Accuracy = correct items / total items × 100 = ${tot - err} / ${tot} × 100 = ${ans}%.`] }; },
    () => { const d = rI(2, 10) * 5, n = rI(10, 60), s = d * n;
      return { ans: n, wrong: [n + 5, n - 5, n * 2, Math.round(n / 2)], u: [' din', ' days'],
        q: [`Stock ${fN(s)} units hai aur roz ka average usage ${d} units. Ye stock kitne din chalega?`, `Stock is ${fN(s)} units and average daily usage is ${d} units. How many days will the stock last?`],
        e: [`Days of stock = stock / roz ka usage = ${fN(s)} / ${d} = ${n} din.`, `Days of stock = stock / daily usage = ${fN(s)} / ${d} = ${n} days.`] }; },
    () => { const mx = rI(4, 20) * 50, st = rI(1, Math.floor(mx / 10) - 2) * 10, ans = mx - st;
      return { ans, wrong: [st, mx, mx + st, Math.round(mx / 2)], u: [' units', ' units'],
        q: [`Item ka Max ${mx} units hai aur abhi stock ${st} units. Max tak PR me kitni qty maangoge?`, `An item has a Max of ${mx} units and current stock of ${st} units. What qty will you request in the PR to reach Max?`],
        e: [`PR qty = Max − current stock = ${mx} − ${st} = ${ans} units.`, `PR qty = Max − current stock = ${mx} − ${st} = ${ans} units.`] }; },
    () => { const tot = rI(4, 20) * 10, miss = rI(1, Math.max(2, Math.floor(tot * .2))), ans = r1((tot - miss) / tot * 100);
      return { ans, cap: 100, wrong: [miss / tot * 100, ans - 3, ans - 8, ans + 3], u: '%',
        q: [`Is mahine ${tot} requests aayi, stock se ${tot - miss} poori hui. Fill rate kitna hai?`, `${tot} requests came this month and ${tot - miss} were fulfilled from stock. What is the fill rate?`],
        e: [`Fill rate = poori hui requests / total requests × 100 = ${tot - miss} / ${tot} × 100 = ${ans}%.`, `Fill rate = fulfilled requests / total requests × 100 = ${tot - miss} / ${tot} × 100 = ${ans}%.`] }; }
  ];
  function numQ(k) { const g = NG[k](), x = nOpts(g.ans, g.wrong, g.u, g.cap); return { tag: NLAB[k], q: g.q, e: g.e, o: x.o, a: x.a }; }
  const MV = [
    ['101', 'PO ke against Goods Receipt (maal receive)', 'Goods Receipt against a PO'],
    ['102', 'GR ka reversal (galat GR cancel)', 'Reversal of a GR (cancel a wrong GR)'],
    ['122', 'Vendor ko maal wapas (return delivery)', 'Return delivery to the vendor'],
    ['201', 'Cost center ko goods issue', 'Goods issue to a cost center'],
    ['261', 'Production order ko goods issue', 'Goods issue to a production order'],
    ['301', 'Plant se plant transfer', 'Transfer posting from plant to plant'],
    ['311', 'Storage location se storage location transfer', 'Transfer between storage locations'],
    ['321', 'Quality Inspection se Unrestricted stock me', 'Transfer from Quality Inspection to Unrestricted stock'],
    ['344', 'Unrestricted se Blocked stock me', 'Transfer from Unrestricted to Blocked stock'],
    ['551', 'Scrapping (kharab maal ko likhna)', 'Scrapping (writing off damaged stock)'],
    ['701', 'Physical inventory me extra (surplus) stock', 'Physical inventory gain (surplus found)'],
    ['702', 'Physical inventory me kami (shortage)', 'Physical inventory loss (shortage found)']
  ];
  const TC = [
    ['MIGO', 'Goods receipt, issue aur transfer ek jagah', 'Goods receipt, issue and transfer in one place'],
    ['MB51', 'Material document list (movement history)', 'Material document list (movement history)'],
    ['MMBE', 'Ek item ka stock overview (plant/sloc wise)', 'Stock overview of one item (by plant/sloc)'],
    ['MB52', 'Warehouse stock list (kai items ek saath)', 'Warehouse stock list (many items together)'],
    ['MB5B', 'Kisi purani date ka stock', 'Stock on a past posting date'],
    ['MI01', 'Physical inventory document banana', 'Create a physical inventory document'],
    ['MI04', 'Physical inventory ki ginti (count) enter karna', 'Enter the physical inventory count'],
    ['MI07', 'Ginti ka difference post karna', 'Post the physical inventory differences'],
    ['ME51N', 'Purchase Requisition (PR) banana', 'Create a Purchase Requisition (PR)'],
    ['ME21N', 'Purchase Order (PO) banana', 'Create a Purchase Order (PO)'],
    ['ME23N', 'Purchase Order dekhna (display)', 'Display a Purchase Order'],
    ['MB21', 'Reservation banana', 'Create a reservation'],
    ['MM03', 'Material master dekhna (display)', 'Display the material master'],
    ['MM01', 'Naya material master banana', 'Create a new material master'],
    ['MIRO', 'Vendor invoice enter karna', 'Enter a vendor invoice']
  ];
  function sapQ(sub) {
    const g = sub === 'mix' ? pA(['mv', 'tc']) : sub, list = g === 'mv' ? MV : TC, it = pA(list), fwd = Math.random() < .5;
    const opts = shuf([it].concat(shuf(list.filter(x => x !== it)).slice(0, 3))), nm = g === 'mv' ? ['movement type', 'movement type'] : ['T-code', 'T-code'];
    return { key: it[0] + fwd, tag: g === 'mv' ? 'Movement type' : 'T-code', a: opts.indexOf(it),
      q: fwd ? [`${g === 'mv' ? 'Movement type' : 'T-code'} ${it[0]} kis kaam aata hai?`, `What is ${nm[1]} ${it[0]} used for?`] : [`Kaunsa ${nm[0]}: ${it[1]}?`, `Which ${nm[1]} is for: ${it[2]}?`],
      o: opts.map(x => ({ t: fwd ? [x[1], x[2]] : [x[0], x[0]] })), e: [`${it[0]} = ${it[1]}`, `${it[0]} = ${it[2]}`] };
  }

  // ================= BRAINSTORM data (hi and en lists keep the same order) =================
  const SC_HI0 = [
    { t: 'Inventory', q: 'Ek item ka system stock 50 hai, par rack me sirf 42 mile. Sabse pehle kya karoge?', o: ['Seedha SAP me 8 qty adjust kar doge', 'Pehle bin, pichli issue/receipt slips aur nearby bins check karoge, phir recount, phir approval se adjust', 'Kisi ko blame karke chhod doge', 'Next month ke audit ka wait karoge'], a: 1, e: 'Pehle root cause dhundo: galat bin, unposted issue, GRN galti. Recount ke baad hi approved physical adjustment karo. Isi tarah ka flow aapke Physical tab me hai.' },
    { t: 'Slow stock', q: 'Ek item 200 din se issue nahi hua par stock pada hai. Best step?', o: ['Chup chap rakho', 'Reorder level badha do', 'Slow/Non-moving list me daalo, user dept se confirm karo, return/transfer ya scrap ka proposal do', 'Rack se hata kar kahin bhi rakh do'], a: 2, e: 'Dead ya slow stock paisa aur jagah rokta hai. Dept se pucho ki zarurat hai ya nahi, phir transfer, return to vendor ya disposal ka decision lo. Min/Reorder bhi review karo.' },
    { t: 'Receiving', q: 'GRN ke time PO me 100 qty hai par truck me 120 aaye. Kya karoge?', o: ['120 receive kar loge', 'Sirf PO qty 100 lo, extra 20 hold/return ke liye purchase se baat karo', 'Sab wapas bhej doge bina batae', 'Extra ko alag bin me chhupa doge'], a: 1, e: 'Over-delivery bina approval accept nahi karte. Extra qty quarantine me rakho, purchase se confirm karke PO amend ya return karo.' },
    { t: 'Layout', q: 'Fast moving items store ke andar door rakhe hain aur picking slow hai. Kya sudhaar?', o: ['Aur staff badhao', 'Fast items ko issue counter ke paas, kamar ki unchai par shift karo (ABC slotting)', 'Sab items ka size chhota karo', 'Kuch nahi, sab normal hai'], a: 1, e: 'ABC slotting: A (fast) items paas aur aasani se pahunch me. Walking time kam hone se issue speed badhti hai. Moving report se fast items nikal sakte ho.' },
    { t: 'Safety', q: 'Chemical godown me ek drum leak kar raha hai. Pehla kadam?', o: ['Safai kar ke bhool jao', 'Area se door raho, supervisor/safety ko batao, PPE pehen kar spill kit se contain karo, SDS dekho', 'Paani daal do', 'Dusre drum me daal do'], a: 1, e: 'Apni safety pehle, phir inform, phir contain (spill kit, SDS ke hisaab se). Bina jaane paani ya mixing khatarnak ho sakta hai.' },
    { t: 'Issue', q: 'Ek user "slip baad me de dunga" bolke maal maang raha hai. Kya karoge?', o: ['De doge, wo bhala aadmi hai', 'Bina slip ke nahi. Agar urgent ho to supervisor approval lo, record likho (kisko diya) aur slip ka deadline fix karo', 'Mana kar doge aur baat band', 'Dusre user ke naam se entry kar doge'], a: 1, e: 'Record ke bina issue = mismatch ki jad. Urgent me bhi approval aur "Issue To" remark likho. Aapke Physical tab me ye remark wala system pehle se hai.' },
    { t: 'Bin mix-up', q: 'Do dikhne me ek jaise items ek hi bin me mix ho gaye. Kya sudhaar?', o: ['Aankh se pehchan lo', 'Alag karo, har item ka label/QR aur alag bin location do, aur bin me ek hi SAP rakho', 'Dono ko ek SAP code de do', 'Naya staff rakho'], a: 1, e: 'Ek bin = ek item (ya clearly separated). Label + QR location se galat issue ruk jaata hai. Sticker aur Bin list tool isi ke liye hai.' },
    { t: 'Expiry', q: 'Adhesive/chemical ki expiry 15 din me hai. Kya karoge?', o: ['Naye batch ke neeche daba do', 'FEFO: ise aage rakho aur pehle issue karo, user dept aur QC ko inform karo, expire ho gaya to issue nahi', 'Expire hone do', 'Date mita do'], a: 1, e: 'FEFO me jo pehle expire ho wahi pehle jaye. Expired material kabhi issue nahi hota, quarantine karke disposal process follow karo.' },
    { t: 'Reorder', q: 'Critical alert: stock Min se niche hai aur vendor lead time 20 din hai. Kya karoge?', o: ['Wait karoge, shayad kisi ne PR kiya ho', 'Open PO / pending GRN check karo, recent usage dekho, PR turant banao (Max minus stock) aur purchase ko urgency batao', 'Double order do', 'Item ko list se hata do'], a: 1, e: 'Pehle dekho order pehle se chal raha hai ya nahi. Phir lead time aur usage ke hisaab se PR. Aapke Alerts tab me Make PR isi ke liye hai.' },
    { t: 'Return', q: 'Department ne issue kiya hua maal wapas kiya, kuch hissa use ho chuka hai. Kya karoge?', o: ['Seedha rack me daal doge', 'Return slip lo, condition check karo (QC agar zaruri), sahi bin me rakho, aur SAP me return posting karo', 'Mana kar doge', 'Scrap me daal doge'], a: 1, e: 'Return bhi ek movement hai. Slip, condition check aur sahi posting ke bina stock galat ho jata hai.' }
  ];
const SC_EN_ORIG = [
  { t: 'Inventory', q: 'An item shows 50 in the system, but only 42 are on the rack. What do you do first?', o: ['Adjust 8 qty in SAP right away', 'Check the bin, recent issue/receipt slips and nearby bins first, then recount, then adjust with approval', 'Blame someone and move on', 'Wait for next month\'s audit'], a: 1, e: 'Find the root cause first: wrong bin, unposted issue, GRN error. Only after a recount do you make an approved physical adjustment. Your Physical tab follows this same flow.' },
  { t: 'Slow stock', q: 'An item has not been issued for 200 days but stock is sitting there. Best step?', o: ['Keep quiet and leave it', 'Raise the reorder level', 'Put it on the Slow/Non-moving list, confirm with the user dept, propose return/transfer or scrap', 'Move it off the rack and put it anywhere'], a: 2, e: 'Dead or slow stock blocks money and space. Ask the dept if they still need it, then decide on transfer, return to vendor or disposal. Review Min/Reorder too.' },
  { t: 'Receiving', q: 'At GRN the PO says 100 qty but the truck brought 120. What do you do?', o: ['Receive all 120', 'Take only the PO qty of 100, talk to purchase about holding/returning the extra 20', 'Send everything back without telling anyone', 'Hide the extra in a separate bin'], a: 1, e: 'Over-delivery is not accepted without approval. Keep the extra qty in quarantine, confirm with purchase, then amend the PO or return it.' },
  { t: 'Layout', q: 'Fast moving items are kept deep inside the store and picking is slow. What is the fix?', o: ['Add more staff', 'Shift fast items near the issue counter, at waist height (ABC slotting)', 'Make all items smaller', 'Nothing, this is normal'], a: 1, e: 'ABC slotting: keep A (fast) items close and easy to reach. Less walking time means faster issue. You can pull fast items from the Moving report.' },
  { t: 'Safety', q: 'A drum is leaking in the chemical godown. First step?', o: ['Clean it up and forget it', 'Stay away from the area, tell the supervisor/safety, wear PPE, contain with a spill kit, check the SDS', 'Pour water on it', 'Pour it into another drum'], a: 1, e: 'Your own safety first, then inform, then contain (spill kit, as per SDS). Water or mixing without knowing the chemical can be dangerous.' },
  { t: 'Issue', q: 'A user asks for material saying "I will give the slip later". What do you do?', o: ['Give it, he is a good person', 'No issue without a slip. If urgent, take supervisor approval, note who received it and fix a deadline for the slip', 'Refuse and end the talk', 'Make the entry in another user\'s name'], a: 1, e: 'Issue without a record is the root of mismatch. Even when urgent, take approval and write an "Issue To" remark. Your Physical tab already has this remark system.' },
  { t: 'Bin mix-up', q: 'Two look-alike items got mixed in the same bin. What is the fix?', o: ['Identify them by eye', 'Separate them, give each item a label/QR and its own bin location, keep only one SAP code per bin', 'Give both the same SAP code', 'Hire new staff'], a: 1, e: 'One bin = one item (or clearly separated). Label + QR location stops wrong issues. The Sticker and Bin list tools exist for exactly this.' },
  { t: 'Expiry', q: 'An adhesive/chemical expires in 15 days. What do you do?', o: ['Bury it under the new batch', 'FEFO: keep it in front and issue it first, inform the user dept and QC, never issue it once expired', 'Let it expire', 'Erase the date'], a: 1, e: 'In FEFO, what expires first goes out first. Expired material is never issued; quarantine it and follow the disposal process.' },
  { t: 'Reorder', q: 'Critical alert: stock is below Min and vendor lead time is 20 days. What do you do?', o: ['Wait, maybe someone already raised a PR', 'Check open PO / pending GRN, look at recent usage, raise the PR immediately (Max minus stock) and tell purchase it is urgent', 'Order double', 'Remove the item from the list'], a: 1, e: 'First see whether an order is already running. Then raise a PR based on lead time and usage. Make PR in your Alerts tab is for exactly this.' },
  { t: 'Return', q: 'A department returned issued material and part of it has been used. What do you do?', o: ['Put it straight back on the rack', 'Take a return slip, check condition (QC if needed), store in the right bin and post the return in SAP', 'Refuse it', 'Throw it into scrap'], a: 1, e: 'A return is also a movement. Without a slip, a condition check and correct posting, the stock goes wrong.' }
];
const SC_NEW_HI = [
  { t: 'Cycle count', q: 'Ek hi bin ko do logon ne ginaa aur alag-alag number aaye (40 aur 44). Kya karoge?', o: ['Dono ka average le loge', 'Supervisor ke saamne teesra recount karo, UOM (box/piece) aur nearby bins check karo, phir final number likho', 'Jo bada hai wahi likh doge', 'Bin ko skip kar doge'], a: 1, e: 'Mismatch ki wajah aksar UOM, mixed bin ya galat ginti hoti hai. Witnessed recount se final number pakka hota hai, average ya guess nahi chalta.' },
  { t: 'UOM', q: 'Maal box me aaya hai par SAP me UOM piece hai. GRN me kya karoge?', o: ['Box ki ginti ko hi piece likh doge', 'Conversion (1 box = kitne piece) confirm karo, sahi qty me GRN karo, aur master data galat ho to correction request do', 'GRN rok kar bhool jao', 'UOM khud badal doge'], a: 1, e: 'Galat UOM se stock 10-20 guna galat ho sakta hai. Conversion check karo aur master data ka change sirf approved process se hota hai.' },
  { t: 'Gate pass', q: 'Repair ke liye returnable gate pass par gaya item 45 din se wapas nahi aaya. Kya karoge?', o: ['Bhool jao', 'Due date dekho, dept/security se follow-up karo, vendor se status lo aur supervisor ko escalate karo', 'Item ko stock se hata do', 'Naya item mangwa lo bina poochhe'], a: 1, e: 'Returnable pass ka follow-up store ki zimmedari hai. Open gate pass ki list roz/hafte dekho, due date par call karo, aur delay ka reason likho.' },
  { t: 'Damage', q: 'Unloading ke time 50 me se 5 pieces tute hue mile. Kya karoge?', o: ['Chup chap sab receive kar loge', 'Photo lo, challan/GRN par damage note likho, damaged ko alag rakho, purchase aur vendor/transporter ko inform karo', 'Poori delivery wapas karoge bina baat kiye', 'Tute huye ko bhi stock me mila doge'], a: 1, e: 'Damage ka saboot (photo + challan remark) claim ke liye zaruri hai. Damaged qty ko good stock se alag rakho aur policy ke hisaab se receive ya reject karo.' },
  { t: 'FEFO', q: 'Production purane batch ki jagah naya batch maang raha hai, jabki purana jaldi expire hone wala hai. Kya karoge?', o: ['Naya de doge', 'FEFO samjhao aur purana batch issue karo. Quality ki wajah ho to QC ya supervisor ki written approval lo', 'Purane ko fek doge', 'Dono mix kar ke doge'], a: 1, e: 'Jab tak quality ka kaaran na ho, FEFO follow hota hai. Exception ho to approval aur reason likho.' },
  { t: 'Wrong issue', q: 'Ek item galat issue ho gaya aur agle din pata chala. Kya karoge?', o: ['Chhod do, ab kya hoga', 'User se maal wapas lo ya sahi item badlo, SAP me correct posting/reversal karo, aur kaaran (milte-julte naam/bin) dhundh kar label sudharo', 'Ledger me sirf remark likh do', 'Dusre item ki entry badal do'], a: 1, e: 'Galti pakadte hi turant sudharo aur root cause theek karo. Similar item alag rakhna ya label saaf karna agle galat issue ko rokta hai.' },
  { t: 'Rack safety', q: 'Bhaari sheets rack par bahut upar tak laadi hain aur rack thoda jhuka dikh raha hai. Pehla kadam?', o: ['Upar se aur rakh do', 'Us area ka use band karo, supervisor ko batao, maal safely utaaro, rack ka load limit check karke dobara sahi stack karo', 'Photo kheench kar chhod do', 'Neeche se tek laga do'], a: 1, e: 'Rack ka collapse jaanleva ho sakta hai. Pehle area ko surakshit karo, phir load limit aur stacking dekho.' },
  { t: 'Duplicate code', q: 'Ek hi item ke do SAP codes hain aur stock dono me bata hua hai. Kya karoge?', o: ['Khud dono ko mila doge', 'Purchase/master data team ko report karo, approved process se ek code me consolidate karo, doosre ko block karwao', 'Dono me stock badha doge', 'Ignore karoge'], a: 1, e: 'Master data ka badlav sirf authorised team karti hai. Tab tak dono codes ka stock alag aur saaf record karo.' },
  { t: 'Audit', q: 'Kal audit hai aur kaafi items ka location blank hai. Kya karoge?', o: ['Number adjust karke theek dikha doge', 'No-location items ki list banao, jaldi se location tag karo, jo baaki rahe unka status aur plan imaandari se likh do', 'Audit ke din chhutti loge', 'Sabko ek hi location de doge'], a: 1, e: 'Auditor imaandari ko value dete hain. Priority se tag karo aur pending issue ke saath action plan dikhao.' },
  { t: 'Scrap', q: 'Plywood ke offcuts aur kabaad bikna hai. Process kya hoga?', o: ['Gate par kisi ko bhi de do', 'Scrap list banao, approval lo, tulai (weighment) karo, non-returnable gate pass ke saath bhejo aur SAP me scrap posting karo', 'Raat ko bahar rakh do', 'Sirf verbal bata do'], a: 1, e: 'Scrap bhi asset hai. Approval, weighment, gate pass aur posting teeno ka record hona chahiye.' },
  { t: 'No PO', q: 'Vendor bina PO ke maal le aaya aur kehta hai "baad me PO bana lena". Kya karoge?', o: ['Utaar kar rakh loge', 'Bina PO/approval receive nahi, purchase ko turant inform karo, jab tak sahi na ho maal alag/hold par rakho', 'Vendor ko daant kar bhaga doge', 'Apne naam se PO bana doge'], a: 1, e: 'Receiving PO par based hoti hai. Bina approval maal lena financial aur audit risk hai.' },
  { t: 'Fire safety', q: 'Plywood aur resin ke paas welding ka kaam chal raha hai. Kya karoge?', o: ['Kuch nahi, kaam jaldi ho jaye', 'Kaam rok kar hot work permit dekho, jalne wala maal door karo, extinguisher aur fire watch rakho phir hi allow karo', 'Paani ka bucket rakh kar chhod do', 'Sirf door kholkar hawa chalao'], a: 1, e: 'Plywood, resin aur chemical jalne wale hain. Hot work permit, clearance aur fire watch ke bina welding allowed nahi.' },
  { t: 'Negative stock', q: 'SAP me ek item ka stock negative dikh raha hai. Matlab aur kadam?', o: ['Koi problem nahi', 'Issue GR se pehle post hua hoga. Pending GRN, late posting aur galat batch check karo aur correct posting karwao', 'Item ko delete kar do', 'Dusre item se adjust kar do'], a: 1, e: 'Negative stock ka matlab hai record me kuch galat order me post hua. Root cause dhundh kar sahi document se theek karo.' },
  { t: 'Space', q: 'Store me jagah nahi hai aur kaafi dead items pade hain. Kya karoge?', o: ['Naya godown maango', 'Ageing/dead list banao (365+ din), dept se sign-off lo, return/sell/scrap decide karo aur jagah khaali kar ke location update karo', 'Sab upar chadha do', 'Dead items ko bahar phek do'], a: 1, e: 'Pehle faltu maal hatao, phir jagah maango. Dept sign-off aur sahi disposal process zaruri hai.' }
];
const SC_NEW_EN = [
  { t: 'Cycle count', q: 'Two people counted the same bin and got different numbers (40 and 44). What do you do?', o: ['Take the average of both', 'Do a third recount in front of the supervisor, check UOM (box/piece) and nearby bins, then write the final number', 'Write the bigger number', 'Skip the bin'], a: 1, e: 'Mismatch is often due to UOM, a mixed bin or a counting error. A witnessed recount fixes the final number; an average or a guess does not work.' },
  { t: 'UOM', q: 'Material came in boxes but the SAP UOM is piece. What do you do in GRN?', o: ['Write the box count as pieces', 'Confirm the conversion (1 box = how many pieces), do GRN in the correct qty, and raise a correction request if the master data is wrong', 'Stop the GRN and forget it', 'Change the UOM yourself'], a: 1, e: 'A wrong UOM can make stock 10-20 times wrong. Check the conversion; master data changes only go through the approved process.' },
  { t: 'Gate pass', q: 'An item sent for repair on a returnable gate pass has not come back in 45 days. What do you do?', o: ['Forget about it', 'Check the due date, follow up with the dept/security, get status from the vendor and escalate to the supervisor', 'Remove the item from stock', 'Order a new one without asking'], a: 1, e: 'Following up a returnable pass is the store\'s job. Review the open gate pass list daily/weekly, call on the due date, and note the reason for any delay.' },
  { t: 'Damage', q: 'During unloading, 5 out of 50 pieces are found broken. What do you do?', o: ['Quietly receive everything', 'Take photos, note the damage on the challan/GRN, keep the damaged ones separate, inform purchase and the vendor/transporter', 'Send the whole delivery back without discussion', 'Mix the broken ones into stock'], a: 1, e: 'Proof of damage (photo + challan remark) is needed for a claim. Keep damaged qty apart from good stock and receive or reject as per policy.' },
  { t: 'FEFO', q: 'Production wants the new batch instead of the old one, but the old one expires soon. What do you do?', o: ['Give the new one', 'Explain FEFO and issue the old batch. If there is a quality reason, take written approval from QC or the supervisor', 'Throw the old one away', 'Mix both and give'], a: 1, e: 'Unless there is a quality reason, FEFO is followed. If there is an exception, take approval and write the reason.' },
  { t: 'Wrong issue', q: 'A wrong item was issued and you found out the next day. What do you do?', o: ['Leave it, what can be done now', 'Take the material back from the user or swap in the right item, do a correct posting/reversal in SAP, and find the cause (similar names/bins) and fix the label', 'Just write a remark in the ledger', 'Change the other item\'s entry'], a: 1, e: 'Fix a mistake as soon as you catch it and correct the root cause. Keeping similar items apart or labelling clearly prevents the next wrong issue.' },
  { t: 'Rack safety', q: 'Heavy sheets are stacked very high on a rack and the rack looks slightly tilted. First step?', o: ['Put more on top', 'Stop using that area, tell the supervisor, unload the material safely, check the rack load limit and restack properly', 'Take a photo and leave', 'Prop it up from below'], a: 1, e: 'A rack collapse can be fatal. Make the area safe first, then check load limit and stacking.' },
  { t: 'Duplicate code', q: 'One item has two SAP codes and the stock is split across both. What do you do?', o: ['Merge them yourself', 'Report to purchase/master data team, consolidate into one code through the approved process, and get the other blocked', 'Increase stock in both', 'Ignore it'], a: 1, e: 'Only the authorised team changes master data. Until then, keep a clear, separate record of stock for both codes.' },
  { t: 'Audit', q: 'Audit is tomorrow and many items have a blank location. What do you do?', o: ['Adjust numbers so it looks fine', 'List the no-location items, tag locations quickly, and honestly write the status and plan for whatever remains', 'Take leave on audit day', 'Give everything the same location'], a: 1, e: 'Auditors value honesty. Tag by priority and show an action plan along with the pending issues.' },
  { t: 'Scrap', q: 'Plywood offcuts and scrap are to be sold. What is the process?', o: ['Give it to anyone at the gate', 'Make a scrap list, take approval, do the weighment, send with a non-returnable gate pass and post the scrap in SAP', 'Leave it outside at night', 'Just tell someone verbally'], a: 1, e: 'Scrap is an asset too. Approval, weighment, gate pass and posting should all be on record.' },
  { t: 'No PO', q: 'A vendor brought material without a PO and says "make the PO later". What do you do?', o: ['Unload and keep it', 'No receiving without PO/approval, inform purchase immediately, and keep the material aside/on hold until it is regularised', 'Scold the vendor and send him off', 'Create a PO in your own name'], a: 1, e: 'Receiving is based on a PO. Taking material without approval is a financial and audit risk.' },
  { t: 'Fire safety', q: 'Welding work is going on near plywood and resin. What do you do?', o: ['Nothing, let the work finish fast', 'Stop the work, check the hot work permit, move combustibles away, keep an extinguisher and fire watch, and only then allow it', 'Keep a bucket of water and leave', 'Just open the door for airflow'], a: 1, e: 'Plywood, resin and chemicals burn. Welding is not allowed without a hot work permit, clearance and a fire watch.' },
  { t: 'Negative stock', q: 'SAP shows negative stock for an item. What does it mean and what do you do?', o: ['No problem', 'The issue was probably posted before the GR. Check pending GRN, late posting and wrong batch, and get it corrected with a proper posting', 'Delete the item', 'Adjust it against another item'], a: 1, e: 'Negative stock means something was posted in the wrong order. Find the root cause and fix it with the correct document.' },
  { t: 'Space', q: 'The store has no space and many dead items are lying around. What do you do?', o: ['Ask for a new godown', 'Make an ageing/dead list (365+ days), get dept sign-off, decide return/sell/scrap, free the space and update locations', 'Stack everything higher', 'Throw dead items outside'], a: 1, e: 'Remove the useless material first, then ask for space. Dept sign-off and the proper disposal process are a must.' }
];
  const SC = { hi: SC_HI0.concat(SC_NEW_HI), en: SC_EN_ORIG.concat(SC_NEW_EN) };
  function dynSc() {
    const out = [];
    try {
      const sl = pool(true).filter(x => x.m.k === 'nm' || x.m.k === 'dd');
      if (sl.length) {
        const x = sl[Math.floor(Math.random() * sl.length)], it = x.it, d = Math.floor((Date.now() - x.m.last) / DAY), u = uomFor(it.sap) || '';
        out.push({ d: {
          hi: { t: 'Aapke store se', q: '"' + it.name + '" ' + d + ' din se issue nahi hua. Stock ' + it.curr_stock + ' ' + u + ' bin ' + U(it) + ' me pada hai. Best step?', o: SC.hi[1].o, a: SC.hi[1].a, e: 'Ye aapke apne ledger ka asli item hai. Dept se confirm karo, phir transfer/return ya scrap. Min/Reorder bhi review karo.' },
          en: { t: 'From your store', q: '"' + it.name + '" has not been issued for ' + d + ' days. ' + it.curr_stock + ' ' + u + ' is lying in bin ' + U(it) + '. Best step?', o: SC.en[1].o, a: SC.en[1].a, e: 'This is a real item from your own ledger. Confirm with the dept, then transfer/return or scrap. Review Min/Reorder too.' } } });
      }
    } catch (e) {}
    try {
      const al = getStockAlertItems().filter(i => lvState(i).k === 'crit');
      if (al.length) {
        const it = al[Math.floor(Math.random() * al.length)], l = lvOf(it), sn = lvStockNum(it);
        out.push({ d: {
          hi: { t: 'Aapke store se', q: '"' + it.name + '" ka stock ' + sn + ' hai, Min ' + l.min + ' se niche. Kya karoge?', o: ['Ignore karoge', 'Open PO/pending GRN aur recent usage dekh kar PR banaoge (Max ' + l.max + ' tak)', 'Max se double order do', 'Alert pause kar doge'], a: 1, e: 'Pehle check karo order pehle se chal raha hai ya nahi, phir Max tak PR. Alerts tab me Make PR se ho jata hai.' },
          en: { t: 'From your store', q: 'Stock of "' + it.name + '" is ' + sn + ', below Min ' + l.min + '. What do you do?', o: ['Ignore it', 'Check open PO/pending GRN and recent usage, then raise a PR (up to Max ' + l.max + ')', 'Order double the Max', 'Pause the alert'], a: 1, e: 'First check whether an order is already running, then raise a PR up to Max. Make PR in the Alerts tab does this for you.' } } });
      }
    } catch (e) {}
    return out;
  }

  // ================= INTERVIEW data (hi and en lists keep the same order) =================
  const QA_HI0 = [
    ['Basics', 'Store ka main kaam kya hota hai?', 'Material ko receive karna, sahi jagah store karna, record rakhna (SAP/bin card), aur zarurat par issue karna. Goal: sahi item, sahi time par, sahi quantity me, kam kharch me.'],
    ['Basics', 'FIFO aur FEFO me kya fark hai?', 'FIFO: jo pehle aaya wo pehle issue. FEFO: jiski expiry pehle hai wo pehle issue (chemical, adhesive jaise items). Dono ka maqsad purana ya expire hone wala stock waste hone se bachana hai.'],
    ['Basics', 'ABC analysis kya hai?', 'Value ke hisaab se items ko 3 group me baantna: A (kam items, zyada value, tight control), B (beech), C (zyada items, kam value, simple control). Cycle count aur slotting me bhi kaam aata hai.'],
    ['Basics', '5S kya hai aur store me kaise use hota hai?', 'Sort (faltu hatao), Set in order (har cheez ki jagah), Shine (safai), Standardize (rules/labels), Sustain (aadat banao). Store me: bin labels, clear aisle, no-location items zero karna.'],
    ['Basics', 'Bin card kya hota hai?', 'Har item ke bin par lagne wala record: date, receipt, issue, balance. Isse physical aur system stock ka milan aasani se hota hai.'],
    ['Receiving', 'GRN kya hai aur receiving me kya check karte ho?', 'Goods Receipt Note: maal aane ka record. Check: PO/challan match, qty, quality/damage, batch/expiry, packing. Mismatch par receive nahi, hold ya return aur purchase ko inform.'],
    ['Receiving', 'Over aur short delivery par kya karte ho?', 'Short: jitna aaya utna hi GRN, baaki pending PO me. Over: bina approval accept nahi, extra qty alag rakho aur purchase se confirm karo.'],
    ['Receiving', 'Quarantine / QC stock kya hota hai?', 'Jo maal check hone tak ya shaq ke saath alag rakha jata hai. QC pass hone par hi unrestricted stock me jata hai, warna reject ya vendor return.'],
    ['Inventory', 'Reorder level, Min aur Max kya hote hain?', 'Min: safety stock jisse niche nahi jana. Reorder level: jab stock yahan pahunche to order do (lead time me use hone wali qty + safety). Max: upper limit taaki zyada paisa na phanse.'],
    ['Inventory', 'Reorder level aur safety stock ka formula?', 'Reorder level = (average daily usage x lead time) + safety stock. Safety stock = (max daily usage x max lead time) - (avg daily usage x avg lead time).'],
    ['Inventory', 'EOQ kya hai?', 'Economic Order Quantity: wo order size jisme ordering cost aur holding cost ka total sabse kam ho. Formula: EOQ = root of (2 x D x S / H), D = saalana demand, S = ek order ka cost, H = ek unit ka holding cost.'],
    ['Inventory', 'Inventory turnover kaise nikalte hain?', 'Turnover = saal ka consumption (COGS) / average inventory value. Zyada turnover = maal jaldi chal raha hai. Kam turnover = slow/dead stock ka sanket.'],
    ['Inventory', 'Cycle counting aur physical verification me fark?', 'Physical verification: poore store ki ek saath ginti (saal me ek baar jaisa). Cycle counting: roz ya hafte me kuch items/bins ginna, ABC ke hisaab se. Isse accuracy saal bhar bani rehti hai.'],
    ['Inventory', 'Stock mismatch aaye to kya karoge?', 'Recount, bin/location check, pending GRN/issue slips dekho, root cause likho, phir approval ke saath adjustment posting. Bina reason ke adjust nahi.'],
    ['Inventory', 'Slow moving aur dead stock kaise handle karoge?', 'Ledger se issue date nikaal ke category banao (slow/non/dead), user dept se confirm, transfer/return/scrap decide, reorder levels kam karo, nayi purchase rokho.'],
    ['Inventory', 'Inventory accuracy % kaise nikalte hain?', 'Sahi mile items / total ginti hue items x 100. Target 98% ya zyada. Isko cycle count aur mismatch root cause se improve karte hain.'],
    ['SAP', 'Material master me store ke liye zaroori fields?', 'Material code, description, UOM, storage location, valuation, MRP data (min/reorder), batch ya serial management jahan zaruri ho.'],
    ['SAP', 'Storage location ya movement type kya hota hai?', 'Storage location: plant ke andar physical store ka code (jaise N001). Movement type: transaction ki kism (GR, GI, transfer, adjustment). Har movement ka alag accounting asar hota hai.'],
    ['SAP', 'Kaunse SAP T-codes aane chahiye?', 'MIGO: goods receipt/issue/transfer. MB51: material document list. MMBE: stock overview. MB52: warehouse stock. MI01/MI04/MI07: physical inventory document, count, difference posting. ME51N: PR, ME21N: PO, MM03: material display.'],
    ['SAP', 'PR aur PO me kya fark hai?', 'PR (Purchase Requisition): store/dept ki internal maang. PO (Purchase Order): purchase dept ka vendor ko diya gaya official order. Pehle PR, approval, phir PO.'],
    ['Gate pass', 'Returnable aur non-returnable gate pass me fark?', 'Returnable: maal wapas aana hai (repair, job work), due date aur follow-up zaruri. Non-returnable: maal permanently ja raha hai (sale, scrap, transfer). Dono me approval aur security entry chahiye.'],
    ['Safety', 'Store me safety ke 3 basic rules?', 'PPE pehno, rack ka load limit aur sahi stacking, aag/chemical ke liye SDS aur emergency exit clear rakhna. Bhaari maal ke liye sahi lifting equipment.'],
    ['Safety', 'SDS kya hota hai?', 'Safety Data Sheet: chemical ki jaankari. Hazard, handling, storage, aag ya leak me kya karna hai, first aid. Chemical godown me har chemical ki SDS paas honi chahiye.'],
    ['HR', '"Aapki sabse badi achievement store me?" ka jawab kaise do?', 'Format: Situation, Action, Result. Jaise: "Stock mismatch zyada tha, maine bin-wise cycle count + location tagging shuru ki, 2 mahine me accuracy X% se Y% hui." Numbers zaroor do.'],
    ['HR', '"Aap apne kaam me improvement kaise lete ho?"', 'Data se: moving report, mismatch list, no-location items. Phir chhote fix: slotting badalna, bin labels, daily checklist. Aur team ko train karna.'],
    ['HR', 'Interview me kaunsi galti avoid karein?', 'Bina example ke bolna, purane employer ki burai, SAP ya process ka jhoot bolna. Jo nahi aata wo seedha bolo aur seekhne ka plan batao.']
  ];
const QA_EN_ORIG = [
  ['Basics', 'What is the main job of a store?', 'To receive material, store it in the right place, keep records (SAP/bin card) and issue it when needed. Goal: the right item, at the right time, in the right quantity, at low cost.'],
  ['Basics', 'What is the difference between FIFO and FEFO?', 'FIFO: first in, first out. FEFO: the item that expires first goes out first (chemicals, adhesives and similar items). Both aim to stop old or expiring stock from being wasted.'],
  ['Basics', 'What is ABC analysis?', 'Dividing items into 3 groups by value: A (few items, high value, tight control), B (middle), C (many items, low value, simple control). It also helps with cycle counts and slotting.'],
  ['Basics', 'What is 5S and how is it used in a store?', 'Sort (remove the unwanted), Set in order (a place for everything), Shine (cleanliness), Standardize (rules/labels), Sustain (make it a habit). In a store: bin labels, clear aisles, bringing no-location items to zero.'],
  ['Basics', 'What is a bin card?', 'A record on each item\'s bin: date, receipt, issue, balance. It makes matching physical and system stock easy.'],
  ['Receiving', 'What is a GRN and what do you check while receiving?', 'Goods Receipt Note: the record of material received. Check: PO/challan match, qty, quality/damage, batch/expiry, packing. On a mismatch, do not receive; hold or return and inform purchase.'],
  ['Receiving', 'What do you do on over or short delivery?', 'Short: GRN only what arrived, the rest stays pending on the PO. Over: do not accept without approval, keep the extra qty aside and confirm with purchase.'],
  ['Receiving', 'What is quarantine / QC stock?', 'Material kept separate until it is checked or when there is doubt. Only after QC pass does it move to unrestricted stock, otherwise it is rejected or returned to the vendor.'],
  ['Inventory', 'What are reorder level, Min and Max?', 'Min: the safety stock you must not go below. Reorder level: when stock reaches here, place an order (usage during lead time + safety). Max: the upper limit so money is not blocked in excess.'],
  ['Inventory', 'What is the formula for reorder level and safety stock?', 'Reorder level = (average daily usage x lead time) + safety stock. Safety stock = (max daily usage x max lead time) - (avg daily usage x avg lead time).'],
  ['Inventory', 'What is EOQ?', 'Economic Order Quantity: the order size at which the total of ordering cost and holding cost is lowest. Formula: EOQ = square root of (2 x D x S / H), where D = annual demand, S = cost of one order, H = holding cost per unit.'],
  ['Inventory', 'How do you calculate inventory turnover?', 'Turnover = annual consumption (COGS) / average inventory value. High turnover = material moves fast. Low turnover = a sign of slow/dead stock.'],
  ['Inventory', 'What is the difference between cycle counting and physical verification?', 'Physical verification: counting the whole store at once (like once a year). Cycle counting: counting some items/bins daily or weekly, based on ABC. It keeps accuracy high all year.'],
  ['Inventory', 'What will you do if a stock mismatch appears?', 'Recount, check the bin/location, look at pending GRN/issue slips, write the root cause, then post the adjustment with approval. No adjustment without a reason.'],
  ['Inventory', 'How will you handle slow moving and dead stock?', 'Use the ledger to find last issue dates and make categories (slow/non/dead), confirm with the user dept, decide transfer/return/scrap, lower reorder levels and stop new purchases.'],
  ['Inventory', 'How do you calculate inventory accuracy %?', 'Correct items / total items counted x 100. Target is 98% or more. Improve it with cycle counts and mismatch root cause analysis.'],
  ['SAP', 'Which material master fields matter for a store?', 'Material code, description, UOM, storage location, valuation, MRP data (min/reorder), and batch or serial management where needed.'],
  ['SAP', 'What are a storage location and a movement type?', 'Storage location: the code of a physical store inside a plant (like N001). Movement type: the kind of transaction (GR, GI, transfer, adjustment). Each movement has its own accounting effect.'],
  ['SAP', 'Which SAP T-codes should you know?', 'MIGO: goods receipt/issue/transfer. MB51: material document list. MMBE: stock overview. MB52: warehouse stock. MI01/MI04/MI07: physical inventory document, count, difference posting. ME51N: PR, ME21N: PO, MM03: material display.'],
  ['SAP', 'What is the difference between PR and PO?', 'PR (Purchase Requisition): the internal demand from the store/dept. PO (Purchase Order): the official order the purchase dept gives to the vendor. First PR, then approval, then PO.'],
  ['Gate pass', 'What is the difference between a returnable and non-returnable gate pass?', 'Returnable: the material is coming back (repair, job work), so a due date and follow-up are a must. Non-returnable: the material is leaving for good (sale, scrap, transfer). Both need approval and a security entry.'],
  ['Safety', 'What are 3 basic safety rules in a store?', 'Wear PPE, respect rack load limits and stack correctly, keep the SDS handy for fire/chemicals and keep emergency exits clear. Use proper lifting equipment for heavy material.'],
  ['Safety', 'What is an SDS?', 'Safety Data Sheet: information about a chemical. Hazards, handling, storage, what to do in fire or leak, first aid. Every chemical in the godown should have its SDS nearby.'],
  ['HR', 'How do you answer "What is your biggest achievement in the store?"', 'Format: Situation, Action, Result. For example: "Stock mismatch was high, I started bin-wise cycle counts + location tagging, and in 2 months accuracy went from X% to Y%." Always give numbers.'],
  ['HR', '"How do you improve your work?"', 'With data: moving report, mismatch list, no-location items. Then small fixes: changing slotting, bin labels, a daily checklist. And training the team.'],
  ['HR', 'Which mistakes should you avoid in an interview?', 'Speaking without examples, criticizing a past employer, lying about SAP or process. If you do not know something, say so directly and explain how you would learn it.']
];
const QA_NEW_HI = [
  ['Issue', 'Material issue ka sahi process kya hai?', 'Approved request/slip lo, stock aur bin check karo, FIFO/FEFO se pick karo, receiver ke sign ke saath handover karo, usi din SAP me GI post karo aur bin card update karo.'],
  ['Issue', 'SAP me Reservation kya hota hai?', 'Reservation (MB21) ek document hai jo production ya maintenance ke liye material pehle se allocate karta hai. Issue isi ke against hota hai, isse planning aur tracking saaf rehti hai.'],
  ['Issue', 'Issue me cost center ya order kyu zaruri hai?', 'Issue ka kharcha kis department ya order par jayega ye isi se tay hota hai. Galat cost center se cost report galat ho jati hai.'],
  ['Receiving', 'Challan aur invoice me kya fark hai?', 'Challan: maal ke saath aane wala delivery record (qty). Invoice: payment ka bill (rate aur tax). Receiving challan aur PO se hoti hai, invoice accounts ko jata hai.'],
  ['Receiving', '3-way match kya hota hai?', 'PO, GRN aur Invoice teeno ka milan (qty aur rate). Teeno match ho tabhi payment release hota hai.'],
  ['Inventory', 'Negative stock kyu aata hai aur kya karte ho?', 'Aksar issue GR se pehle post ho jata hai ya galat batch/location use hota hai. Pending GRN aur late posting dekho aur sahi document se correct karo, ignore nahi.'],
  ['Inventory', 'Slow, non-moving, dead aur obsolete me fark?', 'Slow: kam movement. Non-moving: kuch din (jaise 180+) koi movement nahi. Dead: bahut lamba time (365+) aur use ki umeed nahi. Obsolete: item ya model hi band, ya expire ho gaya.'],
  ['Inventory', 'Inventory carrying cost me kya kya aata hai?', 'Jagah/kiraya, bijli, manpower, insurance, paise ka byaaj, aur damage/expiry/obsolescence ka nuksan. Zyada stock ka matlab zyada carrying cost.'],
  ['Layout', 'Store layout aur slotting ke basic rules?', 'Fast items paas aur kamar ki unchai par, bhaari neeche, ek bin ek item, saaf aisle aur labels, aur maal ka flow (receiving se issue tak) seedha rakho.'],
  ['Layout', 'Location coding system kaise banate hain?', 'Zone-Rack-Level-Bin jaisa unique code (jaise A-03-2-01). Har bin par label/QR aur SAP/ledger me wahi code, taaki dhundhna aur ginti dono aasan ho.'],
  ['Layout', 'Bhaari aur halke items kaise rakhte ho?', 'Bhaari neeche aur halke upar. Sheets flat pallet par, chemical alag aur ventilated jagah par. Load limit ka dhyan rakho.'],
  ['Audit', 'Physical verification ki taiyari kaise karte ho?', 'Cut-off tay karo (ginti ke time movement nahi), pending slips/GRN clear karo, location label check karo, counter + checker ki team banao, tag/sheet do, phir variance review karo.'],
  ['Audit', 'Stock difference ka adjustment kaun approve karta hai?', 'Policy ke hisaab se: recount, reason likhna, phir supervisor ya finance ki approval (limit ke upar zyada level). Uske baad SAP me difference post hota hai (MI07).'],
  ['Audit', 'Audit me aam taur par kya findings aati hain?', 'Items ka location nahi, stock mismatch, expired ya dead stock, documents ki kami, aur unsafe storage. Inhe pehle se theek rakhna best hai.'],
  ['KPIs', 'Store ke important KPIs kaunse hain?', 'Inventory accuracy, inventory turnover, stockout rate, fill rate, dead stock %, GRN turnaround time aur issue lead time.'],
  ['KPIs', 'Fill rate (service level) kya hai?', 'Stock se jitni requests poori hui / kul requests x 100. Ye batata hai ki user ko maal time par mila ya nahi.'],
  ['KPIs', 'Stockout kaise kam karte ho?', 'Sahi reorder level, usage ka track, lead time ka buffer, vendor follow-up aur critical items ke alerts. Item-wise safety stock ko review karte raho.'],
  ['SAP', 'Batch management kya hai?', 'Har lot ka alag record (batch no., expiry, QC). Isse traceability milti hai aur FEFO follow karna aasan hota hai.'],
  ['SAP', 'Kuch aam movement types batao.', '101: PO ke against GR. 122: vendor ko return. 201: cost center ko issue. 261: production order ko issue. 311: ek storage location se doosre me transfer. 551: scrapping. 701/702: physical inventory difference.'],
  ['SAP', 'Unrestricted, Quality Inspection aur Blocked stock me fark?', 'Unrestricted: use ke liye taiyar. Quality Inspection: QC check chal raha hai. Blocked: use nahi ho sakta (damage ya hold).'],
  ['Safety', 'PPE kya hai aur store me kaunse use hote hain?', 'Personal Protective Equipment: helmet, safety shoes, gloves, mask, goggles aur hi-vis jacket. Kaam ke hisaab se sahi PPE pehenna zaruri hai.'],
  ['Safety', 'Store me fire safety ke basic kadam?', 'Extinguisher chalu aur accessible, no smoking, hot work permit, safe electrical wiring, clear exit aur fire drill. Plywood, resin aur chemical jalne wale hain.'],
  ['Plywood', 'Plywood/boards ko store kaise karte hain?', 'Sookhi aur dhaki jagah par, flat pallet par, same size saath me aur spacer ke saath. Zameen aur nami se door rakho taaki warping ya fungus na ho.'],
  ['Plywood', 'Resin/adhesive ko kaise handle karte ho?', 'SDS dekho, sealed container, garmi/aag se door, achhi ventilation, label aur expiry (FEFO), spill kit aur PPE ke saath.'],
  ['Plywood', 'Nami (moisture) ka plywood par kya asar hota hai?', 'Sujan, fungus aur layer alag hona (delamination). Isliye dhaka hua, ventilated aur floor se upar storage rakho, aur baarish ke leak check karte raho.'],
  ['HR', '"Pressure me kaam kaise karte ho?"', 'Example ke saath bolo: priority tay ki, team ko inform kiya, record rakha aur kaam time par khatam kiya. Format: Situation, Action, Result.'],
  ['HR', '"Aapko ye job kyu chahiye?"', 'Apni skills ko company ki zarurat se jodo: SAP, stock accuracy, safety, plywood industry ka anubhav. Saath me seekhne ki iccha batao.'],
  ['HR', '"Pehle 30 din me aap kya karoge?"', 'Layout aur SAP reports samjho, moving report aur no-location items check karo, chhote quick wins pakdo, aur samajhne se pehle bade badlav mat karo.']
];
const QA_NEW_EN = [
  ['Issue', 'What is the correct material issue process?', 'Take an approved request/slip, check stock and bin, pick by FIFO/FEFO, hand over with the receiver\'s signature, post GI in SAP the same day and update the bin card.'],
  ['Issue', 'What is a Reservation in SAP?', 'A Reservation (MB21) is a document that allocates material in advance for production or maintenance. The issue is made against it, which keeps planning and tracking clean.'],
  ['Issue', 'Why is a cost center or order needed in an issue?', 'It decides which department or order bears the cost of the issue. A wrong cost center makes the cost report wrong.'],
  ['Receiving', 'What is the difference between a challan and an invoice?', 'Challan: the delivery record (qty) that comes with the material. Invoice: the bill for payment (rate and tax). Receiving is done against the challan and PO; the invoice goes to accounts.'],
  ['Receiving', 'What is a 3-way match?', 'Matching PO, GRN and Invoice (qty and rate). Payment is released only when all three match.'],
  ['Inventory', 'Why does negative stock appear and what do you do?', 'Often an issue gets posted before the GR, or a wrong batch/location is used. Check pending GRN and late postings and correct it with the right document; do not ignore it.'],
  ['Inventory', 'Difference between slow, non-moving, dead and obsolete?', 'Slow: low movement. Non-moving: no movement for some days (like 180+). Dead: a very long time (365+) with no hope of use. Obsolete: the item or model itself is discontinued, or it has expired.'],
  ['Inventory', 'What is included in inventory carrying cost?', 'Space/rent, electricity, manpower, insurance, interest on the money, and losses from damage/expiry/obsolescence. More stock means more carrying cost.'],
  ['Layout', 'What are the basic rules of store layout and slotting?', 'Fast items close and at waist height, heavy items low, one bin one item, clear aisles and labels, and a straight flow of material (receiving to issue).'],
  ['Layout', 'How do you build a location coding system?', 'A unique code like Zone-Rack-Level-Bin (e.g. A-03-2-01). A label/QR on every bin and the same code in SAP/ledger, so both finding and counting are easy.'],
  ['Layout', 'How do you place heavy and light items?', 'Heavy at the bottom, light on top. Sheets flat on pallets, chemicals in a separate ventilated area. Respect the load limit.'],
  ['Audit', 'How do you prepare for a physical verification?', 'Set the cut-off (no movement during counting), clear pending slips/GRN, check location labels, form counter + checker teams, issue tags/sheets, then review variances.'],
  ['Audit', 'Who approves a stock difference adjustment?', 'As per policy: recount, write the reason, then supervisor or finance approval (higher levels above a limit). After that the difference is posted in SAP (MI07).'],
  ['Audit', 'What findings usually come up in an audit?', 'Items with no location, stock mismatch, expired or dead stock, missing documents and unsafe storage. It is best to keep these fixed beforehand.'],
  ['KPIs', 'Which KPIs matter for a store?', 'Inventory accuracy, inventory turnover, stockout rate, fill rate, dead stock %, GRN turnaround time and issue lead time.'],
  ['KPIs', 'What is fill rate (service level)?', 'Requests fulfilled from stock / total requests x 100. It tells you whether users got material on time.'],
  ['KPIs', 'How do you reduce stockouts?', 'Correct reorder levels, tracking usage, a lead time buffer, vendor follow-up and alerts for critical items. Keep reviewing safety stock item by item.'],
  ['SAP', 'What is batch management?', 'A separate record for every lot (batch no., expiry, QC). It gives traceability and makes FEFO easier to follow.'],
  ['SAP', 'Name some common movement types.', '101: GR against PO. 122: return to vendor. 201: issue to cost center. 261: issue to production order. 311: transfer from one storage location to another. 551: scrapping. 701/702: physical inventory difference.'],
  ['SAP', 'What is the difference between Unrestricted, Quality Inspection and Blocked stock?', 'Unrestricted: ready for use. Quality Inspection: QC check in progress. Blocked: cannot be used (damage or hold).'],
  ['Safety', 'What is PPE and which items are used in a store?', 'Personal Protective Equipment: helmet, safety shoes, gloves, mask, goggles and hi-vis jacket. Wear the right PPE for the job.'],
  ['Safety', 'What are the basic fire safety steps in a store?', 'Working and accessible extinguishers, no smoking, hot work permit, safe electrical wiring, clear exits and fire drills. Plywood, resin and chemicals burn.'],
  ['Plywood', 'How do you store plywood/boards?', 'In a dry, covered area, flat on pallets, same sizes together with spacers. Keep them away from the floor and moisture so they do not warp or grow fungus.'],
  ['Plywood', 'How do you handle resin/adhesive?', 'Check the SDS, keep containers sealed, away from heat/fire, with good ventilation, labels and expiry (FEFO), a spill kit and PPE.'],
  ['Plywood', 'What does moisture do to plywood?', 'Swelling, fungus and delamination (layers separating). So keep storage covered, ventilated and off the floor, and keep checking for rain leaks.'],
  ['HR', '"How do you work under pressure?"', 'Answer with an example: set priorities, informed the team, kept records and finished on time. Format: Situation, Action, Result.'],
  ['HR', '"Why do you want this job?"', 'Link your skills to the company\'s need: SAP, stock accuracy, safety, plywood industry experience. Also show your willingness to learn.'],
  ['HR', '"What will you do in your first 30 days?"', 'Understand the layout and SAP reports, check the moving report and no-location items, pick a few small quick wins, and avoid big changes before you understand things.']
];
  const QA = { hi: QA_HI0.concat(QA_NEW_HI), en: QA_EN_ORIG.concat(QA_NEW_EN) };

  // ================= UPDATES (live news) =================
  const TOP = {
    inv: { l: 'Inventory', q: 'inventory management OR warehouse operations OR stock accuracy' },
    sc: { l: 'Supply chain', q: 'supply chain India logistics' },
    sap: { l: 'SAP', q: 'SAP S/4HANA inventory materials management' },
    saf: { l: 'Safety', q: 'warehouse safety OR chemical storage OR godown fire India' },
    ind: { l: 'Plywood / Panel', q: 'plywood OR "wood panel" OR MDF industry India' },
    pnl: { l: 'MDF / PB lines', q: 'MDF OR "particle board" OR "thin MDF" production line machinery' }
  };
  const SEED = [
    { t: ['Inventory turns badhe, SKU kam hue', 'Inventory turns up, SKU count down'], s: 'MMH', l: 'https://www.mmh.com/article/warehouse_dc_operations_survey_2026_inventory_improvements_in_focus/technology', ts: Date.UTC(2026, 11, 20), d: ['2026 Warehouse/DC survey: average inventory turns 7.2 (pichle saal 6.3), average SKU count 8,987 (pehle 9,565).', '2026 Warehouse/DC survey: average inventory turns 7.2 (6.3 last year), average SKU count 8,987 (9,565 before).'] },
    { t: ['Inventory accuracy ko zyada track kiya ja raha hai', 'Inventory accuracy is tracked more widely'], s: 'SCMR', l: 'https://www.scmr.com/article/2026-warehouse-dc-operations-survey-inventory-improvements-in-focus/news', ts: Date.UTC(2026, 11, 20), d: ['Inventory accuracy metric use karne wale 76% se badh kar 83% ho gaye.', 'The share using inventory accuracy as a metric rose from 76% to 83%.'] },
    { t: ['Paper picking wapas badhi, RF scanners bhi', 'Paper picking is back up, and so are RF scanners'], s: 'MMH', l: 'https://www.mmh.com/article/warehouse_dc_operations_survey_2026_inventory_improvements_in_focus/E-commerce', ts: Date.UTC(2026, 11, 20), d: ['Paper-based picking 40% se 55%, RF handheld use 51% se 61%.', 'Paper-based picking went from 40% to 55%, RF handheld use from 51% to 61%.'] },
    { t: ['Sabse badi chunauti: supply disruption', 'Biggest challenge: supply disruption'], s: 'Unleashed', l: 'https://www.unleashedsoftware.com/blog/iot-mean-inventory-management', ts: Date.UTC(2026, 11, 20), d: ['60% respondents ne supply chain disruption ko sabse bada risk bataya.', '60% of respondents named supply chain disruption as the biggest risk.'] }
  ];
  const pk = v => Array.isArray(v) ? v[S.lang === 'en' ? 1 : 0] : v;
  const TIPS = [
    [/accuracy|cycle count|audit|stocktak/i, 'Interview tip: inventory accuracy % aur cycle count ka formula ratt lo.', 'Interview tip: memorise the inventory accuracy % and cycle count formulas.'],
    [/slow|dead|obsolete|excess|overstock/i, 'Seedha aapke Moving report aur Recall drill se judta hai.', 'This connects directly to your Moving report and the Recall drill.'],
    [/disruption|shortage|tariff|delay|port|freight|shipping/i, 'Safety stock, lead time aur alternate vendor par sawal aa sakte hain.', 'Expect questions on safety stock, lead time and alternate vendors.'],
    [/sap|s\/4|erp/i, 'SAP ke naye features ka naam jaan lo, interview me impression padta hai.', 'Know the names of new SAP features; it leaves an impression in interviews.'],
    [/safety|fire|chemical|hazard|accident|blast/i, 'Safety rules aur SDS ka example taiyaar rakho. Chemical godown ke liye relevant.', 'Keep an example of safety rules and SDS ready. Relevant for the chemical godown.'],
    [/rfid|barcode|scanner|automation|robot|ai\b|vision|drone/i, 'Future skill: barcode/QR location tagging saaf rakho, tabhi automation chalega.', 'Future skill: keep barcode/QR location tagging clean, only then does automation work.'],
    [/plywood|mdf|panel|timber|wood|laminate|resin|formaldehyde/i, 'Aapke industry ki khabar. Raw material ke daam aur supply par nazar rakho.', 'News from your own industry. Watch raw material prices and supply.'],
    [/inventory|stock|warehouse/i, 'Interview me current trend ki tarah bol sakte ho, source ka naam saath me.', 'You can mention it as a current trend in an interview, along with the source name.']
  ];
  const tipFor = t => { const r = TIPS.find(x => x[0].test(t)); return r ? tr(r[1], r[2]) : tr('Industry ka update. Interview me current affairs ki tarah kaam aayega.', 'An industry update. It works like current affairs in an interview.'); };
  const ago = ts => {
    const m = Math.floor((Date.now() - ts) / 6e4), en = S.lang === 'en';
    if (m < 2) return en ? 'just now' : 'abhi';
    if (m < 60) return en ? m + ' min ago' : m + ' min pehle';
    const h = Math.floor(m / 60); if (h < 24) return en ? h + ' h ago' : h + ' ghante pehle';
    const d = Math.floor(h / 24);
    return d < 30 ? (en ? d + ' d ago' : d + ' din pehle') : new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };
  const txt = h => { try { return (new DOMParser().parseFromString(h || '', 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim(); } catch (e) { return ''; } };
  const gnews = q => 'https://news.google.com/rss/search?q=' + encodeURIComponent(q + ' when:14d') + '&hl=en-IN&gl=IN&ceid=IN:en';
  const tmo = (u, o, ms) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms || 9000); return fetch(u, Object.assign({ signal: c.signal }, o)).finally(() => clearTimeout(t)); };
  const split = t => { const k = t.lastIndexOf(' - '); return k > 0 ? [t.slice(0, k), t.slice(k + 3)] : [t, '']; };
  function norm(arr) {
    const seen = new Set(), out = [];
    arr.forEach(x => {
      const t = txt(x.t).trim(), k = t.toLowerCase().slice(0, 70);
      if (!t || !/^https?:/i.test(x.l || '') || seen.has(k)) return;
      seen.add(k);
      let d = txt(x.d); if (d.toLowerCase().startsWith(t.toLowerCase().slice(0, 30)) || d.length < 40) d = '';
      out.push({ t, s: txt(x.s), l: x.l, ts: x.ts || Date.now(), d: d.slice(0, 220) });
    });
    return out.sort((a, b) => b.ts - a.ts);
  }
  async function viaApi(q) {                    // 1) your own Apps Script (optional, most reliable)
    if (typeof API === 'undefined' || Date.now() < (+localStorage.getItem('rcApiOff') || 0)) throw 0;
    const j = await tmo(API + '?action=getNews&q=' + encodeURIComponent(q), {}, 12000).then(r => r.json());
    if (!Array.isArray(j)) { try { localStorage.setItem('rcApiOff', String(Date.now() + 12 * HR)); } catch (e) {} throw 0; }
    return norm(j.map(x => ({ t: x.title, s: x.source, l: x.link, ts: +x.ts, d: x.desc })));
  }
  async function viaJson(q) {                   // 2) rss2json
    const j = await tmo('https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(gnews(q))).then(r => r.json());
    if (j.status !== 'ok') throw 0;
    return norm(j.items.map(x => { const p = split(x.title || ''); return { t: p[0], s: p[1], l: x.link, ts: Date.parse(String(x.pubDate).replace(' ', 'T') + 'Z'), d: x.description }; }));
  }
  async function viaXml(q) {                    // 3) allorigins (raw RSS)
    const x = await tmo('https://api.allorigins.win/raw?url=' + encodeURIComponent(gnews(q))).then(r => r.text());
    const doc = new DOMParser().parseFromString(x, 'text/xml');
    return norm([...doc.querySelectorAll('item')].map(i => {
      const g = n => (i.querySelector(n) || {}).textContent || '', p = split(g('title'));
      return { t: p[0], s: g('source') || p[1], l: g('link'), ts: Date.parse(g('pubDate')), d: g('description') };
    }));
  }
  async function pull(q) {
    for (const f of [viaApi, viaJson, viaXml]) { try { const r = await f(q); if (r && r.length) return r; } catch (e) {} }
    return [];
  }
  let nt = 'inv', nerr = '';
  const nbusy = {};
  function dot() {
    const b = $('rcOpen'); if (!b) return;
    b.classList.toggle('dot', !!S.news && Object.values(N.t).some(c => c.items && c.items.some(i => i.ts > (N.seen || 0))));
  }
  function getNews(k, force, quiet) {
    const c = N.t[k];
    if (!force && c && c.items && c.items.length && Date.now() - c.ts < 3 * HR) return Promise.resolve();
    if (nbusy[k]) return nbusy[k];
    if (!quiet) nerr = '';
    nbusy[k] = pull(TOP[k].q).then(items => {
      if (items.length) { N.t[k] = { ts: Date.now(), items: items.slice(0, 12) }; N.ts = Date.now(); sv(NK, N); nerr = ''; }
      else if (!quiet) nerr = true;
    }).catch(() => {}).finally(() => { delete nbusy[k]; dot(); if (visible() && tab === 'news' && !showSet) rend(true); });
    if (!quiet && visible() && tab === 'news') rend(true);
    return nbusy[k];
  }


  const st = document.createElement('style');
  st.textContent = `
.rc-btn{position:relative;width:34px;height:34px;border-radius:10px;background:var(--surface2);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:16px;padding:0;flex-shrink:0;-webkit-tap-highlight-color:transparent}
.rc-btn:active{border-color:var(--accent);background:rgba(37,99,235,.06)}
.rc-btn.dot::after{content:'';position:absolute;top:-3px;right:-3px;width:10px;height:10px;border-radius:50%;background:var(--red);border:2px solid var(--surface)}
#rcBk{position:fixed;inset:0;z-index:9600;display:none;align-items:stretch;justify-content:center;padding:max(10px,env(safe-area-inset-top,0px)) 0 0;background:rgba(15,23,42,.55);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}
.rc-bx{width:100%;max-width:600px;height:100%;display:flex;flex-direction:column;overflow:hidden;background:var(--surface);border:1px solid var(--border);border-bottom:0;border-radius:14px 14px 0 0;box-shadow:0 -8px 30px rgba(15,23,42,.25);animation:rcUp .3s cubic-bezier(.2,.9,.3,1.1);font-size:13px}
@keyframes rcUp{from{transform:translateY(24px) scale(.97);opacity:0}to{transform:none;opacity:1}}
.rc-bx button{font-family:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.rc-stripe{height:5px;background:linear-gradient(90deg,var(--accent),var(--accent2));flex-shrink:0}
.rc-h{display:flex;align-items:center;gap:10px;padding:14px 16px 10px;flex-shrink:0}
.rc-lg{width:36px;height:36px;border-radius:11px;background:linear-gradient(135deg,var(--accent),var(--accent2));display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 4px 10px rgba(37,99,235,.28);flex-shrink:0}
.rc-tt{flex:1;min-width:0}.rc-tt b{display:block;font-size:15px;font-weight:700;letter-spacing:-.2px}.rc-tt span{font-size:11.5px;color:var(--muted)}
.rc-i{width:40px;height:40px;border-radius:10px;border:1px solid var(--border);background:var(--surface2);color:var(--muted);font-size:14px;flex-shrink:0}
.rc-i:active{border-color:var(--accent);color:var(--accent)}.rc-i.on{background:var(--accent);border-color:var(--accent);color:#fff}
.rc-tabs{position:relative;display:grid;grid-template-columns:repeat(7,1fr);margin:0 16px 8px;padding:3px;background:var(--surface2);border:1px solid var(--border);border-radius:12px;--i:0;flex-shrink:0}
.rc-pill{position:absolute;top:3px;bottom:3px;left:3px;width:calc((100% - 6px)/7);border-radius:9px;background:var(--accent);transform:translateX(calc(var(--i)*100%));transition:transform .32s cubic-bezier(.34,1.3,.64,1);pointer-events:none}
.rc-tabs button{position:relative;z-index:1;height:44px;border:0;background:transparent;border-radius:9px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font:700 10.5px 'Inter',sans-serif;color:var(--muted);transition:color .25s;padding:0}
.rc-tabs button i{font-style:normal;font-size:16px;line-height:1}.rc-tabs button.on{color:#fff}
.rc-bd{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:4px 16px 14px;scrollbar-width:none}.rc-bd::-webkit-scrollbar{display:none}
.rc-ft{flex-shrink:0;padding:10px 16px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--border);background:var(--surface);box-shadow:0 -6px 18px rgba(15,23,42,.06)}
.rc-ft .rc-go,.rc-ft .rc-sk{margin-top:0}
.rc-pg{display:flex;gap:5px;margin-bottom:6px}.rc-pg i{flex:1;height:5px;border-radius:3px;background:var(--border);transition:background .3s}
.rc-pg i.d{background:var(--green)}.rc-pg i.x{background:var(--red)}.rc-pg i.c{background:var(--accent)}
.rc-cn{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:11px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--muted);margin-bottom:12px}
.rc-cat{font-size:10.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;padding:3px 10px;border-radius:20px;white-space:nowrap}
.rc-cat.s{background:rgba(180,83,9,.12);color:var(--amber);border:1px solid rgba(180,83,9,.25)}
.rc-cat.n{background:rgba(234,88,12,.1);color:#ea580c;border:1px solid rgba(234,88,12,.25)}
.rc-cat.d{background:rgba(220,38,38,.1);color:var(--red);border:1px solid rgba(220,38,38,.25)}
.rc-mode{font-size:10px;font-weight:700;padding:2px 8px;border-radius:20px;background:rgba(37,99,235,.1);color:var(--accent);margin-left:6px;letter-spacing:.4px}
.rc-card{position:relative;border:1.5px solid #C5EBD9;border-radius:12px;padding:16px 14px 12px;margin:10px 0 14px}
.rc-cap{position:absolute;top:-9px;left:12px;background:var(--surface);padding:0 6px;font-size:10px;font-weight:600;letter-spacing:.5px;text-transform:uppercase;color:var(--green)}
.rc-nm{font-size:15px;font-weight:600;line-height:1.4;margin-bottom:10px}
.rc-big{font:700 24px 'JetBrains Mono',monospace;letter-spacing:.5px;margin-bottom:10px;word-break:break-all}
.rc-ch{display:flex;flex-wrap:wrap;gap:6px}
.rc-pill2{display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 11px;border-radius:20px;font-size:11px;font-weight:700;white-space:nowrap}
.rc-pill2.sap{font-family:'JetBrains Mono',monospace;font-weight:600;color:var(--accent2);background:rgba(8,145,178,.08);border:1.5px solid rgba(8,145,178,.4)}
.rc-pill2.dy{color:var(--amber);background:rgba(180,83,9,.08);border:1.5px solid rgba(180,83,9,.35)}
.rc-pill2.lv{color:var(--green);background:rgba(5,150,105,.08);border:1.5px solid rgba(5,150,105,.35)}
.rc-q{font-size:14px;font-weight:700;margin-bottom:10px}
.rc-hs{display:flex;gap:8px;margin-bottom:12px}
.rc-hb{flex:1;height:44px;border-radius:10px;border:1.5px dashed rgba(37,99,235,.5);background:rgba(37,99,235,.05);color:var(--accent);font-weight:700;font-size:12.5px}
.rc-hb:active{background:rgba(37,99,235,.12)}.rc-hb:disabled{opacity:.4}
.rc-an{display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:10px;background:rgba(37,99,235,.07);border:1.5px solid rgba(37,99,235,.3);margin-bottom:12px;line-height:1.45;animation:rcUp .25s}
.rc-an i{font-style:normal;font-size:18px}.rc-an small{display:block;font-size:10.5px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--accent)}
.rc-op{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.rc-op button{position:relative;display:flex;align-items:center;gap:8px;min-height:54px;padding:6px 10px;border-radius:12px;border:1.5px solid var(--border);background:var(--surface);color:var(--text);font:600 14px 'JetBrains Mono',monospace;text-align:left;transition:transform .12s,border-color .2s,background .2s}
.rc-op button:active:not(:disabled){transform:scale(.96);border-color:var(--accent)}.rc-op button:disabled{opacity:1;cursor:default}
.rc-op b{width:26px;height:26px;border-radius:50%;background:var(--surface2);border:1px solid var(--border);color:var(--muted);display:flex;align-items:center;justify-content:center;font:700 11px 'Inter',sans-serif;flex-shrink:0}
.rc-op span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rc-op.col{grid-template-columns:1fr;gap:8px}
.rc-op.col button{font:600 13px/1.35 'Inter',sans-serif}
.rc-op.col span{white-space:normal;overflow:visible}
.rc-op.col small{display:block;font:600 10.5px 'JetBrains Mono',monospace;color:var(--accent2);margin-top:2px}
.rc-op button.ok{background:rgba(5,150,105,.1);border-color:var(--green);color:var(--green)}.rc-op button.ok b{background:var(--green);border-color:var(--green);color:#fff}
.rc-op button.bad{background:rgba(220,38,38,.08);border-color:var(--red);color:var(--red);animation:rcShake .3s}.rc-op button.bad b{background:var(--red);border-color:var(--red);color:#fff}
.rc-op button.rm{opacity:.28;text-decoration:line-through}
@keyframes rcShake{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
.rc-rs{display:flex;gap:10px;align-items:center;margin-top:14px;padding:12px;border-radius:12px;border:1.5px solid var(--c);background:color-mix(in srgb,var(--c) 8%,var(--surface));animation:rcUp .25s}
.rc-rs.ok{--c:var(--green)}.rc-rs.no{--c:var(--red)}
.rc-rs .ic{width:34px;height:34px;border-radius:50%;background:var(--c);color:#fff;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:800;flex-shrink:0}
.rc-rs strong{display:block;color:var(--c);font-size:13.5px}.rc-rs span{font-size:12px;color:var(--muted);line-height:1.4}
.rc-go{width:100%;height:48px;margin-top:12px;border:0;border-radius:14px;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;font-weight:700;font-size:14px;box-shadow:0 8px 20px rgba(37,99,235,.3)}.rc-go:active{transform:scale(.98)}
.rc-gh{height:48px;border-radius:14px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-weight:700;font-size:13px}.rc-gh:active{border-color:var(--accent);color:var(--accent)}
.rc-two{display:grid;grid-template-columns:1fr 2fr;gap:8px}.rc-two .rc-go{margin-top:0}
.rc-two.e{grid-template-columns:1fr 1fr}
.rc-gn{background:var(--green)!important;box-shadow:0 8px 20px rgba(5,150,105,.3)!important}
.rc-sk{display:flex;gap:8px;margin-top:14px}.rc-sk button{flex:1;height:44px;border-radius:10px;border:1px solid var(--border);background:var(--surface2);color:var(--muted);font-weight:700;font-size:12.5px}.rc-sk button:active{border-color:var(--accent);color:var(--accent)}
.rc-sts{display:grid;grid-template-columns:repeat(3,1fr);margin:6px 0 12px;border:1px solid var(--border);border-radius:12px;background:var(--surface2)}
.rc-sts div{display:flex;flex-direction:column;align-items:center;gap:1px;padding:8px 4px;border-left:1px solid var(--border)}.rc-sts div:first-child{border-left:0}
.rc-sts b{font:700 15px 'JetBrains Mono',monospace}.rc-sts span{font-size:9.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:var(--muted)}
.rc-e{padding:22px 10px 14px;text-align:center;color:var(--muted);line-height:1.6}.rc-e .big{font-size:42px;line-height:1;margin-bottom:10px}.rc-e b{display:block;color:var(--text);font-size:16px;margin-bottom:4px}
.rc-sc{text-align:center;padding:12px 0 16px}
.rc-sc .ring{width:104px;height:104px;border-radius:50%;margin:0 auto 12px;display:flex;align-items:center;justify-content:center;background:conic-gradient(var(--green) calc(var(--p)*1%),var(--border) 0)}
.rc-sc .ring div{width:84px;height:84px;border-radius:50%;background:var(--surface);display:flex;flex-direction:column;align-items:center;justify-content:center}
.rc-sc .ring b{font:700 24px 'JetBrains Mono',monospace;line-height:1}.rc-sc .ring span{font-size:10px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--muted);margin-top:3px}
.rc-sc p{font-size:14px;font-weight:600}.rc-sc small{display:block;color:var(--muted);margin-top:3px}
.rc-ls{border:1px solid var(--border);border-radius:12px;overflow:hidden}
.rc-ls div{display:flex;align-items:center;gap:8px;padding:9px 10px;border-top:1px solid var(--border)}.rc-ls div:first-child{border-top:0}
.rc-ls .m{width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#fff;flex-shrink:0}
.rc-fl{list-style:none;margin:0;padding:0}
.rc-fl li{position:relative;padding:0 0 8px 36px}
.rc-fl li:not(:last-child)::before{content:'';position:absolute;left:12px;top:30px;bottom:0;width:2px;background:var(--border)}
.rc-fl summary,.rc-fl li>div{display:block;list-style:none;cursor:pointer;min-height:40px;padding:10px;border:1px solid var(--border);border-radius:10px;background:var(--surface);font-weight:700}
.rc-fl summary::-webkit-details-marker{display:none}
.rc-fl summary::after{content:'▾';float:right;color:var(--muted)}.rc-fl details[open] summary::after{content:'▴'}
.rc-fl b{position:absolute;left:0;top:7px;width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--green);color:#fff;font-size:12px}
.rc-fl p{margin:4px 0 0;padding:6px 10px;font-size:13px;line-height:1.5}
.rc-fl em{display:block;margin-top:4px;font:600 11px 'JetBrains Mono',monospace;color:var(--accent2)}
.rc-warn{margin-top:4px;border-left:3px solid var(--red)}
.rc-ls .m.ok{background:var(--green)}.rc-ls .m.no{background:var(--red)}
.rc-ls .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}.rc-ls .n{font-size:11px;font-weight:700;color:var(--muted);white-space:nowrap}
.rc-set{display:flex;flex-direction:column;gap:8px}
.rc-r{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--border);border-radius:12px;background:var(--surface2)}
.rc-r div{min-width:0}.rc-r b{display:block;font-size:13px;font-weight:600}.rc-r small{display:block;font-size:11px;color:var(--muted);margin-top:1px}
.rc-r select,.rc-r input[type=time]{height:42px;border:1.5px solid var(--border);border-radius:9px;padding:0 8px;background:var(--surface);color:var(--text);font:600 16px 'Inter',sans-serif;outline:0}
.rc-r select:focus,.rc-r input[type=time]:focus{border-color:var(--accent)}
.rc-sw{position:relative;width:42px;height:24px;flex-shrink:0}.rc-sw input{opacity:0;width:0;height:0;position:absolute}
.rc-sw i{position:absolute;inset:0;background:#cbd5e1;border-radius:12px;transition:.2s;cursor:pointer}
.rc-sw i::after{content:'';position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:.2s}
.rc-sw input:checked+i{background:var(--green)}.rc-sw input:checked+i::after{transform:translateX(18px)}
.rc-sg{position:relative;display:grid;grid-template-columns:1fr 1fr;padding:3px;background:var(--surface);border:1px solid var(--border);border-radius:10px;--i:0}
.rc-sg::before{content:'';position:absolute;top:3px;bottom:3px;left:3px;width:calc(50% - 3px);border-radius:8px;background:var(--accent);transform:translateX(calc(var(--i)*100%));transition:transform .3s cubic-bezier(.34,1.3,.64,1)}
.rc-sg button{position:relative;z-index:1;height:36px;padding:0 12px;border:0;background:transparent;border-radius:8px;font-weight:700;font-size:12px;color:var(--muted);transition:color .25s}.rc-sg button.on{color:#fff}
.rc-hn{font-size:11.5px;color:var(--muted);line-height:1.5;padding:2px 4px}
.rc-note{font-size:11.5px;color:var(--muted);padding:10px 12px;border:1.5px dashed var(--border);border-radius:12px;margin:6px 0 10px;line-height:1.5}
.rc-chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:6px 0 10px}.rc-chips::-webkit-scrollbar{display:none}
.rc-chip{flex-shrink:0;height:36px;padding:0 14px;border-radius:20px;border:1.5px solid var(--border);background:var(--surface);color:var(--muted);font:700 12px 'Inter',sans-serif}
.rc-chip.on{border-color:var(--accent);color:var(--accent);background:rgba(37,99,235,.09)}
.rc-in{width:100%;height:46px;border:2px solid var(--border);border-radius:12px;background:var(--surface);color:var(--text);padding:0 12px;font:500 16px 'Inter',sans-serif;margin-bottom:10px;outline:0}
.rc-in:focus,.rc-ta:focus{border-color:var(--accent)}
.rc-ta{width:100%;min-height:70px;border:2px solid var(--border);border-radius:12px;background:var(--surface);color:var(--text);padding:10px;font:500 16px 'Inter',sans-serif;resize:vertical;outline:0;margin-top:10px}
.rc-box{border:1px solid var(--border);border-radius:14px;padding:14px;margin-bottom:10px;background:var(--surface)}
.rc-tag{display:inline-block;font:700 10px 'Inter',sans-serif;letter-spacing:.5px;text-transform:uppercase;padding:2px 9px;border-radius:20px;color:var(--accent2);border:1.5px solid rgba(8,145,178,.4);background:rgba(8,145,178,.09);margin-bottom:8px}
.rc-box h4{font-size:15px;line-height:1.4;margin-bottom:10px}
.rc-ex{margin-top:6px;padding:10px 12px;border-radius:12px;border:1.5px solid var(--accent);background:rgba(37,99,235,.07);font-size:13px;line-height:1.5;animation:rcUp .25s}
.rc-ex small{display:block;font:700 10px 'Inter',sans-serif;letter-spacing:.5px;text-transform:uppercase;color:var(--accent);margin-bottom:3px}
.rc-idea{padding:8px 10px;margin-top:6px;border-radius:10px;background:var(--surface2);font-size:12.5px;display:flex;gap:8px;justify-content:space-between}
.rc-idea{align-items:center}.rc-idea button{border:0;background:none;color:var(--red);min-width:40px;height:40px;font-size:15px}
.rc-qa{border:1px solid var(--border);border-radius:14px;background:var(--surface);margin-bottom:8px;overflow:hidden}
.rc-qa.k{border-color:rgba(5,150,105,.5)}
.rc-qh{padding:12px;cursor:pointer;display:flex;gap:8px;align-items:flex-start;font-weight:600}.rc-qh span{flex:1}
.rc-ans{display:none;padding:0 12px 12px;font-size:13px;line-height:1.5}.rc-qa.o .rc-ans{display:block}
.rc-yn{display:flex;gap:8px;margin-top:10px}.rc-yn button{flex:1;height:46px;border-radius:12px;font-weight:700;font-size:13px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text)}
.rc-yn .y{background:var(--green);border-color:var(--green);color:#fff}.rc-yn .n{border-color:var(--red);color:var(--red)}
.rc-nw{border:1px solid var(--border);border-radius:14px;background:var(--surface);padding:12px;margin-bottom:8px}
.rc-nw b{display:block;font-size:13.5px;line-height:1.4;margin-bottom:4px}.rc-nw p{font-size:12.5px;color:var(--muted);line-height:1.45}
.rc-nm2{display:flex;gap:8px;align-items:center;font-size:11px;color:var(--muted);font-weight:600;margin-bottom:6px}
.rc-nm2 em{font-style:normal;color:var(--accent2);font-weight:700}
.rc-us{margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(5,150,105,.09);font-size:12px;line-height:1.4}
.rc-nw a{display:inline-block;margin-top:6px;font:700 11.5px 'Inter',sans-serif;color:var(--accent);text-decoration:none}
.rc-sp{display:inline-block;width:12px;height:12px;border-radius:50%;border:2px solid var(--border);border-top-color:var(--accent);animation:rcSp .8s linear infinite;vertical-align:-2px;margin-right:5px}
@keyframes rcSp{to{transform:rotate(360deg)}}
.rc-st{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11.5px;color:var(--muted);margin-bottom:10px}
.rc-st button{height:36px;padding:0 12px;border-radius:9px;border:1.5px solid var(--accent);background:rgba(37,99,235,.07);color:var(--accent);font-weight:700;font-size:12px}
.rc-err{font-size:12px;color:var(--amber);background:rgba(180,83,9,.1);border-radius:10px;padding:8px 10px;margin-bottom:10px}
@media(max-width:380px){.rc-op{gap:8px}.rc-op button{font-size:13px;padding:0 8px}}
@media(max-height:640px){.rc-op button{min-height:46px}.rc-nm{font-size:14px}}
.rc-sg.t3{grid-template-columns:repeat(3,1fr)}.rc-sg.t3::before{width:calc((100% - 6px)/3)}
.rc-stb{height:38px;padding:0 14px;border-radius:10px;border:1.5px solid var(--border);background:var(--surface2);color:var(--muted);font:700 12px 'Inter',sans-serif}
.rc-stb.on{border-color:#f59e0b;color:#b45309;background:rgba(245,158,11,.13)}
.rc-tm{font:700 15px 'JetBrains Mono',monospace;color:var(--accent2);margin-bottom:8px}.rc-tm.low{color:var(--red)}
.rc-rl{display:flex;justify-content:space-between;font-size:10.5px;font-weight:700;color:var(--muted);margin:0 2px 6px}
.rc-rate{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}
.rc-rate button{height:48px;border-radius:12px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font:700 16px 'JetBrains Mono',monospace}.rc-rate button:active{border-color:var(--accent);color:var(--accent)}
.rc-ls .m{font-size:11px}
@media(max-width:420px){.rc-tabs button{font-size:9.5px}.rc-tabs{margin-left:12px;margin-right:12px}}
.rc-i.rc-lang{font:700 11px 'Inter',sans-serif;letter-spacing:.3px}
.rc-bx button,.rc-chip,.rc-qh{touch-action:manipulation}
.rc-qh{min-height:48px;align-items:center}
.rc-pbar{height:6px;border-radius:3px;background:var(--border);overflow:hidden;margin:6px 0 8px}.rc-pbar i{display:block;height:100%;background:var(--green);border-radius:3px;transition:width .3s}
.rc-toast{position:fixed;left:50%;bottom:calc(90px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);max-width:90%;background:var(--text);color:var(--surface);padding:9px 16px;border-radius:20px;font:600 12.5px 'Inter',sans-serif;z-index:9700;box-shadow:0 6px 18px rgba(0,0,0,.25);animation:rcUp .2s}
.rc-bx.big .rc-nm{font-size:18px}.rc-bx.big .rc-q{font-size:16px}.rc-bx.big .rc-box h4{font-size:17px;line-height:1.45}.rc-bx.big .rc-qh{font-size:15px}
.rc-bx.big .rc-ans,.rc-bx.big .rc-ex,.rc-bx.big .rc-an,.rc-bx.big .rc-rs span{font-size:15px}.rc-bx.big .rc-op.col button{font-size:15px}
.rc-bx.big .rc-nw b{font-size:15.5px}.rc-bx.big .rc-nw p,.rc-bx.big .rc-us,.rc-bx.big .rc-note,.rc-bx.big .rc-hn,.rc-bx.big .rc-r small{font-size:13.5px}.rc-bx.big .rc-r b{font-size:14.5px}
@media(min-width:700px){#rcBk{align-items:center;padding:20px!important}.rc-bx{height:min(780px,100%);border-radius:16px;border-bottom:1px solid var(--border)}}
@media(max-width:380px){.rc-r{flex-wrap:wrap}.rc-tabs button{font-size:10px}.rc-h{padding:12px 12px 8px}.rc-bd{padding:4px 12px 12px}.rc-ft{padding-left:12px;padding-right:12px}}
.rc-mic{display:flex;gap:10px;align-items:center;margin-top:8px}.rc-mic button{height:44px;padding:0 16px;border-radius:12px;border:1.5px solid var(--accent);background:rgba(37,99,235,.07);color:var(--accent);font:700 13px 'Inter',sans-serif}.rc-mic button.on{background:var(--red);border-color:var(--red);color:#fff;animation:rcPulse 1.2s infinite}.rc-mic span{font-size:12px;color:var(--muted)}
.rc-mine{margin-top:0;border-color:var(--border);background:var(--surface2)}.rc-mine small{color:var(--muted)}.rc-rate button.sug{border-color:var(--green);color:var(--green);background:rgba(5,150,105,.08)}
@keyframes rcPulse{0%,100%{opacity:1}50%{opacity:.65}}
.rc-bx{border-radius:20px 20px 0 0}.rc-stripe{height:4px}
.rc-tabs{border-radius:14px}.rc-pill{border-radius:11px;box-shadow:0 4px 10px rgba(37,99,235,.3)}
.rc-card{border:1.5px solid var(--border);border-radius:16px;padding:18px 16px 14px;background:linear-gradient(180deg,var(--surface),var(--surface2));box-shadow:0 6px 18px rgba(15,23,42,.07)}
.rc-cap{background:var(--accent);color:#fff;border-radius:20px;padding:2px 10px;top:-11px;left:14px;letter-spacing:.6px}
.rc-card .rc-nm{font-size:17px;line-height:1.45;font-weight:700;letter-spacing:-.1px}
.rc-ta{min-height:120px;background:var(--surface2);border-radius:14px;line-height:1.5;margin-top:12px}.rc-ta:focus{background:var(--surface);box-shadow:0 0 0 4px rgba(37,99,235,.12)}
.rc-wc{margin-left:auto;font-style:normal;font-size:11px;font-weight:700;color:var(--muted)}
.rc-va{margin-top:12px;border:1.5px solid var(--border);border-radius:18px;background:var(--surface);overflow:hidden;transition:border-color .2s,box-shadow .2s}
.rc-va:focus-within{border-color:var(--accent);box-shadow:0 0 0 4px rgba(37,99,235,.12)}
.rc-va.on{border-color:var(--red);box-shadow:0 0 0 4px rgba(220,38,38,.12)}
.rc-va .rc-ta{display:block;margin:0;border:0;border-radius:0;background:transparent;box-shadow:none;padding:14px}
.rc-vb{display:flex;align-items:center;gap:12px;padding:10px 12px;border-top:1px solid var(--border);background:var(--surface2)}
.rc-vm{flex:none;width:48px;height:48px;border-radius:50%;border:0;display:flex;align-items:center;justify-content:center;background:var(--accent);color:#fff;box-shadow:0 4px 12px rgba(37,99,235,.35);cursor:pointer}
.rc-vm:active{transform:scale(.94)}
.rc-va.on .rc-vm{background:var(--red);animation:rcRing 1.4s infinite}
.rc-vt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.rc-vt b{font:700 13.5px 'Inter',sans-serif;color:var(--text)}.rc-vt span{font-size:11.5px;color:var(--muted);line-height:1.35}
.rc-va.on .rc-vt b{color:var(--red)}
.rc-vw{display:none;align-items:center;gap:3px;height:20px}.rc-va.on .rc-vw{display:flex}
.rc-vw s{width:3px;height:6px;border-radius:2px;background:var(--red);animation:rcWave .9s ease-in-out infinite}.rc-vw s:nth-child(2){animation-delay:.15s}.rc-vw s:nth-child(3){animation-delay:.3s}.rc-vw s:nth-child(4){animation-delay:.45s}
@keyframes rcWave{0%,100%{height:6px}50%{height:20px}}
@keyframes rcRing{0%{box-shadow:0 0 0 0 rgba(220,38,38,.45)}100%{box-shadow:0 0 0 12px rgba(220,38,38,0)}}
.rc-tabs button:not(.on),.rc-sg button:not(.on),.rc-chip:not(.on),.rc-sk button{color:var(--text);opacity:.82}
.rc-chip:not(.on),.rc-sk button,.rc-gh{border-width:1.5px;border-color:rgba(100,116,139,.45)}
.rc-sts span,.rc-cn{font-weight:800}.rc-sts b{font-size:16px}
.rc-hn,.rc-note{font-weight:500}.rc-chip.on{border-width:2px}
.rc-sbm{display:grid;grid-template-columns:1fr 2fr;gap:8px}.rc-sbm .rc-go,.rc-sbm .rc-gh{margin-top:0}
.rc-vd{display:flex;gap:12px;align-items:center;margin:12px 0 10px;padding:12px 14px;border-radius:14px;border:1.5px solid var(--c);background:color-mix(in srgb,var(--c) 9%,var(--surface));animation:rcUp .25s}
.rc-vd.ok{--c:var(--green)}.rc-vd.mid{--c:var(--amber)}.rc-vd.no{--c:var(--red)}
.rc-vd .ic{font-size:26px;line-height:1}.rc-vd strong{display:block;font-size:15px;color:var(--c)}.rc-vd span{font-size:12px;color:var(--muted)}
.rc-kw{display:grid;gap:8px;margin-bottom:10px}.rc-kw small{display:block;font:700 10px 'Inter',sans-serif;letter-spacing:.5px;text-transform:uppercase;color:var(--muted);margin-bottom:4px}
.rc-kw i{display:inline-block;font:600 12px 'Inter',sans-serif;font-style:normal;padding:3px 10px;border-radius:20px;margin:0 6px 6px 0}
.rc-kw i.y{background:rgba(5,150,105,.12);color:var(--green);border:1px solid rgba(5,150,105,.3)}.rc-kw i.n{background:rgba(220,38,38,.09);color:var(--red);border:1px solid rgba(220,38,38,.25)}
.rc-mine{white-space:pre-wrap}
.rc-rate button{height:44px}.rc-rate button.sel{background:var(--accent);border-color:var(--accent);color:#fff;box-shadow:0 6px 14px rgba(37,99,235,.3)}
.rc-go,.rc-gh{height:50px;border-radius:14px}.rc-go{letter-spacing:.2px}.rc-two,.rc-sbm{align-items:stretch}.rc-ft .rc-two .rc-go,.rc-ft .rc-two .rc-gh,.rc-ft .rc-sbm .rc-go,.rc-ft .rc-sbm .rc-gh{margin-top:0;height:50px}.rc-ft .rc-rate+.rc-go{margin-top:10px}
.rc-qa{border-radius:16px;box-shadow:0 2px 8px rgba(15,23,42,.05)}.rc-op button{border-radius:14px;box-shadow:0 2px 6px rgba(15,23,42,.05)}
.rc-box{border-radius:16px;box-shadow:0 4px 14px rgba(15,23,42,.06)}.rc-chip{box-shadow:0 1px 3px rgba(15,23,42,.05)}.rc-yn button{height:50px;border-radius:14px}
.rc-sg.t4{grid-template-columns:repeat(4,1fr)}.rc-sg.t4::before{width:calc((100% - 6px)/4)}.rc-sg.t4 button{padding:0 2px;font-size:11.5px}
.rc-src{display:inline-block;font:700 11px 'Inter',sans-serif;color:var(--accent);text-decoration:none;word-break:break-word;line-height:1.4}.rc-src.g{color:var(--muted);font-weight:600}
.rc-wp{display:inline-block;font:600 11.5px 'Inter',sans-serif;font-style:normal;padding:4px 10px;border-radius:20px;margin:6px 6px 0 0;background:rgba(8,145,178,.09);color:var(--accent2);border:1px solid rgba(8,145,178,.3)}
.rc-fact{margin:12px 0 4px;padding:12px 14px;border-radius:14px;border:1.5px solid rgba(180,83,9,.35);background:rgba(180,83,9,.07);font-size:13px;line-height:1.5}.rc-fact small{display:block;font:700 10px 'Inter',sans-serif;letter-spacing:.5px;text-transform:uppercase;color:var(--amber);margin-bottom:4px}
.rc-bx.big .rc-fact,.rc-bx.big .rc-src{font-size:14.5px}
@media(max-width:420px){.rc-tabs{margin-left:10px;margin-right:10px}.rc-tabs button{font-size:9px;letter-spacing:-.2px;min-width:0}.rc-tabs button i{font-size:15px}.rc-sg.t4 button{font-size:10.5px}}
@media(max-width:340px){.rc-tabs button{font-size:8px}}
@media(prefers-reduced-motion:reduce){.rc-bx,.rc-an,.rc-rs,.rc-ex,.rc-toast{animation:none!important}.rc-pill,.rc-sg::before,.rc-pg i,.rc-pbar i{transition:none!important}}`;
  document.head.appendChild(st);
  document.body.insertAdjacentHTML('beforeend', '<div id="rcBk"><div class="rc-bx" id="rcBx"></div></div>');
  const bx = $('rcBx'), gp = k => GAP[k] === 1 ? tr('kal', 'tomorrow') : tr(GAP[k] + ' din baad', 'in ' + GAP[k] + ' days'), visible = () => $('rcBk').style.display === 'flex';
  const TABS = [['drill', '🧠', 'Drill'], ['brain', '🧩', 'Brainstorm'], ['iv', '💼', 'Interview'], ['prac', '🎯', 'Practice'], ['ln', '🏭', 'Lines'], ['news', '📰', 'Updates'], ['proc', '🔄', 'Process']];

  // ================= VIEWS: DRILL =================
  function statsHTML() {
    const s = D.stats, mast = Object.values(D.st).filter(x => x.l >= 3).length, acc = s.ans ? Math.round(s.ok / s.ans * 100) : 0;
    return `<div class="rc-sts"><div><b>🔥 ${live()}</b><span>${tr('Din ki streak', 'Day streak')}</span></div><div><b>${acc}%</b><span>${tr('Sahi jawab', 'Accuracy')}</span></div><div><b>${mast}</b><span>${tr('Pakke yaad', 'Mastered')}</span></div></div>`;
  }
  const trk = () => !R.free && !R.retry;
  function qView() {
    const q = R.q[R.i], cm = { sl: ['s', tr('Dheere chalne wala', 'Slow moving')], nm: ['n', tr('Na chalne wala', 'Non moving')], dd: ['d', 'Dead stock'] }[q.cat] || ['s', tr('Dheere chalne wala', 'Slow moving')];
    let h = '<div class="rc-pg">' + R.q.map((_, k) => `<i class="${k < R.i ? (R.res[k].ok ? 'd' : 'x') : k === R.i ? (R.a ? (R.res[k].ok ? 'd' : 'x') : 'c') : ''}"></i>`).join('') + '</div>';
    h += `<div class="rc-cn"><span>${tr('Sawaal', 'Question')} ${R.i + 1} / ${R.q.length}${R.free ? '<em class="rc-mode">PRACTICE</em>' : R.retry ? '<em class="rc-mode">RETRY</em>' : ''}</span><span class="rc-cat ${cm[0]}">${cm[1]}</span></div>`;
    if (q.type === 'i') h += `<div class="rc-card"><span class="rc-cap">Bin</span><div class="rc-big">${esc(q.loc)}</div><div class="rc-ch"><span class="rc-pill2 sap">${tr('Yahan ' + q.cnt + ' item stock me', q.cnt + ' item' + (q.cnt > 1 ? 's' : '') + ' in stock here')}</span></div></div>`;
    else h += `<div class="rc-card"><span class="rc-cap">Item</span><div class="rc-nm">${esc(q.name)}</div><div class="rc-ch"><span class="rc-pill2 sap">${esc(q.sap)}</span><span class="rc-pill2 dy">🕒 ${tr('Aakhri issue ' + q.days + ' din pehle', 'Last issued ' + q.days + ' days ago')}</span>${q.lv ? `<span class="rc-pill2 lv">🏅 Level ${q.lv}</span>` : ''}</div></div>`;
    if (R.h && q.an) h += `<div class="rc-an"><i>💡</i><div><small>Anchor${q.anFast ? ' · fast moving' : ''}</small><b>${esc(q.an)}</b> ${tr('isi bin me rakha hai', 'is kept in the same bin')}</div></div>`;
    if (!R.a) h += '<div class="rc-hs">' + (q.an && !R.h ? '<button class="rc-hb" data-a="hint">💡 ' + tr('Ishara dekho', 'Anchor hint') + '</button>' : '') + (!R.f ? '<button class="rc-hb" data-a="fifty">✂️ 50 : 50</button>' : '') + '</div>';
    h += `<div class="rc-q">${q.type === 'i' ? tr('Is bin me kaunsa item rakha hai?', 'Which item is kept in this bin?') : tr('📍 Ye kis bin me rakha hai?', '📍 Which bin is it kept in?')}</div><div class="rc-op${q.type === 'i' ? ' col' : ''}">` + q.o.map((o, k) => {
      const c = R.a ? (o.v === q.ans ? 'ok' : o.v === R.a ? 'bad' : '') : (R.f && q.rm && q.rm.includes(k) ? 'rm' : '');
      return `<button data-a="o" data-x="${k}" class="${c}"${R.a || c === 'rm' ? ' disabled' : ''}><b>${R.a && o.v === q.ans ? '✓' : R.a && o.v === R.a ? '✕' : LT[k]}</b><span>${esc(o.t)}${o.s ? `<small>${esc(o.s)}</small>` : ''}</span></button>`;
    }).join('') + '</div>';
    let f;
    if (R.a) {
      const r = R.res[R.i];
      h += `<div class="rc-rs ${r.ok ? 'ok' : 'no'}"><div class="ic">${r.ok ? '✓' : '✕'}</div><div><strong>${r.ok ? tr('Sahi jawab!', 'Correct!') : tr('Galat. ', 'Not quite. ') + (q.type === 'i' ? tr('Sahi item: ', 'It is ') + esc(q.name) : tr('Sahi bin: ', 'It is in ') + esc(q.loc))}</strong><span>${r.ok && r.hint ? tr('Hint liya, isliye level wahi rahega. ', 'Hint used, so the level stays. ') : ''}${trk() ? tr('Agla review: ', 'Next review: ') + gp(r.l) : tr('Sirf practice, progress save nahi hogi', 'Practice only, progress not saved')}</span></div></div>`;
      f = `<div class="rc-two"><button class="rc-gh" data-a="open">🔎 ${tr('Item kholo', 'Open item')}</button><button class="rc-go" data-a="next">${R.i === R.q.length - 1 ? tr('Result dekho', 'See result') : tr('Agla sawaal', 'Next question')} →</button></div>`;
    } else f = `<div class="rc-sk"><button data-a="snz">⏰ ${tr('Baad me yaad dilao', 'Remind me later')}</button><button data-a="skip">⏭️ ${tr('Aaj chhodo', 'Skip today')}</button></div>`;
    return { b: h, f };
  }
  function doneView() {
    const ok = R.res.filter(r => r.ok).length, p = Math.round(ok / R.q.length * 100), wrong = R.q.length - ok;
    const msg = p === 100 ? tr('Zabardast yaaddasht! 🎉', 'Perfect memory! 🎉') : p >= 60 ? tr('Badhiya, aise hi karte raho', 'Nice work, keep it up') : tr('Mushkil the. Ye jaldi dobara aayenge', 'Tough ones. They will come back soon');
    const h = `<div class="rc-sc"><div class="ring" style="--p:${p}"><div><b>${ok}/${R.q.length}</b><span>${tr('sahi', 'correct')}</span></div></div><p>${msg}</p><small>🔥 ${live()} ${tr('din ki streak', 'day streak')}</small></div><div class="rc-ls">` +
      R.q.map((q, k) => `<div><span class="m ${R.res[k].ok ? 'ok' : 'no'}">${R.res[k].ok ? '✓' : '✕'}</span><span class="t">${esc(q.type === 'i' ? q.loc + ' · ' + q.name : q.name)}</span><span class="n">${trk() ? gp(R.res[k].l) : ''}</span></div>`).join('') + '</div>';
    const f = wrong && !R.retry ? `<div class="rc-two e"><button class="rc-gh" data-a="retry">🔁 ${tr('Galat wale dobara', 'Retry missed')} (${wrong})</button><button class="rc-go" data-a="fin">✅ ${tr('Ho gaya', 'Done')}</button></div>` : `<button class="rc-go" data-a="fin">✅ ${tr('Ho gaya', 'Done')}</button>`;
    return { b: h, f };
  }
  function emptyView() {
    const free = pool(true).length;
    const h = statsHTML() + (!movList.length
      ? `<div class="rc-e"><div class="big">📒</div><b>${tr('Abhi ledger data nahi hai', 'No ledger data yet')}</b>${tr('Download &amp; Upload → Ledger se ledger upload karo. Slow aur non moving items yahan dikhenge.', 'Upload a ledger from Download &amp; Upload → Ledger. Slow and non moving items will appear here.')}</div>`
      : `<div class="rc-e"><div class="big">🎉</div><b>${tr('Sab ho gaya', 'All caught up')}</b>${tr('Abhi koi item due nahi hai.', 'No items are due right now.')}<br>${free ? tr('Practice kabhi bhi kar sakte ho.', 'You can still practice any time.') : tr('Kal dobara dekhna.', 'Check back tomorrow.')}</div>`);
    return { b: h, f: free ? '<button class="rc-go" data-a="free">🎲 ' + tr('Free practice karo', 'Free practice') + '</button>' : '' };
  }
  const drillView = () => (!R || !R.q.length) ? emptyView() : R.i >= R.q.length ? doneView() : qView();


  // ================= VIEWS: BRAINSTORM =================
  let BL = [], bi = 0, bord = [0, 1, 2, 3], bans = null, bdraft = '';
  const bcur = () => { const s = BL[bi]; return s.d ? s.d[L()] : SC[L()][s.i]; };
  function bStart() {
    const ids = SC.hi.map((_, i) => i), w = shuf(ids.filter(i => B.wrong[i])), r = shuf(ids.filter(i => !B.wrong[i]));
    BL = dynSc().concat(w.concat(r).slice(0, 8).map(i => ({ i })));
    bi = 0; bans = null; bord = shuf([0, 1, 2, 3]);
  }
  function brainView() {
    if (!BL.length) bStart();
    const wn = Object.keys(B.wrong).length;
    let h = `<div class="rc-note">🎯 Score: <b>${B.sc}/${B.tot}</b>${wn ? ' · 🔁 ' + wn + tr(' dobara karne hain', ' to revisit') : ''}<br>${tr('Roz ek round solve karo. "Aapke store se" wale sawal aapke asli data se bante hain. Galat sawal agle round me pehle aate hain.', 'Solve one round daily. "From your store" questions are built from your real data. Missed ones come first next round.')}</div>`, f = '';
    if (bi >= BL.length) {
      h += `<div class="rc-e"><div class="big">🏁</div><b>${tr('Round complete', 'Round complete')}</b>${tr('Naya round shuru karo. Options alag order me aayenge.', 'Start a new round. Options will come in a new order.')}</div>`;
      f = `<button class="rc-go" data-a="brs">🔁 ${tr('Dobara shuru', 'Start again')}</button>`;
    } else {
      const s = bcur();
      h += `<div class="rc-box"><span class="rc-tag">${esc(s.t)} · ${bi + 1}/${BL.length}</span><h4>${esc(s.q)}</h4><div class="rc-op col">` + bord.map((oi, k) => {
        const c = bans !== null ? (oi === s.a ? 'ok' : oi === bans ? 'bad' : '') : '';
        return `<button data-a="bo" data-x="${oi}" class="${c}"${bans !== null ? ' disabled' : ''}><b>${bans !== null && oi === s.a ? '✓' : bans !== null && oi === bans ? '✕' : LT[k]}</b><span>${esc(s.o[oi])}</span></button>`;
      }).join('') + '</div>' + (bans !== null ? `<div class="rc-ex"><small>${bans === s.a ? tr('✓ Sahi', '✓ Correct') : '✕ ' + tr('Sahi jawab', 'Best answer') + ': ' + LT[bord.indexOf(s.a)]}</small>${esc(s.e)}</div>` : '') + '</div>';
      if (bans !== null) f = `<button class="rc-go" data-a="bnx">${bi < BL.length - 1 ? tr('Next scenario', 'Next scenario') : tr('Round khatam', 'Finish round')} →</button>`;
    }
    h += `<div class="rc-box"><b>💡 ${tr('Aapka idea / solution', 'Your idea / solution')}</b><div class="rc-hn" style="margin-top:6px">${tr('Is store ki koi problem ka apna solution likho. Ye is device me save rehta hai.', 'Write your own solution to a problem in this store. It stays saved on this device.')}</div>${ansInput(bdraft, 'rcIa', tr('Jaise: Fast items ke liye alag issue shelf bana sakte hain...', 'e.g. We can make a separate issue shelf for fast items...'))}<button class="rc-go" data-a="bsv" style="height:44px;margin-top:10px">💾 ${tr('Idea save karo', 'Save idea')}</button>` +
      B.ideas.map((x, i) => `<div class="rc-idea"><span>${esc(x)}</span><button data-a="bdl" data-x="${i}" aria-label="Delete">✕</button></div>`).join('') +
      `<div class="rc-sk">${B.ideas.length ? `<button data-a="bcp">📋 ${tr('Ideas copy karo', 'Copy ideas')}</button>` : ''}<button data-a="bsr">↺ ${tr('Score reset', 'Reset score')}</button></div></div>`;
    return { b: h, f };
  }

  // ================= VIEWS: INTERVIEW =================
  let ivQ = '', ivC = 'All', ivM = 'list', ivCur = -1, ivRev = false, MK = null, MKn = 5, ivDraft = '';
  const ivIn = i => ivC === 'All' || (ivC === '__unk' ? !B.known[i] : ivC === '__star' ? !!B.star[i] : QA.hi[i][0] === ivC);
  const ivPool = () => QA.hi.map((_, i) => i).filter(i => (ivC === '__star' || !B.known[i]) && ivIn(i));
  const ivPick = ex => { const u = ivPool().filter(i => i !== ex); return u.length ? u[Math.floor(Math.random() * u.length)] : -1; };
  const stBtn = i => `<button class="rc-stb${B.star[i] ? ' on' : ''}" data-a="ivst" data-x="${i}">${B.star[i] ? '★' : '☆'} ${tr('Mushkil / baad me', 'Hard / revisit')}</button>`;
  function ivListHTML() {
    const Q = QA[L()], q = ivQ.toLowerCase();
    return Q.map((x, i) => ({ x, i })).filter(({ x, i }) => ivIn(i) && (!q || (QA.hi[i][1] + ' ' + QA.en[i][1] + ' ' + x[2]).toLowerCase().includes(q))).map(({ x, i }) =>
      `<div class="rc-qa${B.known[i] ? ' k' : ''}" data-i="${i}"><div class="rc-qh" role="button" tabindex="0"><span>${B.known[i] ? '✅ ' : ''}${B.star[i] ? '⭐ ' : ''}${esc(x[1])}</span><em class="rc-tag" style="margin:0;font-style:normal">${esc(x[0])}</em></div><div class="rc-ans">${esc(x[2])}<div style="margin-top:10px">${stBtn(i)}</div><div class="rc-yn"><button class="n" data-a="ivk" data-x="${i}" data-y="0">🔁 ${tr('Dobara padhunga', 'Review again')}</button><button class="y" data-a="ivk" data-x="${i}" data-y="1">${tr('Yaad hai ✓', 'Got it ✓')}</button></div></div></div>`).join('') || `<div class="rc-note">${ivC === '__star' ? tr('Abhi koi sawal star nahi kiya. List me ☆ dabao.', 'No starred questions yet. Tap ☆ on a question.') : tr('Kuch nahi mila', 'Nothing found')}</div>`;
  }
  // ---- answer box + mic (type or speak) ----
  const SRC = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, micOn = false, micBase = '';
  const setDraft = v => { if (ivM === 'mock' && MK) MK.draft = v; else ivDraft = v; const w = $('rcWc'); if (w) w.textContent = wc(v); };
  function setBox(el) {
    if (el.id !== 'rcIa') return setDraft(el.value);
    bdraft = el.value; const w = $('rcWc'); if (w) w.textContent = wc(el.value);
  }
  function micUI(msg) {
    const b = bx.querySelector('[data-a="mic"]'), t = $('rcMt'), m = $('rcMs');
    if (!b) return;
    b.closest('.rc-va').classList.toggle('on', micOn);
    b.innerHTML = micOn ? stopIco : micIco;
    b.setAttribute('aria-label', micOn ? tr('Rok do', 'Stop') : tr('Bolkar jawab do', 'Speak your answer'));
    if (t) t.textContent = micOn ? tr('Sun raha hoon…', 'Listening…') : tr('Bolkar jawab do', 'Speak your answer');
    if (m) m.textContent = msg || (micOn ? tr('Rokne ke liye button dabao', 'Tap the button to stop') : micIdle());
  }
  function micStop() { micOn = false; if (rec) { try { rec.onend = null; rec.onresult = null; rec.onerror = null; rec.stop(); } catch (e) {} rec = null; } micUI(); }
  function micToggle() {
    if (micOn) { micStop(); return; }
    const ta = $('rcAns') || $('rcIa');
    if (!SRC || !ta) { toast(tr('Is browser me mic nahi hai, keyboard ke 🎙️ se bolo', 'No mic support here, use your keyboard mic')); return; }
    try {
      rec = new SRC(); rec.lang = S.lang === 'en' ? 'en-IN' : 'hi-IN'; rec.continuous = true; rec.interimResults = true;
      micBase = ta.value.trim() ? ta.value.replace(/\s+$/, '') + ' ' : '';
      rec.onresult = ev => { let t = ''; for (let k = 0; k < ev.results.length; k++) t += ev.results[k][0].transcript; const el = $(ta.id); if (!el) return; el.value = micBase + t; setBox(el); };
      rec.onerror = ev => {
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') { micStop(); toast(tr('Mic ki permission do', 'Please allow the microphone')); }
        else if (ev.error !== 'no-speech' && ev.error !== 'aborted') { micStop(); toast(tr('Mic me dikkat: ', 'Mic problem: ') + ev.error); }
      };
      rec.onend = () => { if (!micOn) return; const el = $(ta.id); if (el) micBase = el.value.trim() ? el.value.replace(/\s+$/, '') + ' ' : ''; try { rec.start(); } catch (e) { micStop(); } };
      micOn = true; rec.start(); micUI();
    } catch (e) { micStop(); }
  }
  const wc = v => tk(v).length + ' ' + tr('shabd', 'words');
  const micIco = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  const stopIco = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>';
  const micIdle = () => tr('Mic dabao aur bolo', 'Tap the mic and speak');
  const ansInput = (v, id = 'rcAns', ph = tr('Apna jawab yaha likho ya bolo...', 'Type or speak your answer here...')) => `<div class="rc-va"><textarea class="rc-ta" id="${id}" rows="4" placeholder="${esc(ph)}">${esc(v || '')}</textarea><div class="rc-vb">${SRC ? `<button class="rc-vm" data-a="mic" aria-label="${esc(tr('Bolkar jawab do', 'Speak your answer'))}">${micIco}</button><div class="rc-vt"><b id="rcMt">${tr('Bolkar jawab do', 'Speak your answer')}</b><span id="rcMs">${micIdle()}</span></div><i class="rc-vw"><s></s><s></s><s></s><s></s></i>` : `<div class="rc-vt"><span>${tr('Is browser me mic button nahi hai. Keyboard ka mic use karo.', 'No mic button in this browser. Use your keyboard mic.')}</span></div>`}<em class="rc-wc" id="rcWc">${wc(v)}</em></div></div>`;
  // rough self-check: how many key words of the model answer appear in the user's answer
  const STOPW = new Set('karo kare karna hai hain hoga hogi aur phir pehle bina nahi apne wala wale liye jisse jaise bhi isse unka uske kuch sabse the and for with that this from your you are not into then will have what when which'.split(' '));
  const tk = x => String(x || '').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  function grade(user, model) {
    const ut = tk(user); if (!ut.length) return { pct: 0, hit: [], miss: [], v: 'no', sug: 1, none: true };
    const up = new Set(ut.map(w => w.slice(0, 5))), kw = [...new Set(tk(model).filter(w => w.length >= 4 && !STOPW.has(w)))];
    const hit = kw.filter(w => up.has(w.slice(0, 5))), miss = kw.filter(w => !up.has(w.slice(0, 5))), pct = kw.length ? Math.round(hit.length / kw.length * 100) : 0;
    return { pct, hit: hit.slice(0, 8), miss: miss.slice(0, 8), v: pct >= 50 ? 'ok' : pct >= 25 ? 'mid' : 'no', sug: pct >= 60 ? 5 : pct >= 45 ? 4 : pct >= 30 ? 3 : pct >= 15 ? 2 : 1 };
  }
  const gradeBoth = (u, i) => { const a = grade(u, QA.hi[i][2]), b = grade(u, QA.en[i][2]); return b.pct > a.pct ? b : a; };
  function revHTML(u, i, model) {
    const g = gradeBoth(u, i), has = !g.none;
    const T = { ok: ['✅', tr('Sahi jawab!', 'Correct!'), tr('Zaroori points aa gaye', 'You covered the key points')], mid: ['🟡', tr('Aadha sahi', 'Partly correct'), tr('Kuch zaroori points chhoot gaye', 'Some key points are missing')], no: ['❌', has ? tr('Abhi aur practice chahiye', 'Needs more work') : tr('Jawab nahi diya', 'No answer given'), has ? tr('Neeche sahi answer padho aur dobara try karo', 'Read the model answer below and try again') : tr('Koi baat nahi, answer padho aur yaad karo', 'No problem, read the answer and remember it')] }[g.v];
    const ch = (arr, c) => arr.map(w => `<i class="${c}">${esc(w)}</i>`).join('');
    return `<div class="rc-vd ${g.v}"><div class="ic">${T[0]}</div><div><strong>${T[1]}</strong><span>${T[2]}${has ? ' · ' + g.pct + '%' : ''}</span></div></div>` +
      (has && (g.hit.length || g.miss.length) ? `<div class="rc-kw">${g.hit.length ? `<div><small>${tr('Aapke jawab me aaye', 'You covered')}</small>${ch(g.hit, 'y')}</div>` : ''}${g.miss.length ? `<div><small>${tr('Chhoot gaye', 'Missed')}</small>${ch(g.miss, 'n')}</div>` : ''}</div>` : '') +
      `<div class="rc-ex rc-mine"><small>${tr('Aapka jawab', 'Your answer')}</small>${has ? esc(u) : '<i>' + tr('(kuch likha/bola nahi)', '(nothing written or spoken)') + '</i>'}</div>` +
      `<div class="rc-ex" style="margin-top:8px"><small>${tr('Sahi answer', 'Model answer')}</small>${esc(model)}</div>` +
      `<div class="rc-hn" style="margin-top:8px">${tr('Ye check keywords se hota hai (AI nahi), isliye alag shabdon me diya sahi jawab bhi "Aadha" dikh sakta hai. Final faisla aapka.', 'The check is keyword-based (not AI), so a correct answer in different words can look partial. You make the final call.')}</div>`;
  }
  const fmT = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  function mkPick(n) {
    const ids = QA.hi.map((_, i) => i), a = shuf(ids.filter(i => B.star[i])), b = shuf(ids.filter(i => !B.star[i] && !B.known[i])), c = shuf(ids.filter(i => !B.star[i] && B.known[i])), k = Math.ceil(n / 2);
    return shuf(a.slice(0, k).concat(shuf(a.slice(k).concat(b)), c).slice(0, n));
  }
  function mockView(h) {
    let f = '';
    if (!MK) {
      h += `<div class="rc-note">${tr('Asli interview jaisa: random sawal aur har sawal par 90 second ka timer. Pehle jawab likho ya 🎙️ se bolo, phir Submit dabao. Result ke saath rating khud lag jati hai, chaho to badal lo. Star kiye aur abhi yaad na hue sawal pehle aate hain.', 'Like a real interview: random questions with a 90 second timer each. Type or speak your answer first, then tap Submit. A rating is suggested automatically and you can change it. Starred and not-yet-known questions come first.')}</div>`;
      h += `<div class="rc-chips">${[5, 10, 15].map(n => `<button class="rc-chip${n === MKn ? ' on' : ''}" data-a="mkn" data-x="${n}">🎯 ${n} ${tr('sawal', 'questions')}</button>`).join('')}</div>`;
      if (B.mock.length) h += `<div class="rc-hn" style="margin:8px 0 4px">${tr('Pichle mock', 'Recent mocks')}</div><div class="rc-ls">${B.mock.slice(0, 3).map(m => `<div><span class="t">${new Date(m.ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} · ${m.n} ${tr('sawal', 'questions')}</span><span class="n">${m.avg}/5</span></div>`).join('')}</div>`;
      f = `<button class="rc-go" data-a="mks">🎤 ${tr('Mock shuru karo', 'Start mock')}</button>`;
    } else if (MK.i >= MK.q.length) {
      const n = MK.q.length, avg = Math.round(MK.rate.reduce((a, b) => a + b, 0) / n * 10) / 10, tt = MK.tt.reduce((a, b) => a + (b || 0), 0), weak = MK.q.filter((_, k) => MK.rate[k] <= 3), Q = QA[L()];
      const msg = avg >= 4 ? tr('Bahut badhiya! 🎉', 'Great job! 🎉') : avg >= 3 ? tr('Achha, kamzor sawal dobara karo', 'Good, redo the weak ones') : tr('Aur practice chahiye, star kar lo', 'Needs more practice, star them');
      h += `<div class="rc-sc"><div class="ring" style="--p:${avg / 5 * 100}"><div><b>${avg}</b><span>/ 5</span></div></div><p>${msg}</p><small>⏱ ${fmT(tt)}</small></div><div class="rc-ls">` +
        MK.q.map((qi, k) => `<div><span class="m" style="background:${MK.rate[k] >= 4 ? 'var(--green)' : MK.rate[k] <= 2 ? 'var(--red)' : 'var(--amber)'}">${MK.rate[k]}</span><span class="t">${esc(Q[qi][1])}</span><span class="n">${fmT(MK.tt[k] || 0)}</span></div>`).join('') + '</div>';
      f = `<div class="rc-two e">${weak.length ? `<button class="rc-gh" data-a="mkw">⭐ ${tr('Kamzor star karo', 'Star weak')} (${weak.length})</button>` : ''}<button class="rc-go" data-a="mka">🔁 ${tr('Dobara mock', 'New mock')}</button></div>`;
      if (!weak.length) f = `<button class="rc-go" data-a="mka">🔁 ${tr('Dobara mock', 'New mock')}</button>`;
    } else {
      const k = MK.i, qi = MK.q[k], x = QA[L()][qi];
      h += `<div class="rc-pbar"><i style="width:${Math.round(k / MK.q.length * 100)}%"></i></div><div class="rc-cn"><span>${tr('Sawal', 'Question')} ${k + 1} / ${MK.q.length}</span><button class="rc-chip" data-a="mka">✕ ${tr('Band karo', 'End')}</button></div>`;
      h += `<div class="rc-card"><span class="rc-cap">${esc(x[0])}</span><div class="rc-nm">${esc(x[1])}</div>` + (MK.rev ? `${revHTML(MK.ans[k] || '', qi, x[2])}<div style="margin-top:10px">${stBtn(qi)}</div>` : `<div class="rc-tm" id="rcTm">⏱ 1:30</div><div class="rc-hn">${tr('Pehle zor se bolo, phir answer dekho.', 'Say your answer out loud first, then see the answer.')}</div>${ansInput(MK.draft || '')}`) + '</div>';
      f = MK.rev ? `<div class="rc-rl"><span>${tr('Apni rating badlo (1 = kuch nahi aaya, 5 = perfect)', 'Change your rating (1 = blank, 5 = perfect)')}</span></div><div class="rc-rate">${[1, 2, 3, 4, 5].map(n => `<button data-a="mkp" data-y="${n}" class="${n === MK.pick ? 'sel' : ''}">${n}</button>`).join('')}</div><button class="rc-go" data-a="mkr" data-y="${MK.pick || 1}">${k === MK.q.length - 1 ? tr('Result dekho', 'See result') : tr('Next sawal', 'Next question')} →</button>` : `<div class="rc-sbm"><button class="rc-gh" data-a="mkv" data-y="skip">🤷 ${tr('Pata nahi', 'Skip')}</button><button class="rc-go" data-a="mkv">✅ ${tr('Submit jawab', 'Submit answer')}</button></div>`;
    }
    return { b: h, f };
  }
  function ivView() {
    const Q = QA[L()], known = Q.filter((_, i) => B.known[i]).length, pc = Math.round(known / Q.length * 100), ns = QA.hi.filter((_, i) => B.star[i]).length;
    let h = `<div class="rc-hs" style="margin-top:6px"><span class="rc-sg t3" style="--i:${ivM === 'list' ? 0 : ivM === 'card' ? 1 : 2};flex:1"><button class="${ivM === 'list' ? 'on' : ''}" data-a="ivm" data-x="list">📚 ${tr('List', 'List')}</button><button class="${ivM === 'card' ? 'on' : ''}" data-a="ivm" data-x="card">🎴 ${tr('Practice', 'Practice')}</button><button class="${ivM === 'mock' ? 'on' : ''}" data-a="ivm" data-x="mock">🎤 Mock</button></span></div>`;
    if (ivM === 'mock') return mockView(h);
    h += `<div class="rc-pbar"><i style="width:${pc}%"></i></div><div class="rc-note">${tr('Yaad hai', 'Known')}: <b>${known}/${Q.length}</b> · ${ivM === 'list' ? tr('Question par tap karo, answer dekho, phir mark karo. ☆ se mushkil sawal star karo.', 'Tap a question, read the answer, then mark it. Use ☆ to star hard ones.') : tr('Pehle khud bolo, phir answer dekho.', 'Say it out loud first, then see the answer.')}</div>`;
    const cats = ['All', '__unk', '__star'].concat([...new Set(QA.hi.map(x => x[0]))]);
    h += `<div class="rc-chips">${cats.map(c => `<button class="rc-chip${c === ivC ? ' on' : ''}" data-a="ivc" data-x="${esc(c)}">${c === 'All' ? tr('Sab', 'All') : c === '__unk' ? tr('Baaki', 'Not yet') : c === '__star' ? '⭐ ' + tr('Mushkil', 'Hard') + (ns ? ' (' + ns + ')' : '') : esc(c)}</button>`).join('')}</div>`;
    let f = '';
    if (ivM === 'list') {
      h += `<input class="rc-in" id="rcQs" type="search" placeholder="${esc(tr('Question dhundho...', 'Search question...'))}" value="${esc(ivQ)}"><div id="rcQl">${ivListHTML()}</div>`;
    } else {
      if (ivCur < 0 || !ivPool().includes(ivCur)) { ivCur = ivPick(-1); ivRev = false; ivDraft = ''; }
      if (ivCur < 0) {
        if (ivC === '__star') h += `<div class="rc-e"><div class="big">⭐</div><b>${tr('Koi starred sawal nahi', 'No starred questions')}</b>${tr('List ya Mock me ☆ dabao, wo sawal yaha aa jayenge.', 'Tap ☆ in List or Mock and they will show up here.')}</div>`;
        else { h += `<div class="rc-e"><div class="big">🏆</div><b>${tr('Sab yaad hain!', 'All learned!')}</b>${tr('Is filter ke saare sawal mark ho chuke hain.', 'Every question in this filter is marked.')}</div>`; f = `<button class="rc-go" data-a="ivr">♻️ ${tr('Progress reset karo', 'Reset progress')}</button>`; }
      } else {
        const x = Q[ivCur];
        h += `<div class="rc-card"><span class="rc-cap">${esc(x[0])}</span><div class="rc-nm">${esc(x[1])}</div>${ivRev ? `${revHTML(ivDraft, ivCur, x[2])}` : `<div class="rc-hn">${tr('Pehle apne shabdon me bolo, phir "Show answer" dabao.', 'Answer in your own words first, then tap "Show answer".')}</div>${ansInput(ivDraft)}`}<div style="margin-top:10px">${stBtn(ivCur)}</div></div>`;
        f = ivRev ? `<div class="rc-yn" style="margin-top:0"><button class="n" data-a="ivp" data-y="0">🔁 ${tr('Dobara padhunga', 'Review again')}</button><button class="y" data-a="ivp" data-y="1">${tr('Yaad hai ✓', 'Got it ✓')}</button></div>` : `<div class="rc-sbm"><button class="rc-gh" data-a="ivs" data-y="skip">🤷 ${tr('Pata nahi', 'Skip')}</button><button class="rc-go" data-a="ivs">✅ ${tr('Submit jawab', 'Submit answer')}</button></div>`;
      }
    }
    return { b: h, f };
  }
  // mock timer (90 s per question)
  let tmI = null;
  const MKT = 90;
  function stopTm() { if (tmI) { clearInterval(tmI); tmI = null; } }
  function tmTick() {
    const el = $('rcTm'); if (!el || !MK) { stopTm(); return; }
    const left = MKT - Math.floor((Date.now() - MK.t0) / 1000);
    el.textContent = left > 0 ? '⏱ ' + fmT(left) : '⏱ ' + tr('Time up', 'Time up');
    el.classList.toggle('low', left <= 15);
  }

  // ================= VIEWS: PRACTICE (numbers + SAP) =================
  let PS = { m: 'num', sub: 'mix', q: [], i: 0, a: null, ok: 0 };
  function pracStart() {
    PS.i = 0; PS.a = null; PS.ok = 0; PS.q = [];
    if (PS.m === 'num') { const ks = shuf([0, 1, 2, 3, 4, 5, 6, 7]); for (let k = 0; k < 10; k++) PS.q.push(numQ(ks[k % 8])); }
    else { const seen = new Set(); let g = 0; while (PS.q.length < 10 && g++ < 200) { const q = sapQ(PS.sub); if (!seen.has(q.key)) { seen.add(q.key); PS.q.push(q); } } }
  }
  function pracView() {
    if (!PS.q.length) pracStart();
    const st = B.prac[PS.m], acc = st.tot ? Math.round(st.ok / st.tot * 100) : 0, n = PS.q.length;
    let h = `<div class="rc-hs" style="margin-top:6px"><span class="rc-sg" style="--i:${PS.m === 'num' ? 0 : 1};flex:1"><button class="${PS.m === 'num' ? 'on' : ''}" data-a="pm" data-x="num">🔢 Numbers</button><button class="${PS.m === 'sap' ? 'on' : ''}" data-a="pm" data-x="sap">🧾 SAP</button></span></div>`;
    h += `<div class="rc-pbar"><i style="width:${Math.round(PS.i / n * 100)}%"></i></div><div class="rc-note">${tr('Overall sahi', 'Overall accuracy')}: <b>${acc}%</b> (${st.ok}/${st.tot}) · ${PS.m === 'num' ? tr('Formula wale sawal, har baar naye numbers.', 'Formula questions with fresh numbers every time.') : tr('Movement types aur T-codes yaad karo.', 'Learn movement types and T-codes.')}</div>`;
    if (PS.m === 'sap') h += `<div class="rc-chips">${[['mix', tr('Sab', 'Mix')], ['mv', 'Movement types'], ['tc', 'T-codes']].map(c => `<button class="rc-chip${PS.sub === c[0] ? ' on' : ''}" data-a="ps" data-x="${c[0]}">${c[1]}</button>`).join('')}</div>`;
    let f = '';
    if (PS.i >= n) {
      const p = Math.round(PS.ok / n * 100), msg = p >= 90 ? tr('Zabardast! 🎉', 'Excellent! 🎉') : p >= 60 ? tr('Achha, practice jaari rakho', 'Good, keep practising') : tr('Dobara try karo, ho jayega', 'Try again, you will get it');
      h += `<div class="rc-sc"><div class="ring" style="--p:${p}"><div><b>${PS.ok}/${n}</b><span>${tr('sahi', 'correct')}</span></div></div><p>${msg}</p></div>`;
      f = `<button class="rc-go" data-a="pr">🎲 ${tr('Naya round', 'New round')}</button>`;
    } else {
      const q = PS.q[PS.i];
      h += `<div class="rc-box"><span class="rc-tag">${esc(q.tag)} · ${PS.i + 1}/${n}</span><h4>${esc(pk(q.q))}</h4><div class="rc-op col">` + q.o.map((o, k) => {
        const c = PS.a !== null ? (k === q.a ? 'ok' : k === PS.a ? 'bad' : '') : '';
        return `<button data-a="po" data-x="${k}" class="${c}"${PS.a !== null ? ' disabled' : ''}><b>${PS.a !== null && k === q.a ? '✓' : PS.a !== null && k === PS.a ? '✕' : LT[k]}</b><span>${esc(pk(o.t))}</span></button>`;
      }).join('') + '</div>' + (PS.a !== null ? `<div class="rc-ex"><small>${PS.a === q.a ? tr('✓ Sahi', '✓ Correct') : '✕ ' + tr('Sahi jawab', 'Right answer') + ': ' + LT[q.a]}</small>${esc(pk(q.e))}</div>` : '') + '</div>';
      if (PS.a !== null) f = `<button class="rc-go" data-a="pn">${PS.i < n - 1 ? tr('Next question', 'Next question') : tr('Result dekho', 'See result')} →</button>`;
    }
    return { b: h, f };
  }

  // ================= VIEWS: UPDATES =================
  function newsView() {
    const c = N.t[nt], real = c && c.items && c.items.length, items = real ? c.items : (nt === 'inv' ? SEED : []), busy = !!nbusy[nt];
    let h = `<div class="rc-chips" style="margin-top:6px">${Object.keys(TOP).map(k => `<button class="rc-chip${k === nt ? ' on' : ''}" data-a="nt" data-x="${k}">${esc(TOP[k].l)}</button>`).join('')}</div>`;
    h += `<div class="rc-st"><span>${busy ? '<i class="rc-sp"></i>' + tr('Web se update ho raha hai…', 'Updating from the web…') : real ? '🟢 Live · ' + tr('update', 'updated') + ' ' + ago(c.ts) : '📦 ' + tr('Saved sample · Refresh dabao', 'Saved sample · tap Refresh')}</span><button data-a="nref"${busy ? ' disabled' : ''}>🔄 Refresh</button></div>`;
    if (nerr && !busy) h += `<div class="rc-err">${tr('Live fetch nahi ho paya (internet ya server). Saved items dikh rahe hain.', 'Could not fetch live news (internet or server). Showing saved items.')}</div>`;
    h += items.length ? items.map(x => { const t = pk(x.t), d = pk(x.d); return `<div class="rc-nw"><div class="rc-nm2">${x.s ? '<em>' + esc(x.s) + '</em> ·' : ''}<span>${ago(x.ts)}</span></div><b>${esc(t)}</b>${d ? `<p>${esc(d)}</p>` : ''}<div class="rc-us">🎯 ${esc(tipFor(t + ' ' + (d || '')))}</div><a href="${esc(x.l)}" target="_blank" rel="noopener noreferrer">${tr('Source padho', 'Read source')} ↗</a></div>`; }).join('')
      : `<div class="rc-e"><div class="big">📰</div><b>${busy ? tr('Load ho raha hai…', 'Loading…') : tr('Abhi koi update nahi', 'No updates right now')}</b>${busy ? '' : tr('Refresh dabao ya internet check karo.', 'Tap Refresh or check your internet.')}</div>`;
    h += `<div class="rc-hn">${tr('Khabrein Google News se har ~3 ghante me apne aap update hoti hain. Source link kholkar poora article padho.', 'News refreshes from Google News about every 3 hours. Open the source link to read the full article.')}</div>`;
    return { b: h, f: '' };
  }

  // ================= LINES: where each material / machine is used (info from the internet + games) =================
  const LK = ['pb', 'mdf', 'thin', 'lam'];
  const LS = { pb: 'PB', mdf: 'MDF', thin: 'Thin MDF/HDF', lam: 'Pre-lam' };
  const LI = { pb: '🌳', mdf: '🌫️', thin: '📄', lam: '🎨' };
  const LSRC = {
    tkm: ['TKM: knives & wear parts for panel plants', 'https://www.tkmgroup.com/en_ca/products/industrial-knives-for-the-wood-industry/knives-und-wear-parts-for-the-wood-based-panel-industry.html'],
    tkw: ['TKM: wear parts list', 'https://www.tkmgroup.com/en/wear-parts'],
    pbl: ['Particle board line 110-500 m3/day', 'https://607613e92426d068.en.made-in-china.com/product/tADUeubXglWi/China-Particle-Board-Multi-Openings-Production-Line-with-Capacity-of-110-500-M-sup3-Day.html'],
    pbs: ['Particle board line: 4 sections', 'https://ruifeng.en.made-in-china.com/product/bSZxlVfcCPYM/China-Particle-Board-Machine-for-Chipboard.html'],
    pbc: ['Chipboard line: density 550-750 kg/m3', 'https://ruifeng.en.made-in-china.com/product/OSwEeczKSPYj/China-Automatic-Particle-Board-Chipboard-Production-Line.html'],
    flk: ['Flaker, dryer & heating section of a PB line', 'https://xiangyingmachinery.en.made-in-china.com/product/wQMrxJUDqHRS/China-Bx468A-Bx2110-2113-Flaker-Machine-for-The-Particle-Board-Production-Line-Chip-Board-Machinery.html'],
    wiki: ['Wikipedia: Medium-density fibreboard', 'https://en.wikipedia.org/wiki/Medium-density_fibreboard'],
    epa: ['US EPA: MDF process (AP-42 10.6.3)', 'https://www3.epa.gov/ttn/chief/old/ap42/ch10/s063/final/c10s0603_sep1998.pdf'],
    mkt: ['How is MDF made (Materials Market)', 'https://materialsmarket.com/articles/how-is-mdf-made/'],
    enc: ['Encyclopedia.com: Fiberboard', 'https://www.encyclopedia.com/manufacturing/news-wires-white-papers-and-books/fiberboard'],
    ipco: ['IPCO: steel belts for wood panels', 'https://app.swapcard.com/event/fiberboard/product/UHJvZHVjdF8zNzg5Nzk='],
    ipco2: ['IPCO: press belt brochure (LIGNA 2019)', 'https://www.messe.de/apollo/ligna_2019/obs/Binary/A922675/21522_38552_155731125918442700_aeid_205__265_atomfeld_205_265-13136361557311272.pdf'],
    amm: ['Ammeraal Beltech: belts for panel makers', 'https://ammeraalbeltech.com/en/industries/wood'],
    ult: ['Ultra-thin MDF/HDF continuous press line', 'https://m.madeinchina.com/mall/show-Continuous-Press-Production-Line-for-Ultra-Thin-MDF-HDF_221708.html'],
    bio: ['BioResources: thin HDF door skins', 'https://bioresources.cnr.ncsu.edu/resources/property-improvement-of-thin-high-density-fiberboard-panels-used-as-door-skins/'],
    hom: ['Dieffenbacher: HOMANIT thin board line', 'https://pdf.directindustry.com/pdf/dieffenbacher/homanit-polska-karlino-dieffenbacher-high-capacity-mdf-hdf-thin-board-line/70088-325111.html'],
    par: ['BioResources: particleboard with UF and PMDI resin', 'https://bioresources.cnr.ncsu.edu/BioRes_01/BioRes_01_2/BioRes_01_2_201_208_Papadapolous_Particlebd_UF_PDMI.pdf'],
    sie: ['Siempelkamp: short-cycle press line', 'https://www.siempelkamp.com/en/products-and-technologies/machine-and-plant-engineering/wood-based-panel-plants/mdf/laminating/short-cycle-press-line/'],
    pmdi: ['Patent: PMDI binder in MDF blowline', 'https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/6692670'],
    parts: ['Refiner plate / segment listings', 'https://m.made-in-china.com/catlist/Woodworking-Machinery-Parts-1964110000.html']
  };
  // stage = [name, machine, [hi, en], [materials / spares]]
  const LN = {
    pb: { n: 'Particle Board (PB) line',
      d: ['Chhote logs, branches aur lakdi ke waste se chips, phir flakes, phir glue ke saath press karke particle board banta hai. Line ke 4 section: flake preparation, drying & sifting, glue mixing & blending, forming/press/sanding.', 'Small logs, branches and wood waste become chips, then flakes, then are glued and pressed into particle board. The line has 4 sections: flake preparation, drying & sifting, glue mixing & blending, forming/press/sanding.'],
      use: ['Furniture, building construction, packaging, gaadi/ship ka interior aur decoration.', 'Furniture, building construction, packaging, vehicle/ship interiors and decoration.'],
      src: ['pbl', 'pbs', 'flk', 'par'],
      st: [
        ['Chipping', 'Drum chipper', ['Lakdi, branches aur waste wood ko chips me katna. Chips chip silo me jaate hain. Chipper section me magnet bhi hota hai.', 'Logs, branches and wood waste are cut into chips, which go to a chip silo. The chipper section also has a magnet.'], ['Chipper knife', 'Counter knife', 'Knife holder / clamp', 'Wear plates', 'Magnet']],
        ['Flaking', 'Knife-ring flaker', ['Chips ko flakes me todna, phir wet flake silo me rakhna.', 'Chips are cut into flakes and kept in a wet flake silo.'], ['Flaker knife', 'Knife holder', 'Wear shoe']],
        ['Drying', 'Dryer (hot air / oil)', ['Wet flakes ko dryer me sukhana, moisture 5% se neeche (kahin 2% tak). Dryer hot-air ya oil type hote hain.', 'Wet flakes are dried, with moisture brought under 5% (about 2% in some lines). Dryers are hot-air or oil type.'], ['Heating system']],
        ['Screening', 'Screen / sifter', ['Sukhe flakes core aur surface me alag hote hain. Bade flakes mill me dobara pisne jaate hain.', 'Dry flakes are separated into core and surface. Oversize flakes go to a mill to be re-crushed.'], ['Screen mesh', 'Mill hammers / beater ledges']],
        ['Glue blending', 'Glue blender', ['Metering ke baad core aur surface flakes alag-alag blender me glue ke saath milte hain. Glue glue-making section se aati hai.', 'After metering, core and surface flakes are mixed with glue in separate blenders. The glue comes from the glue-making section.'], ['Resin / glue', 'Hardener', 'Wax']],
        ['Forming', 'Forming station', ['Mat conveyor par flakes ki uniform mat banti hai.', 'Flakes are laid into a uniform mat on the mat conveyor.'], ['Conveyor belt']],
        ['Pre-press & cut-off', 'Metal remover, pre-press, saws', ['Mat metal remover, pre-press, lengthwise saw aur cross saw se guzarti hai, phir loader tak jaati hai.', 'The mat passes a metal remover, pre-press, lengthwise and cross saws, then goes to the loader.'], ['Metal remover', 'Saw blade', 'Conveyor belt']],
        ['Hot pressing', 'Hot press', ['Multi-opening (ya continuous) press garmi aur dabaav se glue pakata hai. Multi-opening press ka closing mechanical aur hydraulic dono se sync hota hai.', 'A multi-opening (or continuous) press cures the glue with heat and pressure. The closing of a multi-opening press is synchronised both mechanically and hydraulically.'], ['Steel press belt (continuous press)', 'Hydraulic oil', 'Heating system']],
        ['Cooling & trimming', 'Star cooler, trimming saw', ['Press ke baad board star cooler me thanda hota hai, phir side trimming saw se size me aata hai.', 'After the press the board cools in a star cooler, then a side trimming saw sizes it.'], ['Saw blade']],
        ['Sanding & storage', 'Wide-belt sander', ['Wide-belt sander thickness aur surface theek karta hai, phir checking aur godown.', 'A wide-belt sander sets thickness and roughness, then inspection and storage.'], ['Sanding belt']]
      ] },
    mdf: { n: 'MDF line',
      d: ['Lakdi ke chips ko refiner me fibre banate hain. Blowline me resin, wax aur additives milte hain, fibre dry hoti hai, phir mat banakar press hoti hai (dry process).', 'Wood chips are refined into fibre. Resin, wax and additives are added in the blowline, the fibre is dried, then formed into a mat and pressed (dry process).'],
      use: ['Furniture, building decoration, packaging.', 'Furniture, building decoration, packaging.'],
      src: ['wiki', 'epa', 'mkt', 'enc', 'ult'],
      st: [
        ['Chip making', 'Drum chipper', ['Agar logs ya bada waste ho to chipper se chips bante hain. Bade chips dobara chip hote hain.', 'If logs or large waste are used, a chipper makes the chips. Oversize chips are re-chipped.'], ['Chipper knife', 'Counter knife']],
        ['Chip prep', 'Chip storage, washing, steaming', ['Chips store hote hain, optional wash hote hain aur steam se naram kiye jaate hain.', 'Chips are stored, optionally washed and softened with steam.'], ['Steam']],
        ['Refining', 'Refiner (defibrator)', ['Naram chips high steam pressure me 2 discs ke beech fibre me toote jaate hain.', 'Softened chips are torn into fibre between two discs under high steam pressure.'], ['Refiner plate / segment', 'Feed screw', 'Steam']],
        ['Blowline', 'Blowline', ['Fibre tez bahav me hoti hai aur isi me resin, wax aur additives inject hote hain. Pipe 40 mm se 1500 mm tak chaudi hoti hai.', 'Fibre moves fast and resin, wax and additives are injected here. The pipe widens from 40 mm to 1500 mm.'], ['Resin (UF / PMDI)', 'Wax', 'Hardener']],
        ['Drying', 'Tube dryer & cyclone', ['Gili fibre lambi tube me flash-dry hoti hai. Cyclone fibre ko gas se alag karta hai, phir dry fibre bin.', 'Wet fibre is flash-dried in a long tube. A cyclone separates the fibre from the gas, then it goes to a dry fibre bin.'], ['Cyclone / filter', 'Heating system']],
        ['Forming', 'Forming machine (pendistor)', ['Dry fibre ek uniform mat banati hai, jo aam taur par 230-610 mm moti hoti hai.', 'Dry fibre forms a uniform mat, typically 230-610 mm thick.'], ['Conveyor belt', 'Weight / thickness gauge']],
        ['Pre-press & trim', 'Pre-press, trim saws', ['Mat pre-press hoti hai aur trim hoti hai.', 'The mat is pre-pressed and trimmed.'], ['Saw blade', 'Conveyor belt']],
        ['Hot pressing', 'Hot press (continuous / multi-daylight)', ['Garmi aur dabaav se resin pakti hai. Continuous press me steel belt hoti hai. Steam ya RF heating aam hai.', 'Heat and pressure cure the resin. A continuous press has steel belts. Steam or RF heating is common.'], ['Steel press belt', 'Hydraulic oil', 'Heating system']],
        ['Cooling & trimming', 'Star dryer / cooling carousel', ['Board star dryer ya carousel me thanda hota hai, phir trim hota hai.', 'The board cools in a star dryer or carousel, then is trimmed.'], ['Saw blade']],
        ['Sanding', 'Wide-belt sander', ['Board sand hota hai. Kuch boards laminate bhi hote hain.', 'The board is sanded. Some boards are also laminated.'], ['Sanding belt']]
      ] },
    thin: { n: 'Thin MDF / HDF line',
      d: ['MDF jaisi hi dry-process line, par board bahut patla banta hai. Ek ultra-thin line 0.8-20 mm final thickness deti hai. Press tez chalti hai aur sanding + cut-to-size (CTS) line saath hoti hai.', 'A dry-process line like MDF, but the board is very thin. One ultra-thin line lists 0.8-20 mm final thickness. The press runs fast and a sanding + cut-to-size (CTS) line follows.'],
      use: ['Door skins (3 mm HDF) aur laminate flooring ka core.', 'Door skins (3 mm HDF) and the core of laminate flooring.'],
      src: ['ult', 'bio', 'hom', 'wiki'],
      st: [
        ['Chips to fibre', 'Chipper, refiner, blowline, dryer', ['MDF jaisa hi: chipper, refiner (fibre), blowline me resin + wax, phir dryer aur cyclone.', 'Same as MDF: chipper, refiner (fibre), resin + wax in the blowline, then dryer and cyclone.'], ['Chipper knife', 'Refiner plate / segment', 'Resin (UF / PMDI)', 'Wax', 'Cyclone / filter']],
        ['Forming', 'Forming station', ['Patli mat banti hai. Ek study me mat par water aur do release agents spray karke test kiye gaye.', 'A thin mat is formed. One study tested spraying water and two release agents on the mat.'], ['Release agent', 'Weight / thickness gauge']],
        ['Pre-press', 'Pre-press', ['Mat ko hawa nikalne aur shape dene ke liye pre-press karte hain.', 'The mat is pre-pressed to remove air and give it shape.'], ['Conveyor belt']],
        ['Continuous pressing', 'Continuous press (high speed)', ['Ultra-thin line me press speed 2500 mm/s tak batayi gayi hai. Steel belt, hydraulic aur heating zaroori hain.', 'An ultra-thin line lists a press speed of up to 2500 mm/s. Steel belts, hydraulics and heating are essential.'], ['Steel press belt', 'Hydraulic oil', 'Heating system']],
        ['Cooling', 'Star cooler / cooling', ['Master board thanda hota hai.', 'The master board is cooled.'], []],
        ['Sanding & CTS', 'Sanding line & cut-to-size line', ['Master board sand hota hai aur size me kata jata hai (line 8 ft x 20 ft board tak handle karti hai).', 'The master board is sanded and cut to size (the line handles boards up to 8 ft by 20 ft).'], ['Sanding belt', 'Saw blade']]
      ] },
    lam: { n: 'Pre-lam / short-cycle lamination',
      d: ['Sanded particle board ya MDF/HDF par resin-soaked decorative paper garam (short-cycle) press me chipkaya jata hai. Resin board ke pores me ghusti hai. Optional embossing plate wood jaisi texture deti hai.', 'Resin-soaked decorative paper is bonded onto sanded particle board or MDF/HDF in a hot (short-cycle) press. The resin penetrates the surface pores. An optional embossing plate adds a wood-like texture.'],
      use: ['Furniture boards (dono taraf finish) aur laminate flooring boards.', 'Furniture boards (finished both sides) and laminate flooring boards.'],
      src: ['sie'],
      st: [
        ['Base board', 'Sanded PB / MDF / HDF', ['Smooth, sanded base board line se aata hai. Sirf sanded boards laminate hote hain.', 'A smooth sanded base board comes from the line. Only sanded boards are laminated.'], []],
        ['Paper laying', 'Paper feeding', ['Board ke upar (aur neeche) resin-soaked decor paper rakha jata hai.', 'Resin-soaked decor paper is placed on top (and bottom) of the board.'], ['Decor / melamine paper']],
        ['Short-cycle pressing', 'Short-cycle press', ['Hot press paper ko board se pakka chipka deti hai. Optional embossing plate texture deti hai.', 'The hot press bonds the paper permanently to the board. An optional embossing plate gives texture.'], ['Press plate / embossing plate', 'Hydraulic oil', 'Heating system']],
        ['Finishing', 'Cut-to-size', ['Furniture boards aksar cut-to-size bikte hain. Flooring boards factory me kaate aur edge prepare kiye jaate hain.', 'Furniture boards are usually sold cut to size. Flooring boards are cut and edge-prepared at the factory.'], ['Saw blade']]
      ] }
  };
  // material / spare entries: n name, m machine area, ln lines, t note, s w=web source / g=general knowledge, u source key, a extra search words
  const ALL = LK, E = [
    { n: 'Chipper knife / blade', m: 'Drum chipper', ln: ['pb', 'mdf', 'thin'], re: /(?=.*chip)(?=.*(knife|blade|cutter))/i, a: 'chaaku katne wali', s: 'w', u: 'tkm', t: ['Drum chipper me lakdi aur branches ko chips me katti hai. High-alloy tool steel ki hoti hai aur ghisne par badalni padti hai.', 'Cuts logs and branches into chips in the drum chipper. Made of high-alloy tool steel and replaced as it wears.'] },
    { n: 'Counter knife / anvil', m: 'Drum chipper', ln: ['pb', 'mdf', 'thin'], re: /(?=.*(counter|anvil|bed))(?=.*knife)/i, a: 'bed knife', s: 'w', u: 'tkm', t: ['Chipper knife ke saamne lagti hai aur katne me support deti hai.', 'Sits opposite the chipper knife and supports the cut.'] },
    { n: 'Knife holder / clamp', m: 'Drum chipper', ln: ['pb', 'mdf', 'thin'], re: /(?=.*(holder|clamp))(?=.*(knife|chip|flak))/i, a: 'knife clamp', s: 'w', u: 'tkm', t: ['Knife ko rotor par pakad kar rakhta hai. TKM chipper ke machine aur wear parts me knife holder aur clamp ginata hai.', 'Holds the knife on the rotor. TKM lists knife holders and clamps among chipper machine and wear parts.'] },
    { n: 'Flaker knife', m: 'Knife-ring flaker', ln: ['pb'], re: /(?=.*flak)(?=.*(knife|blade))/i, a: 'ring flaker', s: 'w', u: 'tkm', t: ['Chips ko patle flakes me todti hai. Ye particle board line ka khaas item hai, MDF me nahi aata.', 'Cuts chips into thin flakes. This is specific to the particle board line, not MDF.'] },
    { n: 'Beater ledge / hammer / wear shoe', m: 'Hammer mill', ln: ['pb', 'mdf'], re: /beater|ledge|mill\s*hammer|hammer\s*(mill|plate|head)|wear\s*shoe/i, a: 'mill', s: 'w', u: 'tkw', t: ['TKM ki panel-industry wear parts list me beater ledges, hammers aur wear shoes aate hain. PB line me bade flakes dobara pisne ke liye mill hota hai.', 'TKM lists beater ledges, hammers and wear shoes as wear parts for the board industry. A PB line has a mill to re-crush oversize flakes.'] },
    { n: 'Screen / sifter mesh', m: 'Screen / sifter', ln: ['pb'], re: /screen|sieve|sifter|mesh/i, a: 'jaali chalni', s: 'w', u: 'pbl', t: ['Sukhe flakes ko core aur surface me alag karti hai. Oversize flakes mill me jaate hain.', 'Separates dry flakes into core and surface. Oversize flakes go to a mill.'] },
    { n: 'Metal remover / metal detector', m: 'Metal remover', ln: ['pb', 'mdf'], re: /magnet|metal\s*detect|metal\s*remov/i, a: 'lohe ka', s: 'w', u: 'pbl', t: ['PB line ke chipper section me magnet hota hai aur forming ke baad pre-press se pehle metal remover aata hai.', 'A PB line has a magnet in the chipper section and a metal remover between forming and the pre-press.'] },
    { n: 'Refiner plate / grinding disc segment', m: 'Refiner', ln: ['mdf', 'thin'], re: /refiner|grinding\s*(disc|plate)|defibr/i, a: 'disc plate', s: 'w', u: 'parts', t: ['Refiner ki 2 discs chips ko fibre banati hain, plate/segment ghista hai. Supplier 44 aur 58 inch ke sets bechte hain.', 'The refiner discs tear chips into fibre and the plate/segment wears. Suppliers list 44 and 58 inch sets.'] },
    { n: 'Refiner feed screw', m: 'Refiner', ln: ['mdf', 'thin'], re: /(?=.*feed)(?=.*screw)/i, a: 'feeding screw', s: 'w', u: 'ult', t: ['Chips ko refiner me daalti hai. Supplier data me feeding screw ka diameter lagbhag 406 se 500 mm hai.', 'Feeds chips into the refiner. Supplier data lists a feeding screw diameter of about 406 to 500 mm.'] },
    { n: 'Urea formaldehyde (UF) resin / glue', m: 'Glue blender / blowline', ln: ['pb', 'mdf', 'thin'], re: /resin|glue|\buf\b|formaldehyde|adhesive/i, a: 'gond chipkane wala', s: 'w', u: 'wiki', t: ['PB me flakes ke saath glue blender me milta hai. MDF me refiner ke turant baad blowline me inject hota hai. UF ya isocyanate (PMDI) use hote hain.', 'In PB it is mixed with flakes in the glue blender. In MDF it is injected into the blowline right after the refiner. UF or isocyanate (PMDI) are used.'] },
    { n: 'PMDI (isocyanate) binder', m: 'Glue blender / blowline', ln: ['pb', 'mdf', 'thin'], re: /pmdi|\bmdi\b|isocyanate/i, a: 'binder', s: 'w', u: 'pmdi', t: ['Moisture-resistant option. MDF blowline me inject hota hai. Ek research study me particleboard me bhi PMDI 2-6% test hua.', 'A moisture-resistant option. Injected in the MDF blowline. One research study also tested PMDI at 2-6% in particleboard.'] },
    { n: 'Wax emulsion', m: 'Glue blender / blowline', ln: ['pb', 'mdf', 'thin'], re: /\bwax\b|paraffin|slack/i, a: 'moom', s: 'w', u: 'wiki', t: ['Board ki paani se rakshaa badhane ke liye milta hai. MDF me blowline me; ek PB study me 0-1.5% emulsifiable wax test hua.', 'Added to improve water resistance. In MDF it goes in the blowline; one PB study tested 0-1.5% emulsifiable wax.'] },
    { n: 'Hardener / catalyst', m: 'Glue blender / blowline', ln: ['pb', 'mdf', 'thin'], re: /hardener|catalyst|ammonium/i, a: 'ammonium chloride', s: 'w', u: 'par', t: ['Glue ko pakne me madad karta hai. Ek PB study me UF ke saath ammonium chloride hardener 2% solution me use hua. MDF blowline me bhi hardener inject hone ka zikr hai.', 'Helps the glue cure. A PB study used ammonium chloride as a 2% solution with UF resin. Hardener injection in the MDF blowline is also documented.'] },
    { n: 'Release agent', m: 'Forming station', ln: ['thin'], re: /release/i, a: 'spray', s: 'w', u: 'bio', t: ['Thin HDF ki mat par spray hota hai. Ek study me water aur do release agents test hue.', 'Sprayed on the thin HDF mat. One study tested water and two release agents.'] },
    { n: 'Cyclone / filter bag', m: 'Cyclone (after dryer)', ln: ['mdf', 'thin'], re: /cyclone|filter\s*bag|bag\s*filter/i, a: 'dust', s: 'w', u: 'epa', t: ['MDF me dryer ke baad cyclone fibre ko gas stream se alag karta hai.', 'In MDF a cyclone separates the fibre from the gas stream after the dryer.'] },
    { n: 'Steel press belt', m: 'Hot press', ln: ['pb', 'mdf', 'thin'], re: /(?=.*(press|steel))(?=.*belt)/i, a: 'continuous press patta', s: 'w', u: 'ipco', t: ['Continuous press me mat ko le jaakar dabane wali steel belt. IPCO jaise supplier 1100C, 1500SM aur 1650SM grades dete hain. 1500 mm se chaudi belt 2-3 belts weld karke banti hai.', 'The steel belt that carries and presses the mat in a continuous press. Suppliers like IPCO offer grades 1100C, 1500SM and 1650SM. Belts wider than 1500 mm are made by welding 2-3 belts.'] },
    { n: 'Hydraulic oil, hoses & seals', m: 'Hot press', ln: ALL, re: /hydraulic|o-?ring|oil\s*seal|hose/i, a: 'press cylinder', s: 'g', u: '', t: ['Press aur loader hydraulic se chalte hain. Multi-opening press ka closing mechanical aur hydraulic dono se sync hota hai. Oil, hose aur seal consumable hain.', 'Presses and loaders run on hydraulics. A multi-opening press closes in sync both mechanically and hydraulically. Oil, hoses and seals are consumables.'] },
    { n: 'Saw blade (cut-off / edge trim)', m: 'Saws', ln: ['pb', 'mdf', 'thin', 'lam'], re: /\bsaw\b|saw\s*blade|\btct\b/i, a: 'aari blade', s: 'w', u: 'pbl', t: ['PB line me mat ko lengthwise aur cross saw se kaata jata hai aur press ke baad side trimming saw se board size hota hai. Cut-to-size line me bhi saw hoti hai.', 'A PB line cuts the mat with lengthwise and cross saws and trims the board with a side trimming saw after the press. Cut-to-size lines have saws too.'] },
    { n: 'Sanding belt', m: 'Wide-belt sander', ln: ['pb', 'mdf', 'thin'], re: /(?=.*(sand|abrasive|grit))(?=.*belt)|sanding|abrasive/i, a: 'sander patta', s: 'w', u: 'pbl', t: ['Wide-belt sander board ko final thickness aur smoothness deta hai. Belt consumable hai. Anti-static technology se belt life badhi hai.', 'The wide-belt sander brings the board to final thickness and smoothness. The belt is a consumable, and anti-static technology has improved belt life.'] },
    { n: 'Conveyor belt (heat resistant)', m: 'Conveyors', ln: ALL, re: /conveyor|(?=.*belt)(?=.*(heat|mat\b|forming))/i, a: 'transport patta', s: 'w', u: 'amm', t: ['Wood fibre, resin, garmi aur dabaav panel plant ki conveyor belts ke liye mushkil hota hai, isliye special belts lagti hain.', 'Wood fibre, resin, heat and pressure are tough on conveyor belts in panel plants, so special belts are used.'] },
    { n: 'Thermal oil / heating fluid', m: 'Heating system', ln: ALL, re: /thermal|heat\s*transfer|therminol|heating\s*oil/i, a: 'steam boiler', s: 'w', u: 'flk', t: ['Heating energy center dryer, hot press aur glue making section ko garmi deta hai (12-60 MW tak design). Dryer hot-air ya oil type hote hain, MDF presses me steam bhi aam hai.', 'The heating energy center supplies heat to the dryer, hot press and glue-making section (12-60 MW designs). Dryers are hot-air or oil type, and steam is also common in MDF presses.'] },
    { n: 'Weight / thickness gauge & sensors', m: 'Control & measuring', ln: ['mdf', 'thin', 'pb'], re: /gauge|sensor|probe|load\s*cell|encoder|plc/i, a: 'density profile', s: 'w', u: 'enc', t: ['MDF plants me basis weight gauge, density profile monitor aur thickness gauge se quality control hota hai. PB line PLC se control hoti hai.', 'MDF plants use basis weight gauges, density profile monitors and thickness gauges for control. A PB line is controlled by a PLC.'] },
    { n: 'Decor / melamine paper', m: 'Short-cycle press', ln: ['lam'], re: /decor|melamine|impregnat|overlay/i, a: 'paper', s: 'w', u: 'sie', t: ['Pre-lam me resin-soaked decorative paper sanded board par short-cycle press me chipkaya jata hai.', 'On the pre-lam line, resin-soaked decorative paper is bonded onto the sanded board in a short-cycle press.'] },
    { n: 'Press plate / embossing plate', m: 'Short-cycle press', ln: ['lam'], re: /emboss|caul|texture\s*plate|press\s*plate|platen/i, a: 'texture', s: 'w', u: 'sie', t: ['Short-cycle press me optional embossing plate wood jaisi texture deti hai.', 'In the short-cycle press an optional embossing plate gives a wood-like texture.'] },
    { n: 'Bearings, grease & gear oil', m: 'All rotating machines', ln: ALL, re: /bearing|grease|gear\s*oil|lubric/i, a: 'chikna', s: 'g', u: '', t: ['Refiner, dryer, flaker, sander jaisi har ghoomne wali machine me lagte hain.', 'Used in every rotating machine such as the refiner, dryer, flaker and sander.'] },
    { n: 'Pallets, strapping & packing', m: 'Packing', ln: ALL, re: /pallet|strap|packing|stretch|corner/i, a: 'wrap', s: 'g', u: '', t: ['Line ke end me board ki stacking, strapping aur packing me.', 'At the end of the line for stacking, strapping and packing boards.'] }
  ];
  const GEN = ['All rotating machines', 'Packing', 'Heating system'];
  const mAll = [...new Set(E.map(e => e.m))];
  const FACTS = [
    [['PB lines 110-500 m3/din ki hoti hain aur 4x8, 6x8, 6x9, 6x12 ft ke board banati hain.', 'PB lines run at 110-500 m3/day and make 4x8, 6x8, 6x9 and 6x12 ft boards.'], 'pbl'],
    [['PB ke dryer ke baad flakes ki moisture 5% se neeche rakhi jati hai (kahin lagbhag 2%).', 'After the PB dryer, flake moisture is kept under 5% (about 2% in some lines).'], 'flk'],
    [['Particle board ki density lagbhag 550-750 kg/m3 hoti hai.', 'Particle board density is about 550-750 kg/m3.'], 'pbc'],
    [['MDF ki density aam taur par 600-800 kg/m3 hoti hai.', 'MDF typically has a density of 600-800 kg/m3.'], 'wiki'],
    [['MDF blowline 40 mm se badhkar 1500 mm tak chaudi hoti hai.', 'The MDF blowline widens from 40 mm to 1500 mm.'], 'wiki'],
    [['Pressing se pehle MDF mat aam taur par 230-610 mm moti hoti hai.', 'Before pressing, an MDF mat is typically 230-610 mm thick.'], 'wiki'],
    [['Blowline me resin 100 bar tak ke pressure se inject ho sakti hai.', 'Resin can be injected into the blowline at pressures up to 100 bar.'], 'wiki'],
    [['IPCO press belt ki tolerance poori belt par sirf 50 micron (0.05 mm) hoti hai.', 'An IPCO press belt holds a tolerance of just 50 microns (0.05 mm) over the entire belt.'], 'ipco2'],
    [['Ultra-thin MDF/HDF line me final thickness 0.8-20 mm aur press speed 2500 mm/s tak batayi gayi hai.', 'An ultra-thin MDF/HDF line lists 0.8-20 mm final thickness and a press speed up to 2500 mm/s.'], 'ult'],
    [['3 mm thin HDF door skin ki study me best recipe 20% hardwood, 80% softwood aur 5% se kam bark thi.', 'In a study of 3 mm thin HDF door skins, the best recipe was 20% hardwood, 80% softwood and under 5% bark.'], 'bio'],
    [['HOMANIT ki ek thin HDF line ki saalana capacity lagbhag 2,50,000 m3 hai.', 'One HOMANIT thin HDF line has an annual capacity of about 250,000 m3.'], 'hom'],
    [['Pressurized refiner 30,000-3,00,000 m3 saalana ki MDF/HDF lines me use hota hai.', 'A pressurized refiner serves MDF/HDF lines of 30,000-300,000 m3 per year.'], 'ult'],
    [['Ek PB research study me UF resin 7-13% aur PMDI 2-6% (oven-dry wood weight par) test hui, press 180 C par 3 minute. Ye lab study hai, plant ki recipe alag ho sakti hai.', 'One PB research study tested UF resin at 7-13% and PMDI at 2-6% (on oven-dry wood weight), pressed at 180 C for 3 minutes. It is a lab study, so plant recipes can differ.'], 'par'],
    [['Short-cycle press sanded PB aur MDF/HDF par resin-soaked paper chipkati hai. Optional embossing plate texture deti hai.', 'A short-cycle press bonds resin-soaked paper onto sanded PB and MDF/HDF. An optional embossing plate adds texture.'], 'sie'],
    [['Heating energy center dryer, hot press aur glue making ko garmi deta hai (12-60 MW tak).', 'The heating energy center feeds the dryer, hot press and glue making (12-60 MW).'], 'flk']
  ];
  const BZO = [['🌳', ['Sirf Particle Board', 'Only Particle Board']], ['🌫️', ['Sirf MDF / Thin MDF-HDF', 'Only MDF / Thin MDF-HDF']], ['🎨', ['Sirf Pre-lam', 'Only Pre-lam']], ['🤝', ['PB aur MDF dono', 'Both PB and MDF']]];
  const BZL = [
    ['Knife-ring flaker', 0, ['PB line me chips ko flakes banati hai.', 'Turns chips into flakes on the PB line.']],
    ['Flaker knife', 0, ['Flaker ki knife PB line ka item hai.', 'The flaker knife belongs to the PB line.']],
    ['Wet flake silo', 0, ['PB me dryer se pehle flakes wet flake silo me rakhe jaate hain.', 'In PB, flakes wait in a wet flake silo before the dryer.']],
    ['Core and surface flake sifter', 0, ['PB me sukhe flakes core aur surface me alag hote hain.', 'In PB, dry flakes are split into core and surface.']],
    ['Glue blender for core and surface flakes', 0, ['PB me flakes alag blender me glue se milte hain.', 'In PB, flakes are mixed with glue in blenders.']],
    ['Refiner (defibrator)', 1, ['MDF/HDF me chips ko fibre banata hai.', 'Turns chips into fibre in MDF/HDF.']],
    ['Refiner plate', 1, ['Refiner ki disc plate fibre line ka spare hai.', 'The refiner plate is a spare of the fibre line.']],
    ['Blowline with resin injection', 1, ['MDF ka khaas hissa jaha resin aur wax inject hote hain.', 'The MDF-specific section where resin and wax are injected.']],
    ['Pendistor (fibre mat former)', 1, ['MDF forming me fibre ko mat me bichata hai.', 'Spreads fibre into a mat in MDF forming.']],
    ['Tube dryer with cyclone', 1, ['MDF me fibre tube dryer me sukhti hai aur cyclone alag karta hai.', 'In MDF, fibre is dried in a tube dryer and separated by a cyclone.']],
    ['Release agent spray on the fibre mat', 1, ['Thin HDF study me mat par spray hota hai.', 'Sprayed on the mat in the thin HDF study.']],
    ['Ultra-thin continuous press (0.8-20 mm)', 1, ['Ultra-thin MDF/HDF line ka press hai.', 'Press of an ultra-thin MDF/HDF line.']],
    ['Short-cycle press', 2, ['Resin-soaked paper ko board par chipkati hai.', 'Bonds resin-soaked paper onto the board.']],
    ['Resin-soaked decor paper', 2, ['Pre-lam line ka material hai.', 'A material of the pre-lam line.']],
    ['Embossing plate (wood texture)', 2, ['Short-cycle press me optional texture plate.', 'Optional texture plate in a short-cycle press.']],
    ['Drum chipper', 3, ['PB aur MDF/HDF dono lines ke key equipment me aata hai.', 'Listed as key equipment of both PB and MDF/HDF lines.']],
    ['Steel press belt', 3, ['IPCO belts particle board, MDF aur OSB teeno ke liye.', 'IPCO belts serve particle board, MDF and OSB.']],
    ['Wide-belt sander', 3, ['PB me sanding section hai aur MDF bhi sand hota hai.', 'PB has a sanding section and MDF is sanded too.']],
    ['Star cooler / cooling carousel', 3, ['PB me star cooler, MDF me star dryer ya cooling carousel.', 'A star cooler in PB, a star dryer or cooling carousel in MDF.']],
    ['Chipper knife', 3, ['Chipper dono lines me chips banata hai.', 'The chipper makes chips on both lines.']]
  ];

  // ---- state ----
  let lm = 'exp', lnK = 'pb', lnQ = '', lnF = 'q', lf = 0, LQ = null, gm = 'ord', OG = null, BZ = null, SD = null;
  const mLines = ln => ln.map(k => LI[k] + ' ' + LS[k]).join(' · ');
  const srcA = u => LSRC[u] ? `<a class="rc-src" href="${esc(LSRC[u][1])}" target="_blank" rel="noopener noreferrer">🌐 ${esc(LSRC[u][0])} ↗</a>` : '';
  const srcB = e => e.s === 'w' && e.u ? srcA(e.u) : `<span class="rc-src g">📘 ${tr('Aam jankari. Maintenance se confirm karo', 'General knowledge. Confirm with maintenance')}</span>`;
  const eFind = name => E.find(e => e.re.test(name || ''));
  const stItems = () => { try { return Array.isArray(itemMaster) ? itemMaster : []; } catch (e) { return []; } };
  const sapOf = i => String(i.sap == null ? '' : i.sap).trim();
  const eCard = e => `<div class="rc-qa"><div class="rc-qh" role="button" tabindex="0"><span>${esc(e.n)}</span><em class="rc-tag" style="margin:0;font-style:normal">${esc(e.m)}</em></div><div class="rc-ans"><div class="rc-ch" style="margin-bottom:8px">${e.ln.length === 4 ? `<span class="rc-pill2 sap">${tr('Saari lines', 'All lines')}</span>` : e.ln.map(k => `<span class="rc-pill2 sap">${LI[k]} ${LS[k]}</span>`).join('')}</div>${esc(pk(e.t))}<div style="margin-top:8px">${srcB(e)}</div></div></div>`;
  const lnNote = () => `<div class="rc-note">${tr('Ye jankari internet ke supplier, research aur reference pages se li gayi hai. Aapke plant ki machine ya recipe alag ho sakti hai, isliye maintenance se confirm karo.', 'This info is collected from supplier, research and reference pages on the internet. Your plant machines or recipe may differ, so confirm with maintenance.')}</div>`;

  // ---- Explore ----
  function expHTML() {
    const k = LN[lnK], fc = FACTS[lf % FACTS.length];
    let h = `<div class="rc-chips">${LK.map(x => `<button class="rc-chip${x === lnK ? ' on' : ''}" data-a="l_k" data-x="${x}">${LI[x]} ${LS[x]}</button>`).join('')}</div>`;
    h += `<div class="rc-box"><span class="rc-tag">${esc(k.n)}</span><div style="font-size:13px;line-height:1.55">${esc(pk(k.d))}</div><div class="rc-us" style="margin-top:10px">🏷️ <b>${tr('Board kaha use hota hai', 'Where the board is used')}:</b> ${esc(pk(k.use))}</div></div>`;
    h += `<div class="rc-hn" style="margin:4px 0 8px"><b>${tr('Process: tap karke dekho', 'Process: tap to open')}</b></div>`;
    h += k.st.map((s, i) => `<div class="rc-qa"><div class="rc-qh" role="button" tabindex="0"><span>${i + 1}. ${esc(s[0])}</span><em class="rc-tag" style="margin:0;font-style:normal;max-width:45%;text-align:center">${esc(s[1])}</em></div><div class="rc-ans">${esc(pk(s[2]))}${s[3].length ? `<div style="margin-top:8px"><small class="rc-hn">${tr('Yaha lagne wale material / spare', 'Materials / spares used here')}</small><div>${s[3].map(w => `<i class="rc-wp">${esc(w)}</i>`).join('')}</div></div>` : ''}</div></div>`).join('');
    h += `<div class="rc-fact"><small>💡 ${tr('Kya aap jaante ho?', 'Did you know?')}</small>${esc(pk(fc[0]))}<div style="margin-top:6px">${srcA(fc[1])}</div><button class="rc-chip" data-a="l_fact" style="margin-top:8px">🎲 ${tr('Agla fact', 'Next fact')}</button></div>`;
    h += `<div class="rc-hn" style="margin:12px 0 6px"><b>🌐 ${tr('Internet sources', 'Internet sources')}</b></div>` + k.src.map(u => `<div style="margin-bottom:6px">${srcA(u)}</div>`).join('');
    h += `<button class="rc-gh" data-a="l_news" style="width:100%;margin-top:10px">📰 ${tr('Live industry khabar dekho', 'See live industry news')}</button>` + lnNote();
    return { b: h, f: '' };
  }
  // ---- Find (search + store scan) ----
  function findHTML() {
    const q = lnQ.trim().toLowerCase();
    const es = E.filter(e => !q || (e.n + ' ' + e.m + ' ' + (e.a || '') + ' ' + e.t[0] + ' ' + e.t[1]).toLowerCase().includes(q));
    let h = es.map(eCard).join('') || `<div class="rc-note">${tr('Kuch nahi mila. Chipper, refiner, belt, resin jaisa kuch likho.', 'Nothing found. Try chipper, refiner, belt or resin.')}</div>`;
    if (q.length >= 2) {
      const its = stItems().filter(i => String(i.name || '').toLowerCase().includes(q) || sapOf(i).toLowerCase().includes(q)).slice(0, 8);
      if (its.length) h += `<div class="rc-hn" style="margin:12px 0 6px"><b>🏬 ${tr('Aapke store ke items', 'Items in your store')}</b></div>` + its.map(i => { const e = eFind(i.name); return `<div class="rc-nw"><b>${esc(i.name)}</b><p>SAP ${esc(sapOf(i))}${U(i) ? ' · ' + esc(U(i)) : ''}</p>${e ? `<div class="rc-us">🏭 <b>${esc(e.m)}</b> · ${mLines(e.ln)}</div>` : `<div class="rc-us" style="background:rgba(180,83,9,.1)">${tr('Match nahi mila, maintenance se pucho', 'No match found, ask maintenance')}</div>`}</div>`; }).join('');
    }
    return h;
  }
  function scanHTML() {
    const its = stItems(); if (!its.length) return `<div class="rc-e"><div class="big">🏬</div><b>${tr('Store data abhi load nahi hua', 'Store data not loaded yet')}</b>${tr('Items load hone ke baad dobara try karo.', 'Try again after the items load.')}</div>`;
    const g = {}; let none = 0;
    its.forEach(i => { const e = eFind(i.name); if (e) (g[e.m] = g[e.m] || []).push(i); else none++; });
    const ks = Object.keys(g).sort((a, b) => g[b].length - g[a].length);
    return `<div class="rc-note">${tr('Item ke naam me keyword milane se ye guess hota hai, 100% sahi nahi. ', 'This is a keyword guess from item names, not 100% exact. ')}<b>${its.length - none}/${its.length}</b> ${tr('items match hue.', 'items matched.')}</div>` +
      (ks.map(m => `<div class="rc-qa"><div class="rc-qh" role="button" tabindex="0"><span>${esc(m)}</span><em class="rc-tag" style="margin:0;font-style:normal">${g[m].length} ${tr('items', 'items')}</em></div><div class="rc-ans">${g[m].slice(0, 15).map(i => `<div class="rc-hn">• ${esc(i.name)} <small>(${esc(sapOf(i))})</small></div>`).join('')}${g[m].length > 15 ? `<div class="rc-hn">+ ${g[m].length - 15} ${tr('aur', 'more')}</div>` : ''}</div></div>`).join('') || `<div class="rc-note">${tr('Koi item match nahi hua.', 'No item matched.')}</div>`);
  }
  function findView() {
    let h = `<div class="rc-chips"><button class="rc-chip${lnF === 'q' ? ' on' : ''}" data-a="l_fm" data-x="q">🔎 ${tr('Material dhundho', 'Search material')}</button><button class="rc-chip${lnF === 's' ? ' on' : ''}" data-a="l_fm" data-x="s">🏬 ${tr('Store scan', 'Store scan')}</button></div>`;
    if (lnF === 's') return { b: h + scanHTML() + lnNote(), f: '' };
    h += `<input class="rc-in" id="rcLf" type="search" placeholder="${esc(tr('Jaise: chipper knife, refiner, resin, belt...', 'e.g. chipper knife, refiner, resin, belt...'))}" value="${esc(lnQ)}"><div id="rcLl">${findHTML()}</div>` + lnNote();
    return { b: h, f: '' };
  }
  // ---- Quiz: where is this material used ----
  function lnMkQuiz(n) {
    const out = [], real = E.filter(e => !GEN.includes(e.m)), rnd = a => a[Math.floor(Math.random() * a.length)];
    const optsM = right => shuf([right].concat(shuf(mAll.filter(m => m !== right && !GEN.includes(m))).slice(0, 3))).map(m => ({ t: m, ok: m === right }));
    const stReal = stItems().map(i => ({ i, e: eFind(i.name) })).filter(x => x.e && !GEN.includes(x.e.m));
    const kinds = shuf(['a', 'a', 'a', 'b', 'b', 'b', 'c', 'c', 's', 's']).slice(0, n);
    kinds.forEach(kd => {
      const why = e => pk(e.t) + ' → ' + e.m + ' (' + mLines(e.ln) + ')';
      if (kd === 's' && stReal.length) {
        const x = rnd(stReal);
        out.push({ tag: tr('Aapke store se', 'From your store'), q: tr(`Aapke store ka item "${x.i.name}" (SAP ${sapOf(x.i)}) kis machine / section me lagta hai?`, `Your store item "${x.i.name}" (SAP ${sapOf(x.i)}) is used in which machine / section?`), o: optsM(x.e.m), e: why(x.e) });
      } else if (kd === 'c') {
        const one = E.filter(e => e.ln.length === 1), e = rnd(one);
        out.push({ tag: tr('Material → Line', 'Material → Line'), q: tr(`"${e.n}" kis line me lagta hai?`, `Which line uses "${e.n}"?`), o: shuf(LK).map(k => ({ t: LI[k] + ' ' + LS[k], ok: k === e.ln[0] })), e: why(e) });
      } else if (kd === 'b') {
        const e = rnd(real), seen = new Set([e.n]), d = [];
        shuf(real.filter(x => x.m !== e.m)).forEach(x => { if (d.length < 3 && !seen.has(x.n)) { seen.add(x.n); d.push(x); } });
        out.push({ tag: tr('Machine → Material', 'Machine → Material'), q: tr(`"${e.m}" me kaunsa material / spare lagta hai?`, `Which material / spare is used in "${e.m}"?`), o: shuf([{ t: e.n, ok: true }].concat(d.map(x => ({ t: x.n, ok: false })))), e: why(e) });
      } else {
        const e = rnd(E);
        out.push({ tag: tr('Material → Machine', 'Material → Machine'), q: tr(`"${e.n}" kis machine / section me lagta hai?`, `Which machine / section uses "${e.n}"?`), o: GEN.includes(e.m) ? shuf([e.m].concat(shuf(mAll.filter(m => m !== e.m)).slice(0, 3))).map(m => ({ t: m, ok: m === e.m })) : optsM(e.m), e: why(e) });
      }
    });
    return { q: out, i: 0, a: null, ok: 0 };
  }
  function quizView() {
    if (!LQ) LQ = lnMkQuiz(10);
    const st = B.ln, acc = st.tot ? Math.round(st.ok / st.tot * 100) : 0, n = LQ.q.length;
    let h = `<div class="rc-pbar"><i style="width:${Math.round(LQ.i / n * 100)}%"></i></div><div class="rc-note">${tr('Material ya machine dekhkar batao kahan lagta hai. Overall sahi', 'Say where a material or machine is used. Overall accuracy')}: <b>${acc}%</b> (${st.ok}/${st.tot})</div>`, f = '';
    if (LQ.i >= n) {
      const p = Math.round(LQ.ok / n * 100), msg = p >= 90 ? tr('Zabardast! 🎉', 'Excellent! 🎉') : p >= 60 ? tr('Achha, practice jaari rakho', 'Good, keep practising') : tr('Explore tab padho aur dobara try karo', 'Read the Explore tab and try again');
      h += `<div class="rc-sc"><div class="ring" style="--p:${p}"><div><b>${LQ.ok}/${n}</b><span>${tr('sahi', 'correct')}</span></div></div><p>${msg}</p></div>`;
      f = `<button class="rc-go" data-a="l_qr">🎲 ${tr('Naya round', 'New round')}</button>`;
    } else {
      const q = LQ.q[LQ.i];
      h += `<div class="rc-box"><span class="rc-tag">${esc(q.tag)} · ${LQ.i + 1}/${n}</span><h4>${esc(q.q)}</h4><div class="rc-op col">` + q.o.map((o, k) => {
        const c = LQ.a !== null ? (o.ok ? 'ok' : k === LQ.a ? 'bad' : '') : '';
        return `<button data-a="l_qo" data-x="${k}" class="${c}"${LQ.a !== null ? ' disabled' : ''}><b>${LQ.a !== null && o.ok ? '✓' : LQ.a !== null && k === LQ.a ? '✕' : LT[k]}</b><span>${esc(o.t)}</span></button>`;
      }).join('') + '</div>' + (LQ.a !== null ? `<div class="rc-ex"><small>${q.o[LQ.a].ok ? tr('✓ Sahi', '✓ Correct') : '✕ ' + tr('Sahi jawab', 'Right answer') + ': ' + LT[q.o.findIndex(o => o.ok)]}</small>${esc(q.e)}</div>` : '') + '</div>';
      if (LQ.a !== null) f = `<button class="rc-go" data-a="l_qn">${LQ.i < n - 1 ? tr('Next question', 'Next question') : tr('Result dekho', 'See result')} →</button>`;
    }
    return { b: h, f };
  }
  // ---- Games ----
  function ordStart(k) { const n = LN[k].st.length; let ix = shuf([...Array(n).keys()]), g = 0; while (ix.every((v, i) => v === i) && g++ < 10) ix = shuf(ix); OG = { k, ix, nx: 0, miss: 0, t0: Date.now(), t: 0 }; }
  function ordHTML() {
    let h = '';
    if (!OG) {
      h += `<div class="rc-note">${tr('Line chuno aur process ke steps sahi order me tap karo (pehla step pehle). Galat tap par miss ginta hai.', 'Pick a line and tap the process steps in the right order (first step first). Wrong taps count as misses.')} ${B.ln.ord ? '🏆 ' + tr('Best score', 'Best score') + ': <b>' + B.ln.ord + '</b>' : ''}</div><div class="rc-op col">` + LK.map(k => `<button data-a="l_os" data-x="${k}"><b>${LI[k]}</b><span>${esc(LN[k].n)} · ${LN[k].st.length} ${tr('steps', 'steps')}</span></button>`).join('') + '</div>';
      return { b: h, f: '' };
    }
    const k = LN[OG.k], n = k.st.length;
    h += `<div class="rc-pbar"><i style="width:${Math.round(OG.nx / n * 100)}%"></i></div><div class="rc-cn"><span>${esc(k.n)}</span><span class="rc-cat s">${tr('Miss', 'Misses')}: ${OG.miss}</span></div>`;
    if (OG.nx > 0) h += '<div class="rc-ls" style="margin-bottom:10px">' + k.st.slice(0, OG.nx).map((s, i) => `<div><span class="m ok">${i + 1}</span><span class="t">${esc(s[0])}</span><span class="n">${esc(s[1])}</span></div>`).join('') + '</div>';
    if (OG.nx >= n) {
      const sc = Math.max(0, 100 - OG.miss * 10), stars = OG.miss === 0 ? '⭐⭐⭐' : OG.miss <= 2 ? '⭐⭐' : '⭐';
      h += `<div class="rc-sc"><div class="ring" style="--p:${sc}"><div><b>${sc}</b><span>${tr('score', 'score')}</span></div></div><p>${stars} ${OG.miss === 0 ? tr('Perfect order!', 'Perfect order!') : tr('Process pura hua', 'Process complete')}</p><small>⏱ ${fmT(OG.t)} · ${tr('Best', 'Best')} ${B.ln.ord}</small></div>`;
      return { b: h, f: `<div class="rc-two e"><button class="rc-gh" data-a="l_or">🔀 ${tr('Line badlo', 'Change line')}</button><button class="rc-go" data-a="l_os" data-x="${OG.k}">🔁 ${tr('Dobara', 'Play again')}</button></div>` };
    }
    h += `<div class="rc-q">👆 ${tr('Agla step kaunsa hai?', 'Which step comes next?')}</div><div class="rc-op col">` + OG.ix.filter(i => i >= OG.nx).map(i => `<button data-a="l_oo" data-x="${i}"><b>?</b><span>${esc(k.st[i][0])}<small>${esc(k.st[i][1])}</small></span></button>`).join('') + '</div>';
    return { b: h, f: `<button class="rc-gh" data-a="l_or" style="width:100%">✕ ${tr('Chhodo', 'Quit')}</button>` };
  }
  function blzStart() { BZ = { q: shuf(BZL).slice(0, 10), i: 0, a: null, ok: 0, st: 0, bs: 0 }; }
  function blzHTML() {
    if (!BZ) blzStart();
    const n = BZ.q.length; let h = `<div class="rc-pbar"><i style="width:${Math.round(BZ.i / n * 100)}%"></i></div>`, f = '';
    if (BZ.i >= n) {
      const p = Math.round(BZ.ok / n * 100);
      h += `<div class="rc-sc"><div class="ring" style="--p:${p}"><div><b>${BZ.ok}/${n}</b><span>${tr('sahi', 'correct')}</span></div></div><p>${p >= 90 ? tr('Line master! 🎉', 'Line master! 🎉') : p >= 60 ? tr('Achha khela', 'Well played') : tr('Explore tab se seekho, dobara khelo', 'Learn from Explore, then play again')}</p><small>🔥 ${tr('Best streak', 'Best streak')}: ${BZ.bs} · 🏆 ${tr('Best score', 'Best score')}: ${B.ln.blitz}/10</small></div>`;
      return { b: h, f: `<button class="rc-go" data-a="l_br">🎲 ${tr('Naya game', 'New game')}</button>` };
    }
    const q = BZ.q[BZ.i];
    h += `<div class="rc-cn"><span>${tr('Line Blitz', 'Line Blitz')} ${BZ.i + 1}/${n}</span><span class="rc-cat n">🔥 ${tr('Streak', 'Streak')} ${BZ.st}</span></div>`;
    h += `<div class="rc-card"><span class="rc-cap">${tr('Kaunsi line?', 'Which line?')}</span><div class="rc-nm">${esc(q[0])}</div></div><div class="rc-op col">` + BZO.map((o, k) => {
      const c = BZ.a !== null ? (k === q[1] ? 'ok' : k === BZ.a ? 'bad' : '') : '';
      return `<button data-a="l_bo" data-x="${k}" class="${c}"${BZ.a !== null ? ' disabled' : ''}><b>${BZ.a !== null && k === q[1] ? '✓' : BZ.a !== null && k === BZ.a ? '✕' : o[0]}</b><span>${esc(pk(o[1]))}</span></button>`;
    }).join('') + '</div>';
    if (BZ.a !== null) { h += `<div class="rc-ex"><small>${BZ.a === q[1] ? tr('✓ Sahi', '✓ Correct') : '✕ ' + tr('Sahi jawab', 'Right answer') + ': ' + pk(BZO[q[1]][1])}</small>${esc(pk(q[2]))}</div>`; f = `<button class="rc-go" data-a="l_bn">${BZ.i < n - 1 ? tr('Next', 'Next') : tr('Result dekho', 'See result')} →</button>`; }
    return { b: h, f };
  }

  // ---- Store Match: real items from your item master -> machine -> line(s) ----
  const sdKey = i => sapOf(i) || String(i.name || '');
  const sdSets = () => { const o = []; for (let m = 1; m < 16; m++) o.push(LK.filter((k, b) => m & (1 << b))); return o; };
  const sdLbl = ln => ln.length === LK.length ? tr('Saari lines', 'All lines') : mLines(ln);
  const sdSame = (a, b) => a.length === b.length && a.every(k => b.includes(k));
  function sdPool() {
    const ok = stItems().filter(i => i && i.name && !B.ln.bad[sdKey(i)]).map(i => ({ i, e: eFind(i.name) })).filter(x => x.e && !GEN.includes(x.e.m));
    const has = ok.filter(x => { try { return stk(x.i); } catch (e) { return false; } });
    return has.length >= 8 ? has : ok;
  }
  function sdStart() {
    const p = sdPool(), seen = new Set(), pick = [];
    shuf(p).forEach(x => { const k = x.e.n; if (pick.length < 8 && !seen.has(k)) { seen.add(k); pick.push(x); } });
    const all = sdSets();
    const q = pick.map(x => {
      const e = x.e, o0 = shuf([e.m].concat(shuf(mAll.filter(m => m !== e.m && !GEN.includes(m))).slice(0, 3))).map(m => ({ t: m, ok: m === e.m }));
      const wrong = shuf(all.filter(l => !sdSame(l, e.ln)).sort((a, b) => Math.abs(a.length - e.ln.length) - Math.abs(b.length - e.ln.length) + (Math.random() - .5))).slice(0, 3);
      const o1 = shuf([e.ln.slice()].concat(wrong)).map(l => ({ t: sdLbl(l), ok: sdSame(l, e.ln) }));
      return { i: x.i, e, o0, o1 };
    });
    SD = { q, n: 0, s: 0, a: null, sc: 0, st: 0, bs: 0, r: [], t0: Date.now() };
  }
  function sdHTML() {
    if (!SD) sdStart();
    const n = SD.q.length;
    if (!n) return { b: `<div class="rc-e"><div class="big">🏬</div><b>${tr('Store ke items match nahi hue', 'No store items matched')}</b>${tr('Items load hone ke baad ya naam me chipper, belt, resin, bearing jaise keyword hone par game chalega.', 'The game works once items are loaded and names contain keywords like chipper, belt or resin.')}</div>`, f: '' };
    const max = n * 2;
    let h = `<div class="rc-pbar"><i style="width:${Math.round((SD.n * 2 + SD.s) / max * 100)}%"></i></div>`;
    if (SD.n >= n) {
      const p = Math.round(SD.sc / max * 100);
      h += `<div class="rc-sc"><div class="ring" style="--p:${p}"><div><b>${SD.sc}/${max}</b><span>${tr('points', 'points')}</span></div></div><p>${p >= 90 ? tr('Store master! 🎉', 'Store master! 🎉') : p >= 60 ? tr('Achha khela', 'Well played') : tr('Explore ya Find tab padho, dobara khelo', 'Read Explore or Find, then play again')}</p><small>🔥 ${tr('Best streak', 'Best streak')}: ${SD.bs} · 🏆 ${tr('Best', 'Best')}: ${B.ln.sd}/${max}</small></div>`;
      h += `<div class="rc-hn" style="margin:12px 0 6px"><b>${tr('Is round ke items', 'Items of this round')}</b></div><div class="rc-ls">` + SD.q.map((q, k) => `<div><span class="m ${SD.r[k] && SD.r[k][0] && SD.r[k][1] ? 'ok' : ''}">${SD.r[k] ? (SD.r[k][0] ? '✓' : '✕') + (SD.r[k][1] ? '✓' : '✕') : '–'}</span><span class="t">${esc(q.i.name)}</span><span class="n">${esc(q.e.m)}</span></div>`).join('') + '</div>' + lnNote();
      return { b: h, f: `<button class="rc-go" data-a="l_sr">🎲 ${tr('Naya round', 'New round')}</button>` };
    }
    const q = SD.q[SD.n], it = q.i, e = q.e, o = SD.s === 0 ? q.o0 : q.o1;
    const bin = U(it), stock = it.curr_stock != null && String(it.curr_stock).trim() !== '' ? esc(String(it.curr_stock)) : '';
    h += `<div class="rc-cn"><span>${tr('Item', 'Item')} ${SD.n + 1}/${n} · ${SD.s === 0 ? tr('Step 1: Machine', 'Step 1: Machine') : tr('Step 2: Line', 'Step 2: Line')}</span><span class="rc-cat n">🔥 ${tr('Streak', 'Streak')} ${SD.st}</span></div>`;
    h += `<div class="rc-card"><span class="rc-cap">🏬 ${tr('Aapke store ka item', 'Your store item')}</span><div class="rc-nm">${esc(it.name)}</div><div class="rc-ch" style="margin-top:6px"><span class="rc-pill2 sap">SAP ${esc(sapOf(it))}</span>${bin ? `<span class="rc-pill2 sap">📍 ${esc(bin)}</span>` : ''}${stock ? `<span class="rc-pill2 sap">📦 ${stock}</span>` : ''}</div></div>`;
    if (SD.s === 1) h += `<div class="rc-us" style="margin-bottom:8px">🏭 <b>${esc(e.m)}</b></div>`;
    h += `<div class="rc-q">${SD.s === 0 ? tr('Ye item kis machine / section me lagta hai?', 'Which machine / section uses this item?') : tr('Aur ye kin lines me lagta hai?', 'And which lines use it?')}</div><div class="rc-op col">` + o.map((x, k) => {
      const c = SD.a !== null ? (x.ok ? 'ok' : k === SD.a ? 'bad' : '') : '';
      return `<button data-a="l_so" data-x="${k}" class="${c}"${SD.a !== null ? ' disabled' : ''}><b>${SD.a !== null && x.ok ? '✓' : SD.a !== null && k === SD.a ? '✕' : LT[k]}</b><span>${esc(x.t)}</span></button>`;
    }).join('') + '</div>';
    let f = `<button class="rc-gh" data-a="l_sr" style="width:100%">✕ ${tr('Chhodo / naya round', 'Quit / new round')}</button>`;
    if (SD.a !== null) {
      const right = o.find(x => x.ok).t, good = o[SD.a].ok;
      h += `<div class="rc-ex"><small>${good ? tr('✓ Sahi', '✓ Correct') : '✕ ' + tr('Sahi jawab', 'Right answer') + ': ' + esc(right)}</small>`;
      if (SD.s === 1 || !good) h += `${esc(pk(e.t))}<div class="rc-us" style="margin-top:8px">🏭 <b>${esc(e.m)}</b> · ${esc(sdLbl(e.ln))}</div><div style="margin-top:8px">${srcB(e)}</div>`;
      if (SD.s === 1) h += `<div style="margin-top:8px"><button class="rc-chip" data-a="l_sx">🚫 ${tr('Ye match galat hai, hata do', 'Wrong match, remove this')}</button></div>`;
      h += '</div>';
      f = `<button class="rc-go" data-a="l_sn">${SD.s === 0 ? tr('Step 2: Line', 'Step 2: Line') : SD.n < n - 1 ? tr('Next item', 'Next item') : tr('Result dekho', 'See result')} →</button>`;
    }
    return { b: h, f };
  }
  function gameView() {
    let h = `<div class="rc-chips"><button class="rc-chip${gm === 'ord' ? ' on' : ''}" data-a="l_gm" data-x="ord">🧩 ${tr('Process Order', 'Process Order')}</button><button class="rc-chip${gm === 'blz' ? ' on' : ''}" data-a="l_gm" data-x="blz">⚡ Line Blitz</button><button class="rc-chip${gm === 'sd' ? ' on' : ''}" data-a="l_gm" data-x="sd">🏬 ${tr('Store Match', 'Store Match')}</button></div>`;
    const v = gm === 'ord' ? ordHTML() : gm === 'sd' ? sdHTML() : blzHTML();
    return { b: h + v.b, f: v.f };
  }
  function lnView() {
    const T = [['exp', '📖', tr('Explore', 'Explore')], ['find', '🔎', tr('Find', 'Find')], ['quiz', '🎯', 'Quiz'], ['game', '🎮', 'Game']];
    let h = `<div class="rc-hs" style="margin-top:6px"><span class="rc-sg t4" style="--i:${T.findIndex(t => t[0] === lm)};flex:1">${T.map(t => `<button class="${t[0] === lm ? 'on' : ''}" data-a="l_m" data-x="${t[0]}">${t[1]} ${t[2]}</button>`).join('')}</span></div>`;
    const v = lm === 'exp' ? expHTML() : lm === 'find' ? findView() : lm === 'quiz' ? quizView() : gameView();
    return { b: h + v.b, f: v.f };
  }
  function lnAct(a, x, y) {
    const top = () => { const b = bx.querySelector('.rc-bd'); if (b) b.scrollTop = 0; };
    const vib = ok => { try { navigator.vibrate && navigator.vibrate(ok ? 20 : [30, 40, 30]); } catch (e) {} };
    switch (a) {
      case 'l_m': lm = x; if (lm === 'quiz' && !LQ) LQ = lnMkQuiz(10); rend(); top(); break;
      case 'l_k': lnK = x; rend(true); break;
      case 'l_fact': lf = (lf + 1) % FACTS.length; rend(true); break;
      case 'l_fm': lnF = x; rend(); break;
      case 'l_news': tab = 'news'; nt = 'pnl'; nerr = ''; N.seen = Date.now(); sv(NK, N); dot(); getNews(nt); rend(); top(); break;
      case 'l_qo': { const q = LQ.q[LQ.i], k = +x, ok = q.o[k].ok; LQ.a = k; if (ok) LQ.ok++; B.ln.tot++; if (ok) B.ln.ok++; sv(BK, B); vib(ok); rend(true); const ex = bx.querySelector('.rc-ex'); if (ex) ex.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); break; }
      case 'l_qn': LQ.i++; LQ.a = null; rend(); top(); break;
      case 'l_qr': LQ = lnMkQuiz(10); rend(); top(); break;
      case 'l_gm': gm = x; rend(); break;
      case 'l_os': ordStart(x); rend(); top(); break;
      case 'l_or': OG = null; rend(); top(); break;
      case 'l_oo': {
        if (!OG) break;
        if (+x === OG.nx) { OG.nx++; vib(true); if (OG.nx >= LN[OG.k].st.length) { OG.t = Math.round((Date.now() - OG.t0) / 1000); const sc = Math.max(0, 100 - OG.miss * 10); if (sc > B.ln.ord) B.ln.ord = sc; sv(BK, B); } }
        else { OG.miss++; vib(false); toast(tr('Ye step abhi nahi, dobara socho', 'Not this step yet, think again')); }
        rend(true); break;
      }
      case 'l_bo': { const q = BZ.q[BZ.i], k = +x, ok = k === q[1]; BZ.a = k; if (ok) { BZ.ok++; BZ.st++; BZ.bs = Math.max(BZ.bs, BZ.st); } else BZ.st = 0; vib(ok); rend(true); const ex = bx.querySelector('.rc-ex'); if (ex) ex.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); break; }
      case 'l_bn': BZ.i++; BZ.a = null; if (BZ.i >= BZ.q.length && BZ.ok > B.ln.blitz) { B.ln.blitz = BZ.ok; sv(BK, B); } rend(); top(); break;
      case 'l_br': blzStart(); rend(); top(); break;
      case 'l_sr': sdStart(); rend(); top(); break;
      case 'l_so': {
        if (!SD || SD.a !== null) break;
        const q = SD.q[SD.n], o = SD.s === 0 ? q.o0 : q.o1, k = +x, ok = o[k].ok;
        SD.a = k; (SD.r[SD.n] = SD.r[SD.n] || [false, false])[SD.s] = ok;
        if (ok) { SD.sc++; SD.st++; SD.bs = Math.max(SD.bs, SD.st); } else SD.st = 0;
        B.ln.tot++; if (ok) B.ln.ok++; sv(BK, B); vib(ok); rend(true);
        const ex = bx.querySelector('.rc-ex'); if (ex) ex.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); break;
      }
      case 'l_sn': {
        if (!SD) break;
        if (SD.s === 0) SD.s = 1; else { SD.n++; SD.s = 0; if (SD.n >= SD.q.length && SD.sc > B.ln.sd) { B.ln.sd = SD.sc; sv(BK, B); } }
        SD.a = null; rend(); top(); break;
      }
      case 'l_sx': {
        if (!SD) break;
        B.ln.bad[sdKey(SD.q[SD.n].i)] = 1; sv(BK, B); toast(tr('Is item ko match se hata diya', 'Item removed from matching'));
        SD.n++; SD.s = 0; SD.a = null; if (SD.n >= SD.q.length && SD.sc > B.ln.sd) { B.ln.sd = SD.sc; sv(BK, B); } rend(); top(); break;
      }
    }
  }

  // ================= PROCESS: store ke process yaad karo + apne jodo =================
  const PK = 'recallProc', PR = ld(PK, { own: [], g: {} });
  if (!Array.isArray(PR.own)) PR.own = [];
  const P0 = [
    ['b1', '📥', ['Maal receive (GRN)', 'Goods receipt (GRN)'], ['PO aur challan milao', 'Match PO and challan'], ['Ginti aur quality check karo', 'Check quantity and quality'], ['Damage / short ho to challan par likho', 'Note damage or shortage on the challan'], ['SAP me GRN karo', 'Post the GRN in SAP'], ['Sahi bin me rakho, label lagao', 'Put away in the right bin and label it']],
    ['b2', '📤', ['Material issue', 'Material issue'], ['Approved slip lo', 'Take an approved slip'], ['Stock aur bin check karo', 'Check stock and bin'], ['FIFO / FEFO se uthao', 'Pick by FIFO / FEFO'], ['Receiver ke sign lo', 'Get the receiver to sign'], ['Usi din SAP me issue post karo', 'Post the issue in SAP the same day']],
    ['b3', '↩️', ['Material return', 'Material return'], ['Return slip lo', 'Take a return slip'], ['Condition check karo', 'Check the condition'], ['Sahi bin me rakho', 'Store in the right bin'], ['SAP me return posting karo', 'Post the return in SAP']],
    ['b4', '🚚', ['Returnable gate pass', 'Returnable gate pass'], ['Approval lo', 'Get approval'], ['Gate pass banao, due date likho', 'Make the gate pass with a due date'], ['Security entry karwao', 'Get the security entry'], ['Due date par follow-up karo', 'Follow up on the due date'], ['Wapas aane par check karke band karo', 'Check on return and close it']],
    ['b5', '🔢', ['Cycle count', 'Cycle count'], ['Aaj ke bin chuno', 'Pick the bins for today'], ['Bina system qty dekhe gino', 'Count without seeing the system qty'], ['Farak ho to dobara gino', 'Recount if there is a difference'], ['Kaaran dhundho aur likho', 'Find and write the cause'], ['Approval lekar adjust karo', 'Adjust after approval']],
    ['b6', '🛒', ['PR banana', 'Raising a PR'], ['Kam stock wale item dekho', 'Look at low stock items'], ['Open PO / pending GRN check karo', 'Check open PO / pending GRN'], ['Qty nikalo (Max minus stock)', 'Work out qty (Max minus stock)'], ['PR banao aur approval lo', 'Raise the PR and get approval'], ['Purchase se follow-up karo', 'Follow up with purchase']]
,
    ["b7","🔍",["Quality inspection","Quality inspection"],["Maal QC area me rakho","Move it to the QC area"],["QC ko inform karo","Inform QC"],["Result lo","Get the result"],["Pass maal ko unrestricted karo","Move passed stock to unrestricted"],["Reject ko block aur tag karo","Block and tag rejects"]],
    ["b8","🔙",["Vendor ko maal wapas","Return to vendor"],["Rejection report lo","Get the rejection report"],["Purchase ko batao","Inform purchase"],["SAP me return posting karo","Post the return in SAP"],["Challan aur gate pass banao","Make challan and gate pass"],["Debit note / replacement follow-up","Follow up debit note / replacement"]],
    ["b9","🧾",["Bill milaan (3-way match)","Invoice 3-way match"],["Bill receive karke date lagao","Receive and date-stamp the bill"],["PO se rate aur tax milao","Match rate and tax with PO"],["GRN se qty milao","Match qty with GRN"],["Farak ho to hold karo","Hold if there is a mismatch"],["Accounts ko bhejo","Send to accounts"]],
    ["b10","🔀",["Stock transfer","Stock transfer"],["Request aur approval lo","Get request and approval"],["Stock check karke pick karo","Check stock and pick"],["SAP me transfer post karo","Post the transfer in SAP"],["Challan ke saath bhejo","Send with a challan"],["Receipt confirm karwao","Get receipt confirmed"]],
    ["b11","🛠️",["Job work / Subcontracting","Job work / Subcontracting"],["Job work PO check karo","Check the job work PO"],["Challan banakar maal bhejo","Send with a delivery challan"],["Vendor stock track karo","Track stock at vendor"],["Processed maal receive karo","Receive processed material"],["Balance / scrap ka hisaab karo","Reconcile balance and scrap"]],
    ["b12","♻️",["Scrap disposal","Scrap disposal"],["Scrap alag karke list banao","Segregate and list scrap"],["Approval lo","Get approval"],["SAP me scrapping post karo","Post scrapping in SAP"],["Buyer ko tolkar do","Weigh and hand to buyer"],["Gate pass aur bill file karo","File gate pass and bill"]],
    ["b13","🐢",["Slow / dead stock review","Slow / dead stock review"],["Ageing report nikalo","Pull the ageing report"],["Physical check karo","Check physically"],["User dept se poochho","Ask the user department"],["Action tay karo","Decide the action"],["Har mahine follow-up karo","Follow up monthly"]],
    ["b14","🧪",["Chemical storage aur expiry","Chemical storage and expiry"],["MSDS aur label padho","Read MSDS and label"],["Alag aur hawadar jagah rakho","Store apart, ventilated"],["Batch aur expiry likho","Record batch and expiry"],["FEFO se issue karo","Issue by FEFO"],["Har hafte expiry check karo","Check expiry weekly"]],
    ["b15","📅",["Month-end closing","Month-end closing"],["Pending GRN clear karo","Clear pending GRN"],["Pending issue / return post karo","Post pending issues / returns"],["Open gate pass aur transfer dekho","Review open gate passes and transfers"],["Stock reconcile karo","Reconcile stock"],["Report bhejo","Send the report"]],
    ["b16","🆕",["Naya material code","New material code"],["Pehle search karo","Search first"],["Poori spec ikattha karo","Collect full specification"],["Request bhejo aur approval lo","Send request and get approval"],["Code verify karo","Verify the new code"],["Min / Max aur bin set karo","Set Min / Max and bin"]],
    ["b17","🚛",["Non-returnable gate pass","Non-returnable gate pass"],["Kaaran aur document check karo","Check reason and document"],["Approval lo","Get approval"],["NRGP banao","Make the NRGP"],["Security se jaanch karwao","Security verification"],["Signed copy file karo","File the signed copy"]],
    ["b18","🚨",["Emergency issue","Emergency issue"],["Breakdown confirm karo","Confirm the breakdown"],["Emergency slip aur approval lo","Get emergency slip and approval"],["Maal do aur sign lo","Issue and take signature"],["SAP entry jaldi karo","Post in SAP promptly"],["Min stock check karo","Check minimum stock"]]
  ].map(p => ({ id: p[0], ic: p[1], n: p[2], s: p.slice(3), base: true }));
  // har base process ki detail: c=category, a=kya hai, d=documents, w=aam galti, s=[step hi, step en, SAP]
  const PX = {
    b1: { c: 'in', a: ["Vendor se aaya maal check karke stock me lena.","Checking vendor material and taking it into stock."], d: "PO, challan / invoice, LR, e-way bill, test certificate", w: ["Bina gine challan sign kar dena.","Signing the challan without counting."], s: [["PO number, item code, rate, qty aur delivery date dekho. PO na ho to purchase se confirm kiye bina receive mat karo.","Check PO number, item code, rate, qty and delivery date. Without a PO, do not receive until purchase confirms.","ME23N"],["Packing list se gino / tolo. Size, grade, brand aur expiry dekho. Technical item user dept / QC ko dikhao.","Count or weigh against the packing list. Check size, grade, brand and expiry. Get technical items checked by the user dept / QC.",""],["Driver ke sign ke saath remark likho, photo lo aur usi din purchase ko batao.","Write the remark with the driver's signature, take photos and inform purchase the same day.",""],["PO ke against movement 101. Challan number aur date sahi bharo, material document number challan par likho.","Movement 101 against the PO. Enter challan number and date correctly and write the material document number on the challan.","MIGO (101)"],["Code, naam, qty aur date ka label. Purana stock aage, naya peeche. SAP me bin update karo.","Label with code, name, qty and date. Old stock in front, new behind. Update the bin in SAP.","MM02 / bin master"]] },
    b2: { c: 'out', a: ["User department ko approved maang par material dena.","Giving material to a user department against an approved request."], d: "Requisition slip / reservation, issue register", w: ["Bina slip ke dena aur baad me entry karna.","Issuing without a slip and posting later."], s: [["Item code, qty, cost center / order aur authorised sign dekho.","Check item code, qty, cost center / order and the authorised signature.","MB25"],["Stock dekho aur bin me physically confirm karo. Kam ho to user ko turant batao.","Check stock and confirm physically in the bin. If short, tell the user at once.","MMBE / MB52"],["Pehle aaya pehle do. Expiry wale me jiski expiry pehle hai wo pehle.","First in goes out first. For dated items, the earliest expiry goes first.",""],["Naam, employee code aur sign. Qty receiver ke saamne gino.","Name, employee code and signature. Count in front of the receiver.",""],["201 cost center ke liye, 261 order ke liye. Slip par document number likho.","201 for a cost center, 261 for an order. Write the document number on the slip.","MIGO (201 / 261)"]] },
    b3: { c: 'out', a: ["Issue kiya hua bacha maal store me wapas lena.","Taking unused issued material back into the store."], d: "Return slip, original issue number", w: ["Kharab maal ko achhe stock me mila dena.","Mixing damaged material with good stock."], s: [["Slip me item, qty, kaaran aur purana issue document number ho.","The slip must have item, qty, reason and the original issue document number.","MB51"],["Naya / use kiya / kharab alag karo. Kharab ko alag tag karke rakho.","Separate new, used and damaged. Tag damaged items and keep them apart.",""],["Usi item ke bin me, purane batch ko aage rakhte hue.","In the same item's bin, keeping older batches in front.",""],["202 (cost center) ya 262 (order). Original issue ke reference se karo.","202 (cost center) or 262 (order), with reference to the original issue.","MIGO (202 / 262)"]] },
    b4: { c: 'gate', a: ["Repair, calibration ya trial ke liye bahar jaane wala maal jo wapas aayega.","Material going out for repair, calibration or trial that will come back."], d: "RGP, approval, delivery challan, photo", w: ["Due date ke baad follow-up bhool jana.","Forgetting to follow up after the due date."], s: [["User dept head / authorised person se kaaran aur vendor ke saath approval.","Approval with reason and vendor from the department head / authorised person.",""],["Item, serial number, qty, vendor aur wapasi ki tareekh. Photo lo.","Item, serial number, qty, vendor and return date. Take a photo.",""],["Gate register me entry, gaadi number aur security ke sign.","Gate register entry, vehicle number and security signature.",""],["Pending RGP list har hafte dekho, vendor aur user dono ko yaad dilao.","Review the pending RGP list weekly and remind both vendor and user.",""],["Serial number, condition aur accessories milao, phir RGP close karo.","Match serial number, condition and accessories, then close the RGP.",""]] },
    b5: { c: 'ctl', a: ["Roz thoda stock ginkar SAP se milana.","Counting a little stock every day and matching it with SAP."], d: "Count sheet, difference report", w: ["System qty dekhkar ginti likh dena.","Writing the count after seeing the system qty."], s: [["ABC ke hisaab se: A item zyada baar, C kam baar. Count document banao.","By ABC class: A items more often, C less. Create the count document.","MI01 / MI31"],["Count sheet me system qty chhupi rahe. Ho sake to do log.","Keep system qty hidden on the count sheet. Use two people if possible.","MI04"],["Dusra aadmi gine. Aas paas ke bin bhi dekho.","Let a second person count. Check nearby bins too.","MI11"],["Pending GRN / issue, galat bin, UOM galti ya damage check karo.","Check pending GRN / issue, wrong bin, UOM error or damage.","MB51"],["Value ke hisaab se sahi level ka approval, phir difference post karo.","Get approval at the right level for the value, then post the difference.","MI20 / MI07"]] },
    b6: { c: 'buy', a: ["Stock khatam hone se pehle purchase ko maang bhejna.","Sending a purchase request before stock runs out."], d: "PR, stock report, consumption history", w: ["Pending PO dekhe bina dobara PR banana.","Raising a PR again without checking pending POs."], s: [["Reorder level ya Min se neeche wale item nikalo.","List items below reorder level or Min.","MB52 / MD04"],["Jo pehle se aa raha hai use ghatao.","Subtract what is already on the way.","ME2M / ME5A"],["Qty = Max − (stock + aane wali qty). Lead time aur consumption bhi dekho.","Qty = Max − (stock + incoming qty). Also consider lead time and consumption.","MC.9"],["Sahi spec, make, required date aur cost center likho.","Give the correct spec, make, required date and cost center.","ME51N / ME54N"],["PO bana ya nahi, delivery kab, urgent item alag batao.","Check PO status and delivery date, flag urgent items.","ME53N"]] },
    b7: { c: 'in', a: ["Quality pass hone tak maal ko alag rakhna.","Keeping material apart until quality clears it."], d: "GRN, test certificate, inspection report", w: ["QC se pehle hi issue kar dena.","Issuing before QC clears it."], s: [["HOLD tag lagao, achhe stock se alag rakho.","Put a HOLD tag and keep it apart from good stock.","MIGO (101 to QI)"],["GRN number, item aur urgency likhkar bhejo.","Send GRN number, item and urgency.",""],["Likhit report: pass, reject ya deviation approval.","Written report: pass, reject or deviation approval.",""],["QI se unrestricted me transfer, phir bin me rakho.","Transfer from QI to unrestricted, then put away.","MIGO (321)"],["Red tag lagao aur purchase ko batao.","Red tag it and inform purchase.","MIGO (350)"]] },
    b8: { c: 'in', a: ["Reject ya galat maal vendor ko lautana.","Sending rejected or wrong material back to the vendor."], d: "Rejection report, return challan, gate pass, debit note", w: ["SAP entry ke bina maal gate se bhej dena.","Sending material out without the SAP entry."], s: [["Kaaran, qty aur photo ke saath.","With reason, qty and photos.",""],["Vendor se return ya replacement tay ho.","Agree return or replacement with the vendor.",""],["GRN ke reference se 122. Return PO ho to 161.","122 against the GRN; 161 if there is a return PO.","MIGO (122)"],["Non-returnable gate pass, vendor / transporter ke sign.","Non-returnable gate pass with vendor / transporter signature.",""],["Accounts ko copy do aur replacement track karo.","Give accounts a copy and track the replacement.","ME2M"]] },
    b9: { c: 'buy', a: ["PO, GRN aur bill teeno ka milaan.","Matching PO, GRN and invoice."], d: "PO, GRN, vendor invoice", w: ["GRN se zyada qty ka bill pass karwana.","Passing a bill for more than the GRN qty."], s: [["Inward register me entry, GSTIN aur PO number dekho.","Enter in the inward register; check GSTIN and PO number.",""],["Rate, discount, freight, GST.","Rate, discount, freight, GST.","ME23N"],["Sirf accept hui qty ka bill.","Bill only for the accepted qty.","MB51"],["Purchase ko likhkar batao.","Report it to purchase in writing.",""],["Sign ke saath do aur receiving lo. Invoice verification aksar accounts karta hai.","Hand over with signatures and get acknowledgement. Accounts usually does invoice verification.","MIRO"]] },
    b10: { c: 'out', a: ["Ek storage location ya plant se dusre me maal bhejna.","Moving material between storage locations or plants."], d: "Transfer request, challan, e-way bill (jahan lagu / if applicable)", w: ["Bhejne wale ne post kiya, lene wale ne receive hi nahi kiya.","Sender posts it but receiver never confirms."], s: [["Item, qty, kahan se kahan.","Item, qty, from and to.",""],["FIFO / FEFO, achhi packing.","FIFO / FEFO, pack well.","MMBE"],["Same plant: 311. Plant to plant: 301, ya 303 phir 305.","Same plant: 311. Plant to plant: 301, or 303 then 305.","MIGO (311 / 301)"],["Plant ke bahar ho to gate pass aur zaruri tax document.","Outside the premises, add gate pass and required tax documents.",""],["Signed challan wapas lo, qty milao.","Get the signed challan back and match qty.","MB51"]] },
    b11: { c: 'gate', a: ["Cutting, coating jaise kaam ke liye vendor ko maal dena aur wapas lena.","Sending material to a vendor for cutting, coating etc. and taking it back."], d: "Job work PO, delivery challan, e-way bill (jahan lagu / if applicable)", w: ["Vendor ke paas pada stock bhool jana.","Losing track of stock lying with the vendor."], s: [["Kaunsa maal, kitna, kya output, kab tak.","Which material, how much, what output, by when.","ME23N"],["GST me inputs aam taur par 1 saal me wapas aane chahiye; accounts se confirm karo.","Under GST, inputs normally must return within 1 year; confirm with accounts.","MIGO (541)"],["Har hafte pending qty dekho.","Review pending qty weekly.","MBLB / ME2O"],["Output ka GRN; component consumption saath me lagta hai.","GRN for output; component consumption posts with it.","MIGO (101 + 543)"],["Bacha maal wapas lo aur wastage milao.","Take back leftovers and match wastage.","MIGO (542)"]] },
    b12: { c: 'ctl', a: ["Bekaar maal ko approval ke saath nikalna.","Disposing of unusable material with approval."], d: "Scrap note, approval, weighment slip, gate pass, invoice", w: ["Bina tulai aur approval ke scrap uthne dena.","Letting scrap leave without weighment and approval."], s: [["Metal, wood, plastic, e-waste, hazardous alag.","Keep metal, wood, plastic, e-waste and hazardous apart.",""],["Kaaran aur value ke saath committee / head se.","From committee / head, with reason and value.",""],["Stock item ho to 551 (blocked se 555). Policy ke hisaab se.","For stock items use 551 (555 from blocked), as per policy.","MIGO (551)"],["Khali aur bhari gaadi ka weight, security aur accounts maujood. Hazardous sirf authorised vendor ko.","Empty and loaded weight, security and accounts present. Hazardous only to authorised vendors.",""],["Non-returnable gate pass, weighment slip, invoice ek saath.","Non-returnable gate pass, weighment slip and invoice together.",""]] },
    b13: { c: 'ctl', a: ["Na chalne wale stock ko pehchan kar action lena.","Finding stock that does not move and acting on it."], d: "Ageing report, action list", w: ["Sirf list banana, action na lena.","Making the list and taking no action."], s: [["90 / 180 / 365 din ke hisaab se.","By 90 / 180 / 365 days.","MC46 / MC50"],["Qty aur condition dekho, photo lo.","Check qty and condition, take photos.",""],["Kab aur kahan lagega, likhit me.","When and where it will be used, in writing.",""],["Use, transfer, vendor return ya scrap.","Use, transfer, return to vendor or scrap.",""],["Value kitni ghati, ye report karo.","Report how much value has reduced.",""]] },
    b14: { c: 'safe', a: ["Chemical, adhesive aur dated maal ko surakshit rakhna.","Storing chemicals, adhesives and dated items safely."], d: "MSDS / SDS, expiry register, PPE", w: ["Expiry tabhi dekhna jab issue karna ho.","Checking expiry only at the time of issue."], s: [["Hazard, temperature aur kiske saath nahi rakhna.","Hazards, temperature and what not to store with.",""],["Flammable aag se door, spill tray aur extinguisher paas.","Flammables away from heat, with spill tray and extinguisher nearby.",""],["GRN ke waqt hi SAP / register me.","At GRN, in SAP / register.",""],["Jiski expiry pehle, wo pehle.","Earliest expiry goes first.",""],["30 din wali list user dept aur QC ko bhejo.","Send the 30-day list to user dept and QC.","MB52"]] },
    b15: { c: 'ctl', a: ["Mahine ke end me sab entry poori karke stock band karna.","Completing all entries and closing stock at month end."], d: "Pending list, stock report, reconciliation", w: ["Entry agle mahine par taal dena.","Pushing entries into next month."], s: [["Gate entry register se GRN milao.","Match the gate register with GRNs.","MB51"],["Saari slip aur SAP entry milao.","Match every slip with a SAP entry.","MB25"],["In-transit aur overdue RGP ka status.","Status of in-transit stock and overdue RGPs.","MB5T"],["Count ke difference band karo.","Close count differences.","MI20"],["Stock value, consumption, dead stock.","Stock value, consumption, dead stock.","MB5B"]] },
    b16: { c: 'buy', a: ["Naye item ka SAP code sahi tarike se banwana.","Getting a SAP code created properly for a new item."], d: "Code request form, spec / datasheet", w: ["Pehle se code hote hue duplicate banwana.","Creating a duplicate when a code already exists."], s: [["Naam, part number aur size se dhundho.","Search by name, part number and size.","MM60"],["Size, grade, make, part number, UOM, photo.","Size, grade, make, part number, UOM, photo.",""],["Master data team ko standard format me.","To the master data team in the standard format.",""],["Description, UOM, material group, views check karo.","Check description, UOM, material group and views.","MM03"],["User dept ke saath consumption ke hisaab se.","With the user dept, based on consumption.","MM02"]] },
    b17: { c: 'gate', a: ["Maal jo bahar jayega aur wapas nahi aayega.","Material going out that will not return."], d: "NRGP, approval, invoice / challan", w: ["RGP wale maal par NRGP bana dena.","Using an NRGP for material that should return."], s: [["Sale, scrap, vendor return ya permanent transfer.","Sale, scrap, vendor return or permanent transfer.",""],["Authorised signatory se.","From an authorised signatory.",""],["Item, qty, party, gaadi number, reference.","Item, qty, party, vehicle number, reference.",""],["Gaadi me maal aur pass ka milaan.","Match the load with the pass.",""],["Gate out time ke saath.","With the gate-out time.",""]] },
    b18: { c: 'out', a: ["Raat ya chhutti me machine band ho to turant material dena.","Urgent issue at night or on holidays during a breakdown."], d: "Emergency slip, breakdown number", w: ["Agle din entry karna bhool jana.","Forgetting to post it the next day."], s: [["Shift in-charge ka naam aur machine number.","Shift in-charge name and machine number.",""],["Phone approval ho to naam, time likho aur baad me sign.","For phone approval note name and time, get signature later.",""],["Qty, receiver, time register me.","Record qty, receiver and time.",""],["Usi din ya agle working time sabse pehle.","Same day, or first thing next working time.","MIGO (261)"],["Kam ho gaya ho to PR.","Raise a PR if it has dropped.","MD04"]] }
  };
  const PC = [['all', 'Sab', 'All'], ['in', '📥 Inward', '📥 Inward'], ['out', '📤 Issue', '📤 Issue'], ['ctl', '🔢 Stock control', '🔢 Stock control'], ['buy', '🛒 Purchase', '🛒 Purchase'], ['gate', '🚚 Gate / Job work', '🚚 Gate / Job work'], ['safe', '🧪 Safety', '🧪 Safety'], ['my', '📌 Mere', '📌 Mine']];
  const pCatOf = p => PX[p.id] ? PX[p.id].c : 'my';
  // detail step ke text se milti hai, taaki badle hue process me galat step par na lage
  const pInfo = (p, s) => { const b = P0.find(z => z.id === p.id); if (!b) return null; const t = pk(s), k = b.s.findIndex(z => z.includes(t)); return k < 0 ? null : PX[p.id].s[k]; };
  const pT = a => a[S.lang === 'en' ? 1 : 0];
  let pv = 'list', pid = '', PG = null, PF = null, pn = 1, pc = 'all', pOpen = false;
  const pAll = () => P0.map(p => PR.own.find(o => o.id === p.id) || p).concat(PR.own.filter(o => !P0.some(p => p.id === o.id)));
  const pGet = () => pAll().find(p => p.id === pid);
  const pDue = p => PR.g[p.id] && PR.g[p.id].d <= Date.now();
  const pBtn = (a, t, c, x) => `<button class="${c || 'rc-gh'}" data-a="${a}"${x === undefined ? '' : ` data-x="${esc(x)}"`}>${t}</button>`;
  const pRow = (s, i) => `<div><span class="m ok">${i + 1}</span><span style="flex:1;font-weight:600">${esc(pk(s))}</span></div>`;

  function pFlow(p, n) {
    return '<ol class="rc-fl">' + p.s.slice(0, n).map((s, i) => {
      const d = pInfo(p, s), head = `<b>${i + 1}</b><span>${esc(pk(s))}</span>`;
      return d ? `<li><details${pOpen ? ' open' : ''}><summary>${head}</summary><p>${esc(pT(d))}${d[2] ? `<em>SAP: ${esc(d[2])}</em>` : ''}</p></details></li>` : `<li><div>${head}</div></li>`;
    }).join('') + '</ol>';
  }

  function pDone() {
    const g = PR.g[PG.id] || { l: -1 }, l = PG.miss ? 0 : Math.min(3, g.l + 1);
    PR.g[PG.id] = { l, d: Date.now() + GAP[l] * DAY }; sv(PK, PR);
  }
  function pOpts() {                       // "agla step" ke 4 option
    const p = pGet(), right = pk(p.s[PG.nx]);
    const other = shuf(p.s.slice(PG.nx + 1).map(pk)).concat(shuf(pAll().filter(x => x.id !== p.id).flatMap(x => x.s.map(pk))));
    PG.o = shuf([right].concat([...new Set(other)].filter(t => t !== right).slice(0, 3)));
  }
  function procView() {
    const p = pGet();
    if (pv === 'form') {
      return { b: `<div class="rc-note">${tr('Har step nayi line me likho. Keyboard ke mic se bolkar bhi likh sakte ho.', 'Write one step per line. You can also dictate with your keyboard mic.')}</div><input class="rc-in" id="rcPn" maxlength="60" placeholder="${tr('Process ka naam', 'Process name')}" value="${esc(PF.n)}"><textarea class="rc-ta" id="rcPs" placeholder="${tr('Step 1&#10;Step 2&#10;Step 3', 'Step 1&#10;Step 2&#10;Step 3')}" style="min-height:220px">${esc(PF.s)}</textarea>`,
        f: `<div class="rc-two">${pBtn('p_home', tr('Wapas', 'Back'))}${pBtn('p_save', '💾 Save', 'rc-go')}</div>` };
    }
    if (pv === 'io') {
      return { b: `<div class="rc-note">${tr('Dusre phone par bhejne ke liye Copy karo. Wahan yahi box me paste karke Import dabao.', 'Copy to move to another phone, then paste into this box there and tap Import.')}</div><textarea class="rc-ta" id="rcPi" style="min-height:180px"></textarea>`,
        f: `<div class="rc-two e">${pBtn('p_copy', '📋 ' + tr('Mere process copy', 'Copy my processes'))}${pBtn('p_imp', '⬇️ Import', 'rc-go')}</div>${pBtn('p_home', tr('Wapas', 'Back'), 'rc-gh')}` };
    }
    if (!p) {
      const list = pAll().sort((a, b) => (pDue(b) ? 1 : 0) - (pDue(a) ? 1 : 0)), due = list.filter(pDue).length;
      const shown = list.filter(x => pc === 'all' || pCatOf(x) === pc);
      const chips = '<div class="rc-chips">' + PC.map(c => pBtn('p_cat', tr(c[1], c[2]), 'rc-chip' + (pc === c[0] ? ' on' : ''), c[0])).join('') + '</div>';
      return { b: `<div class="rc-note">${due ? '🔔 <b>' + due + '</b> ' + tr('process aaj dohrane hain', 'to revise today') : tr('Process chuno: padho, phir game khelo. Apne store ke hisaab se badal bhi sakte ho.', 'Pick a process: read it, then play. You can change it to match your store.')}</div>${chips}<div class="rc-op col">` +
        (shown.length ? '' : `<div class="rc-note">${tr('Yahan abhi koi process nahi. Neeche se jodo.', 'No process here yet. Add one below.')}</div>`) + shown.map(x => { const g = PR.g[x.id]; return `<button data-a="p_open" data-x="${esc(x.id)}"><b>${esc(x.ic)}</b><span>${esc(pk(x.n))}<small>${x.s.length} steps · ${!g ? tr('Naya', 'New') : pDue(x) ? '🔔 ' + tr('Dohrao', 'Revise') : '⭐'.repeat(g.l + 1)}</small></span></button>`; }).join('') + `</div><div class="rc-sk">${pBtn('p_io', '🔁 Backup / Share', '')}</div>`,
        f: pBtn('p_new', '➕ ' + tr('Apna process jodo', 'Add your process'), 'rc-go') };
    }
    let h = `<div class="rc-cn"><span>${esc(p.ic)} ${esc(pk(p.n))}</span>${pBtn('p_home', '‹ ' + tr('Sab', 'All'), 'rc-chip')}</div>`, f = '';
    if (pv === 'read') {                     // poora flow + detail; chaho to pehle khud socho
      const x = P0.some(z => z.id === p.id) ? PX[p.id] : null;
      if (x) h += `<div class="rc-note"><b>${esc(pT(x.a))}</b><br>📄 ${esc(x.d)}</div>`;
      h += `<div class="rc-sk" style="margin:0 0 10px">${pBtn('p_all', pOpen ? '▲ ' + tr('Detail band karo', 'Hide details') : '▼ ' + tr('Sab detail kholo', 'Show all details'), '')}${pBtn('p_hide', '🙈 ' + tr('Khud yaad karo', 'Recall myself'), '')}</div>`;
      h += pFlow(p, pn);
      if (pn < p.s.length) h += `<div class="rc-sk">${pBtn('p_more', '🤔 ' + tr('Agla step socho, phir dekho', 'Guess the next step, then tap'), '')}</div>`;
      else if (x) h += `<div class="rc-note rc-warn">⚠️ <b>${tr('Aam galti', 'Common mistake')}:</b> ${esc(pT(x.w))}</div>`;
      h += `<div class="rc-sk">${pBtn('p_edit', '✎ ' + tr('Badlo', 'Edit'), '')}${PR.own.some(o => o.id === p.id) ? pBtn('p_del', p.base || P0.some(b => b.id === p.id) ? '↺ Original' : '🗑 Delete', '') : ''}</div>`;
      f = `<div class="rc-two e">${pBtn('p_ord', '🧩 ' + tr('Order lagao', 'Put in order'))}${pBtn('p_quiz', '🎯 ' + tr('Agla step?', 'Next step?'), 'rc-go')}</div>`;
    } else {
      h += `<div class="rc-pbar"><i style="width:${Math.round(PG.nx / p.s.length * 100)}%"></i></div><div class="rc-ls" style="margin-bottom:10px">${p.s.slice(0, PG.nx).map(pRow).join('')}</div>`;
      if (PG.nx >= p.s.length) {
        h += `<div class="rc-e"><div class="big">${PG.miss ? '💪' : '🏆'}</div><b>${PG.miss ? tr('Ho gaya, galti: ', 'Done, misses: ') + PG.miss : tr('Bina galti ke!', 'No mistakes!')}</b>${tr('Agli baar: ', 'Next revision: ') + gp(PR.g[p.id].l)}</div>`;
        f = pBtn('p_home', '✅ ' + tr('Ho gaya', 'Done'), 'rc-go');
      } else {
        h += `<div class="rc-q">👆 ${tr('Step', 'Step')} ${PG.nx + 1}?</div><div class="rc-op col">` + (PG.m === 'quiz' ? PG.o.map(t => `<button data-a="p_tap" data-x="${esc(t)}"><b>?</b><span>${esc(t)}</span></button>`) : PG.ix.filter(i => i >= PG.nx).map(i => `<button data-a="p_tap" data-x="${esc(pk(p.s[i]))}"><b>?</b><span>${esc(pk(p.s[i]))}</span></button>`)).join('') + '</div>';
      }
    }
    return { b: h, f };
  }
  const pForm = p => { PF = p ? { id: p.id, ic: p.ic, n: pk(p.n), s: p.s.map(pk).join('\n') } : { id: 'u' + Date.now(), ic: '📌', n: '', s: '' }; pv = 'form'; };
  const pClean = o => {                     // save / import dono ke liye jaanch
    const s = (Array.isArray(o && o.s) ? o.s : []).map(t => String(pk(t)).trim().slice(0, 160)).filter(Boolean).slice(0, 30), n = String(pk(o && o.n) || '').trim().slice(0, 60);
    return n && s.length >= 2 ? { id: /^[ub]\d+$/.test(o.id) ? o.id : 'u' + Date.now() + Math.floor(Math.random() * 1e4), ic: String(o.ic || '📌').slice(0, 4), n, s } : null;
  };
  const pPut = o => { const k = PR.own.findIndex(x => x.id === o.id); if (k < 0) PR.own.push(o); else PR.own[k] = o; delete PR.g[o.id]; };
  function procAct(a, x) {
    const p = pGet();
    if (a === 'p_home') { pid = ''; pv = 'list'; }
    else if (a === 'p_open') { pid = x; pv = 'read'; pn = pGet().s.length; pOpen = false; }
    else if (a === 'p_cat') { pc = x; return rend(true); }
    else if (a === 'p_all') { pOpen = !pOpen; return rend(true); }
    else if (a === 'p_hide') { pn = 1; pOpen = false; }
    else if (a === 'p_more') { pn++; return rend(true); }
    else if (a === 'p_new') pForm();
    else if (a === 'p_edit') pForm(p);
    else if (a === 'p_io') { pid = ''; pv = 'io'; }
    else if (a === 'p_save') {
      const o = pClean({ id: PF.id, ic: PF.ic, n: PF.n, s: PF.s.split('\n') });
      if (!o) return toast(tr('Naam aur kam se kam 2 step likho', 'Enter a name and at least 2 steps'));
      pPut(o); sv(PK, PR); pid = o.id; pv = 'read'; pn = o.s.length; toast('Save ✓');
    } else if (a === 'p_del') {
      if (!confirm(tr('Pakka? Ye badlav hat jayega.', 'Sure? This change will be removed.'))) return;
      PR.own = PR.own.filter(o => o.id !== pid); delete PR.g[pid]; sv(PK, PR); pid = ''; pv = 'list';
    } else if (a === 'p_copy') {
      const t = JSON.stringify(PR.own), box = $('rcPi'); box.value = t; box.select();
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast(tr('Copy ho gaya', 'Copied'))).catch(() => {});
      return;
    } else if (a === 'p_imp') {
      let list = [];
      try { list = [].concat(JSON.parse($('rcPi').value)).map(pClean).filter(Boolean); } catch (e) {}
      if (!list.length) return toast(tr('Sahi backup text paste karo', 'Paste valid backup text'));
      if (list.some(o => PR.own.some(m => m.id === o.id)) && !confirm(tr('Same process pehle se hai. Badal dein?', 'Some processes already exist. Replace them?'))) return;
      list.forEach(pPut); sv(PK, PR); pv = 'list'; toast(list.length + ' import ✓');
    } else if (a === 'p_ord' || a === 'p_quiz') {
      let ix = shuf(p.s.map((_, i) => i)), g = 0;
      while (ix.every((v, i) => v === i) && g++ < 10) ix = shuf(ix);
      PG = { id: p.id, m: a === 'p_quiz' ? 'quiz' : 'ord', ix, nx: 0, miss: 0 }; pv = 'play';
      if (PG.m === 'quiz') pOpts();
    } else if (a === 'p_tap') {
      const ok = x === pk(p.s[PG.nx]);
      try { navigator.vibrate && navigator.vibrate(ok ? 20 : [30, 40, 30]); } catch (e) {}
      if (!ok) { PG.miss++; return toast(tr('Nahi, dobara socho', 'No, think again')); }
      if (++PG.nx >= p.s.length) pDone(); else if (PG.m === 'quiz') pOpts();
      return rend(true);
    }
    rend();
  }

  // ================= VIEWS: SETTINGS =================
  function setHTML() {
    const sel = (k, arr, f) => `<select data-k="${k}">${arr.map(v => `<option value="${v}"${S[k] == v ? ' selected' : ''}>${f(v)}</option>`).join('')}</select>`;
    const sw = k => `<label class="rc-sw"><input type="checkbox" data-k="${k}"${S[k] ? ' checked' : ''}><i></i></label>`;
    const row = (t, s, c) => `<div class="rc-r"><div><b>${t}</b>${s ? `<small>${s}</small>` : ''}</div>${c}</div>`;
    const en = S.lang === 'en';
    return '<div class="rc-set">' +
      row('Language / भाषा', en ? 'Brainstorm, Interview and Updates' : 'Brainstorm, Interview aur Updates', `<span class="rc-sg" style="--i:${en ? 1 : 0}"><button data-a="lang" data-x="hi" class="${en ? '' : 'on'}">Hinglish</button><button data-a="lang" data-x="en" class="${en ? 'on' : ''}">English</button></span>`) +
      row('Large text', 'Easier to read on a small phone', sw('big')) +
      row('Auto popup', 'Show the drill by itself', sw('on')) +
      row('How often', 'Gap between popups', sel('days', [1, 2, 3, 7], v => v === 1 ? 'Every day' : 'Every ' + v + ' days')) +
      row('Time of day', S.mode === 'time' ? 'Same time every time' : 'Any time 10:00 to 17:00', `<span class="rc-sg" style="--i:${S.mode === 'time' ? 0 : 1}"><button data-v="time" class="${S.mode === 'time' ? 'on' : ''}">⏰ Fixed</button><button data-v="random" class="${S.mode === 'random' ? 'on' : ''}">🎲 Random</button></span>`) +
      (S.mode === 'time' ? row('Show at', 'Popup appears after this time', `<input type="time" data-k="time" value="${S.time}">`) : '') +
      row('Questions', 'Per session', sel('n', [3, 5, 10], v => v)) +
      row('Question style', 'Item → bin, bin → item, or both', sel('style', ['mix', 'bin', 'item'], v => v === 'mix' ? 'Mix' : v === 'bin' ? 'Item → Bin' : 'Bin → Item')) +
      row('Dead stock', 'Include items idle for 365+ days', sw('dead')) +
      row('Live updates', 'Fetch industry news in background', sw('news')) +
      row(tr('Brain progress', 'Brain progress'), tr('Score, yaad hai, mock aur practice stats reset (ideas aur stars bache rahenge)', 'Reset score, known marks, mock and practice stats (ideas and stars are kept)'), `<button class="rc-chip" data-a="rall">♻️ Reset</button>`) +
      '<div class="rc-hn">The popup never opens right at app start. It waits 45 seconds, and only shows when you have not touched the screen for 20 seconds. Wrong answers come back the next day first. Back button and Esc close this window.</div></div>';
  }

  // ================= RENDER =================
  const SUB = { drill: 'Rare item memory drill', brain: 'Scenario brainstorm', iv: 'Interview prep', prac: 'Numbers and SAP practice', ln: 'Where materials are used', news: 'Live industry updates', proc: 'Store process yaad karo' };
  bx.setAttribute('role', 'dialog'); bx.setAttribute('aria-modal', 'true'); bx.setAttribute('aria-label', 'Store Brain');
  function rend(keep) {
    const o = bx.querySelector('.rc-bd'), sc = o ? o.scrollTop : 0, en = S.lang === 'en';
    const v = showSet ? { b: setHTML(), f: '<button class="rc-go" data-a="set">✅ Save &amp; back</button>' } : tab === 'drill' ? drillView() : tab === 'brain' ? brainView() : tab === 'iv' ? ivView() : tab === 'prac' ? pracView() : tab === 'ln' ? lnView() : tab === 'proc' ? procView() : newsView();
    bx.className = 'rc-bx' + (S.big ? ' big' : '');
    bx.innerHTML = '<div class="rc-stripe"></div><div class="rc-h"><div class="rc-lg">🧠</div><div class="rc-tt"><b>STORE BRAIN</b><span>' + (showSet ? 'Settings' : SUB[tab]) + '</span></div>' +
      `<button class="rc-i rc-lang" data-a="lang" data-x="${en ? 'hi' : 'en'}" aria-label="Language">${en ? 'HI' : 'EN'}</button><button class="rc-i${showSet ? ' on' : ''}" data-a="set" aria-label="Settings">⚙️</button><button class="rc-i" data-a="snz" aria-label="Close">✕</button></div>` +
      `<div class="rc-tabs" style="--i:${TABS.findIndex(t => t[0] === tab)}"><span class="rc-pill"></span>${TABS.map(t => `<button data-a="tab" data-x="${t[0]}" class="${t[0] === tab && !showSet ? 'on' : ''}"><i>${t[1]}</i>${t[2]}</button>`).join('')}</div>` +
      '<div class="rc-bd">' + v.b + '</div>' + (v.f ? '<div class="rc-ft">' + v.f + '</div>' : '');
    const n = bx.querySelector('.rc-bd'); if (n && keep) n.scrollTop = sc;
    stopTm(); micStop();
    if (visible() && !showSet && tab === 'iv' && ivM === 'mock' && MK && MK.i < MK.q.length && !MK.rev) { tmTick(); tmI = setInterval(tmTick, 500); }
  }

  // ---- open / close (back button, Esc, backdrop, keyboard-safe height) ----
  let pushed = false;
  const vv = window.visualViewport;
  function fitVV() {
    const bk = $('rcBk'); if (!bk || !vv || !visible()) return;
    bk.style.bottom = 'auto'; bk.style.top = vv.offsetTop + 'px'; bk.style.height = vv.height + 'px';
  }
  if (vv) { vv.addEventListener('resize', fitVV); vv.addEventListener('scroll', fitVV); }
  const hide = fromPop => {
    stopTm(); micStop(); $('rcBk').style.display = 'none'; document.body.style.overflow = '';
    if (pushed) { pushed = false; if (!fromPop) { try { history.back(); } catch (e) {} } }
  };
  function snoozeDrill() { if (!showSet && tab === 'drill' && inProg()) { D.snz = Date.now() + 4 * HR; sv(DK, D); } }
  function closeBox() { snoozeDrill(); hide(); }
  function show(t) {
    showSet = false; if (t) tab = t;
    $('rcBk').style.display = 'flex'; document.body.style.overflow = 'hidden';
    if (!pushed) { try { history.pushState({ rc: 1 }, ''); pushed = true; } catch (e) {} }
    fitVV();
    if (tab === 'news') { N.seen = Date.now(); sv(NK, N); dot(); if (S.news !== false || !N.t[nt]) getNews(nt); }
    rend();
  }
  window.addEventListener('popstate', () => { if (visible()) { snoozeDrill(); pushed = false; hide(true); } });
  $('rcBk').addEventListener('click', e => { if (e.target === $('rcBk')) closeBox(); });
  bx.addEventListener('focusin', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) setTimeout(() => { try { e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) {} }, 300); });
  function toast(m) { const d = document.createElement('div'); d.className = 'rc-toast'; d.textContent = m; $('rcBk').appendChild(d); setTimeout(() => d.remove(), 1800); }

  // ================= DRILL logic =================
  function answer(k) {
    const q = R.q[R.i], key = q.o[k].v, ok = key === q.ans, used = !!(R.h || R.f), prev = (D.st[q.sap] || {}).l || 0;
    const nl = !ok ? 0 : used ? prev : Math.min(3, prev + 1);
    R.a = key; R.res[R.i] = { ok, hint: used, l: nl };
    if (trk()) { D.st[q.sap] = { l: nl, d: Date.now() + GAP[nl] * DAY }; bump(ok); }
    try { navigator.vibrate && navigator.vibrate(ok ? 20 : [30, 40, 30]); } catch (e) {}
    sv(DK, D); rend(true);
    const rs = bx.querySelector('.rc-rs'); if (rs) rs.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function finish() { if (trk()) { D.next = sched(S.days); D.dk = today(); D.snz = 0; sv(DK, D); } }
  function fifty() {
    const q = R.q[R.i], wrong = q.o.map((o, k) => k).filter(k => q.o[k].v !== q.ans);
    q.rm = shuf(wrong).slice(0, 2); R.f = 1; rend(true);
  }
  function openItem() {
    const q = R.q[R.i], it = itemMaster.find(i => i.sn === q.sn); if (!it) return;
    hide(true); ddItems = [it]; pickItem(0);
  }

  bx.addEventListener('click', e => {
    const h = e.target.closest('.rc-qh'); if (h) { h.parentNode.classList.toggle('o'); return; }
    const t = e.target.closest('[data-a],[data-v]'); if (!t) return;
    if (t.dataset.v) { S.mode = t.dataset.v; save(); rend(true); return; }
    const a = t.dataset.a, x = t.dataset.x, y = t.dataset.y;
    switch (a) {
      case 'set': showSet = !showSet; rend(); break;
      case 'lang': if (x !== S.lang) { S.lang = x; sv(SK, S); rend(true); } break;
      case 'tab': showSet = false; tab = x; if (tab === 'news') { N.seen = Date.now(); sv(NK, N); dot(); getNews(nt); } rend(); break;
      case 'hint': R.h = 1; rend(true); break;
      case 'fifty': fifty(); break;
      case 'o': answer(+x); break;
      case 'open': openItem(); break;
      case 'next': R.i++; R.a = null; R.h = 0; R.f = 0; if (R.i >= R.q.length) finish(); rend(); break;
      case 'skip': D.next = sched(S.days); D.snz = 0; sv(DK, D); hide(); break;
      case 'snz': closeBox(); break;
      case 'fin': hide(); break;
      case 'free': R = mkR(true); rend(); break;
      case 'retry': { const miss = R.q.filter((_, k) => !R.res[k].ok).map(q => Object.assign({}, q, { o: shuf(q.o), rm: null })); R = { q: miss, i: 0, a: null, h: 0, f: 0, res: [], free: false, retry: true }; rend(); break; }
      case 'bo': {
        const s = bcur(), st0 = BL[bi]; bans = +x; B.tot++;
        const ok = bans === s.a; if (ok) B.sc++;
        if (st0 && st0.i !== undefined) { if (ok) delete B.wrong[st0.i]; else B.wrong[st0.i] = 1; }
        sv(BK, B); try { navigator.vibrate && navigator.vibrate(ok ? 20 : [30, 40, 30]); } catch (er) {}
        rend(true);
        const ex = bx.querySelector('.rc-ex'); if (ex) ex.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        break;
      }
      case 'bnx': bi++; bans = null; bord = shuf([0, 1, 2, 3]); rend(); bx.querySelector('.rc-bd').scrollTop = 0; break;
      case 'brs': bStart(); rend(); bx.querySelector('.rc-bd').scrollTop = 0; break;
      case 'bsv': { micStop(); const v = (($('rcIa') || {}).value || '').trim(); if (v) { B.ideas.unshift(v); sv(BK, B); bdraft = ''; rend(true); } break; }
      case 'bdl': B.ideas.splice(+x, 1); sv(BK, B); rend(true); break;
      case 'bcp': {
        const txt = B.ideas.map((v, i) => (i + 1) + '. ' + v).join('\n');
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast(tr('Copy ho gaya', 'Copied'))).catch(() => toast(tr('Copy nahi ho paya', 'Could not copy')));
        break;
      }
      case 'bsr': if (confirm(tr('Score aur dobara-karne wali list reset karein?', 'Reset the score and the revisit list?'))) { B.sc = 0; B.tot = 0; B.wrong = {}; sv(BK, B); bStart(); rend(true); } break;
      case 'rall': if (confirm(tr('Brainstorm score, Interview "yaad hai" marks, mock history aur Practice stats reset karein? Aapke ideas aur star kiye sawal bache rahenge.', 'Reset Brainstorm score, Interview "known" marks, mock history and Practice stats? Your ideas and starred questions will be kept.'))) { B.sc = 0; B.tot = 0; B.wrong = {}; B.known = {}; B.mock = []; B.prac = { num: { ok: 0, tot: 0 }, sap: { ok: 0, tot: 0 } }; B.ln = { ok: 0, tot: 0, blitz: 0, ord: 0, sd: 0, bad: B.ln.bad || {} }; LQ = null; OG = null; BZ = null; SD = null; sv(BK, B); ivCur = -1; MK = null; bStart(); rend(true); toast(tr('Reset ho gaya', 'Reset done')); } break;
      case 'ivm': ivM = x; ivCur = -1; ivDraft = ''; rend(); break;
      case 'ivc': ivC = x; ivCur = -1; ivDraft = ''; rend(); break;
      case 'ivk': case 'ivst': {
        const op = [...bx.querySelectorAll('.rc-qa.o')].map(el => el.dataset.i);
        if (a === 'ivk') B.known[x] = y === '1'; else { if (B.star[x]) delete B.star[x]; else B.star[x] = 1; }
        sv(BK, B); rend(true);
        op.forEach(i => { const el = bx.querySelector('.rc-qa[data-i="' + i + '"]'); if (el) el.classList.add('o'); });
        break;
      }
      case 'mkn': MKn = +x; rend(true); break;
      case 'mks': MK = { q: mkPick(MKn), i: 0, rev: false, t0: Date.now(), rate: [], tt: [], ans: [], draft: '' }; rend(); bx.querySelector('.rc-bd').scrollTop = 0; break;
      case 'mkv': if (y !== 'skip' && !(MK.draft || '').trim()) { toast(tr('Pehle kuch likho ya bolo', 'Write or speak something first')); break; } micStop(); MK.ans[MK.i] = MK.draft || ''; MK.draft = ''; MK.pick = gradeBoth(MK.ans[MK.i], MK.q[MK.i]).sug; MK.tt[MK.i] = Math.round((Date.now() - MK.t0) / 1000); MK.rev = true; rend(); bx.querySelector('.rc-bd').scrollTop = 0; break;
      case 'mkp': MK.pick = +y; rend(true); break;
      case 'mkr':
        MK.rate[MK.i] = +y; MK.i++; MK.rev = false; MK.t0 = Date.now();
        if (MK.i >= MK.q.length) { B.mock.unshift({ ts: Date.now(), n: MK.q.length, avg: Math.round(MK.rate.reduce((p, c) => p + c, 0) / MK.q.length * 10) / 10 }); B.mock = B.mock.slice(0, 10); sv(BK, B); }
        rend(); bx.querySelector('.rc-bd').scrollTop = 0; break;
      case 'mkw': MK.q.forEach((qi, k) => { if (MK.rate[k] <= 3) B.star[qi] = 1; }); sv(BK, B); toast(tr('Star ho gaye', 'Starred')); rend(true); break;
      case 'mka': MK = null; rend(); break;
      case 'pm': PS.m = x; PS.q = []; rend(); break;
      case 'ps': PS.sub = x; PS.q = []; rend(); break;
      case 'po': {
        const q = PS.q[PS.i]; PS.a = +x; const ok = PS.a === q.a; if (ok) PS.ok++;
        const st = B.prac[PS.m]; st.tot++; if (ok) st.ok++; sv(BK, B);
        try { navigator.vibrate && navigator.vibrate(ok ? 20 : [30, 40, 30]); } catch (er) {}
        rend(true); const ex = bx.querySelector('.rc-ex'); if (ex) ex.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        break;
      }
      case 'pn': PS.i++; PS.a = null; rend(); bx.querySelector('.rc-bd').scrollTop = 0; break;
      case 'pr': PS.q = []; rend(); bx.querySelector('.rc-bd').scrollTop = 0; break;
      case 'ivs': if (y !== 'skip' && !ivDraft.trim()) { toast(tr('Pehle kuch likho ya bolo', 'Write or speak something first')); break; } micStop(); ivRev = true; rend(); bx.querySelector('.rc-bd').scrollTop = 0; break;
      case 'ivp': B.known[ivCur] = y === '1'; sv(BK, B); ivCur = ivPick(ivCur); ivRev = false; ivDraft = ''; rend(); bx.querySelector('.rc-bd').scrollTop = 0; break;
      case 'mic': micToggle(); break;
      case 'ivr': B.known = {}; sv(BK, B); ivCur = -1; rend(); break;
      case 'nt': nt = x; nerr = ''; getNews(nt); rend(); break;
      case 'nref': getNews(nt, true); break;
      default: if (a && a.indexOf('l_') === 0) lnAct(a, x, y); else if (a && a.indexOf('p_') === 0) procAct(a, x);
    }
  });
  bx.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('rc-qh')) { e.preventDefault(); e.target.parentNode.classList.toggle('o'); }
  });
  bx.addEventListener('input', e => {
    if (PF && e.target.id === 'rcPn') PF.n = e.target.value;
    else if (PF && e.target.id === 'rcPs') PF.s = e.target.value;
    else if (e.target.id === 'rcQs') { ivQ = e.target.value; const l = $('rcQl'); if (l) l.innerHTML = ivListHTML(); }
    else if (e.target.id === 'rcIa') setBox(e.target);
    else if (e.target.id === 'rcAns') setDraft(e.target.value);
    else if (e.target.id === 'rcLf') { lnQ = e.target.value; const l = $('rcLl'); if (l) l.innerHTML = findHTML(); }
  });
  bx.addEventListener('change', e => {
    const k = e.target.dataset.k; if (!k) return;
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (k === 'time' && !v) return;
    S[k] = (k === 'days' || k === 'n') ? +v : v;
    if (k === 'big') { sv(SK, S); rend(true); return; }
    save();
    if (k === 'days') rend(true);
    if (k === 'news') dot();
  });
  // keyboard: Esc closes, 1-4 / A-D answer, Enter = next
  document.addEventListener('keydown', e => {
    if (!visible()) return;
    if (e.key === 'Escape') { closeBox(); return; }
    if (showSet || tab !== 'drill' || !R || R.i >= R.q.length || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
    if (R.a) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const b = bx.querySelector('[data-a="next"]'); if (b) b.click(); } return; }
    const k = '1234'.indexOf(e.key) > -1 ? '1234'.indexOf(e.key) : 'abcd'.indexOf(e.key.toLowerCase());
    const q = R.q[R.i];
    if (k > -1 && k < q.o.length && !(R.f && q.rm && q.rm.includes(k))) answer(k);
  });

  // ================= WHEN TO SHOW =================
  const busy = () => document.querySelector('#scannerOverlay.open,#gpOv.show,.bp-back.open,.im-back.open,.lm-modal.open,.ph-sheet.open,#prmOv.on,#adminFrame') ||
    notifOpen || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
  function tick() {
    const now = Date.now();
    // quiet background news refresh (about every 6 hours)
    if (S.news !== false && navigator.onLine !== false && now - t0 > 20000 && now - (N.ts || 0) > 6 * HR && !nbusy.inv) getNews('inv', true, true);
    if (!S.on || !can('view') || !dataReady || !movList.length || document.visibilityState !== 'visible') return;
    if (visible() || now - t0 < 45000 || now - touch < 20000 || now < D.next || now < D.snz || busy()) return;
    const r = mkR(false);
    if (!r.q.length) { D.next = sched(1); sv(DK, D); return; }
    R = r; show('drill');
  }
  setInterval(tick, 30000);

  // header button: open Store Brain any time
  if (can('view')) {
    const b = document.createElement('button');
    b.id = 'rcOpen'; b.className = 'rc-btn'; b.textContent = '🧠'; b.setAttribute('aria-label', 'Store Brain');
    b.onclick = () => { if (!inProg()) R = mkR(false); show(); };
    document.querySelector('.user-area').prepend(b);
    dot();
  }
})();
