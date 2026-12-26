/* learn.js - «أكمل تعلمك»: one entry that holds what to do next.
   Review and pronunciation side by side, and under them one screen with the
   100-verb table and its training, starting from any verb's own row. */
(function () {
  var screen, bodyEl, listBuilt = false;
  var DATA = window.VT || [];

  function arNum(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // the review card already knows today's numbers; borrow its line so the hub
  // never contradicts what the card below it says
  function reviewLine() {
    try {
      if (window.REV && window.REV.label) return window.REV.label(arNum);
    } catch (x) {}
    var cards = document.querySelectorAll('.hp-card, button');
    for (var i = 0; i < cards.length; i++) {
      var t = (cards[i].textContent || '').replace(/\s+/g, ' ').trim();
      if (/^مراجعة/.test(t) && /مستحق|جديد/.test(t)) return t.replace(/^مراجعة\s*/, '');
    }
    return 'اللي فات عليك';
  }

  function cards() {
    var wrap = el('div', 'lr-cards');
    var rev = el('button', 'lr-card lr-rev');
    rev.type = 'button';
    rev.appendChild(el('span', 'lr-ic', 'م'));
    rev.appendChild(el('b', 'lr-b', 'مراجعة'));
    rev.appendChild(el('span', 'lr-s', reviewLine()));
    rev.addEventListener('click', function () {
      close();
      try { window.PR && window.PR.open('rev'); } catch (x) {}
    });

    var pron = el('button', 'lr-card lr-pron');
    pron.type = 'button';
    pron.appendChild(el('span', 'lr-ic', 'ن'));
    pron.appendChild(el('b', 'lr-b', 'النطق'));
    pron.appendChild(el('span', 'lr-s', 'اسمع نفسك'));
    pron.addEventListener('click', function () {
      close();
      try { window.PR && window.PR.open('pron'); } catch (x) {}
    });

    wrap.appendChild(rev);
    wrap.appendChild(pron);
    return wrap;
  }

  function verbsCard(onClick) {
    var b = el('button', 'lr-card lr-verbs');
    b.type = 'button';
    b.appendChild(el('b', 'lr-b', 'تصريف الأفعال وجدول الـ١٠٠ فعل'));
    b.appendChild(el('span', 'lr-s', 'الجدول والتدريب في مكان واحد — من أي فعل تبدأ تدريبه'));
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }

  function buildList() {
    if (listBuilt) return;
    listBuilt = true;
    var host = el('div', 'lr-list');
    host.appendChild(el('p', 'lr-list-t', 'جدول الـ١٠٠ فعل · اضغط «درّب» على أي فعل تبدأ بيه'));
    DATA.forEach(function (v, i) {
      var row = el('div', 'lr-row');
      row.appendChild(el('span', 'lr-num', arNum(i + 1)));
      row.appendChild(el('span', 'lr-inf', v.inf));
      row.appendChild(el('span', 'lr-ar', v.ar));
      var go = el('button', 'lr-go', 'درّب');
      go.type = 'button';
      go.setAttribute('aria-label', 'درّب على ' + v.inf);
      go.addEventListener('click', function () {
        close();
        try {
          if (window.__vtDrill) window.__vtDrill(v.inf);
          else if (window.__openCjTable) window.__openCjTable();
        } catch (x) {}
      });
      row.appendChild(go);
      host.appendChild(row);
    });
    bodyEl.appendChild(host);
  }

  function open() {
    if (!screen) {
      screen = el('div', 'lr-screen');
      screen.id = 'learn-screen';
      var head = el('div', 'lr-head');
      var back = el('button', 'lr-back', '‹');
      back.type = 'button';
      back.setAttribute('aria-label', 'رجوع');
      back.addEventListener('click', close);
      head.appendChild(back);
      head.appendChild(el('h2', 'lr-h2', 'أكمل تعلمك'));
      screen.appendChild(head);
      bodyEl = el('div', 'lr-body');
      screen.appendChild(bodyEl);
      document.body.appendChild(screen);
    }
    bodyEl.innerHTML = '';
    bodyEl.appendChild(el('p', 'lr-intro', 'اللي بعده على طول، من غير ما تدوّر.'));
    bodyEl.appendChild(cards());
    var mix = el('button', 'lr-mix', 'ابدأ تدريب مخلوط · ٥ دقايق');
    mix.type = 'button';
    mix.addEventListener('click', function () {
      close();
      try { window.__spConj && window.__spConj(); } catch (x) {}
    });
    bodyEl.appendChild(mix);
    buildList();
    screen.classList.add('lr-open');
    document.documentElement.style.overflow = 'hidden';
  }

  function close() {
    if (screen) screen.classList.remove('lr-open');
    document.documentElement.style.overflow = '';
  }

  // the home block. The home screen is drawn by the app bundle, so this is
  // inserted next to the cards it belongs with and re-inserted if it is wiped.
  function inject() {
    if (document.getElementById('lr-hub')) return;
    var slot = document.getElementById('hp-hub-slot');
    if (slot) {
      slot.appendChild(hub());
      return;
    }
    var all = document.querySelectorAll('.hp-card, button');
    var anchor = null;
    for (var i = 0; i < all.length; i++) {
      var t = (all[i].textContent || '').replace(/\s+/g, ' ').trim();
      if (/^مراجعة/.test(t) && /مستحق|جديد/.test(t)) { anchor = all[i]; break; }
    }
    if (!anchor || !anchor.parentNode || !anchor.parentNode.parentNode) return;
    var grid = anchor.parentNode;
    var holder = grid.parentNode || grid;
    holder.insertBefore(hub(), grid);
  }

  function hub() {
    var h = el('section', 'lr-hub');
    h.id = 'lr-hub';
    h.dir = 'rtl';
    var top = el('div', 'lr-hub-top');
    top.appendChild(el('span', 'lr-hub-t', 'أكمل تعلمك'));
    h.appendChild(top);
    h.appendChild(cards());
    h.appendChild(verbsCard(function () { open(); }));
    return h;
  }

  var pending = false;
  function tick() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () { pending = false; inject(); });
  }

  function boot() {
    tick();
    new MutationObserver(tick).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.Learn = { open: open, close: close, verbs: DATA.length };
})();
