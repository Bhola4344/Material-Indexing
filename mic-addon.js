/* Main search box ke liye mic (voice search) addon */
(function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const box = document.getElementById('searchBox');
  const scan = document.getElementById('scanBtn');
  if (!box || !scan || document.getElementById('micBtn')) return;

  const style = document.createElement('style');
  style.textContent =
    '#micBtn{position:absolute;right:40px;top:50%;transform:translateY(-50%);width:30px;height:30px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--accent);display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .15s,color .15s}' +
    '#micBtn:active{transform:translateY(-50%) scale(.9)}#micBtn.live{color:var(--red)}#micBtn svg{width:19px;height:19px}' +
    '#searchWrap #clearSearch{right:74px}#searchWrap #searchBox{padding-right:74px}#searchWrap #searchBox:not(:placeholder-shown){padding-right:104px}#searchWrap #searchBox::placeholder{font-size:15px}';
  document.head.appendChild(style);

  const btn = document.createElement('button');
  btn.id = 'micBtn';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Speak to search');
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  scan.parentNode.insertBefore(btn, scan);

  const hint = box.placeholder;
  let rec = null;

  const toast = m => { if (typeof showToast === 'function') showToast(m, 'red'); };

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
    rec.interimResults = false;
    rec.onresult = ev => {
      let text = ev.results[0][0].transcript.trim().replace(/[.?!]+$/, '');
      const digits = text.replace(/[\s,\-]/g, '');
      if (/^\d+$/.test(digits)) {
        text = digits;
      }
      if (!text) return;
      box.value = text;
      box.dispatchEvent(new Event('input', { bubbles: true }));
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
      box.value = '';
      box.dispatchEvent(new Event('input', { bubbles: true }));
      box.placeholder = 'Sun raha hoon…';
    } catch (e) { done(); }
  }

  // awaaz se search me box focus me nahi hota, isliye bahar tap par list yahan se band hoti hai
  document.addEventListener('pointerdown', e => {
    if (document.activeElement !== box && !e.target.closest('#dropdown,#searchWrap') && typeof closeDropdown === 'function') closeDropdown();
  });

  btn.addEventListener('click', () => (rec ? stop() : start()));
  scan.addEventListener('click', stop);
  box.addEventListener('focus', stop);
})();
