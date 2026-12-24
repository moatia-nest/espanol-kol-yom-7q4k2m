/* Practice — one screen with two real tabs: review and pronunciation.
   The tabs swap the content; nothing is stacked. Shadowing keeps its own door
   on the home screen, because it is the thing he cares about most and does not
   belong two taps down. Nothing here rates his pronunciation: he hears the
   original, records, hears himself and compares. */
(function () {
  if (!window.RVW) return;
  var TABS = [{ id: 'rev', label: 'مراجعة' }, { id: 'say', label: 'النطق' }];
  var WORDS = {};
  window.RVW.forEach(function (w) { WORDS[w.id] = w; });

  var state = { tab: 'rev', flipped: false, said: null };
  var screen, bodyEl, tabsEl;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function arNum(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function appState() { return (window.__spGet && window.__spGet()) || {}; }
  function play(src) { if (!src) return; try { var a = new Audio(src); a.play().catch(function () {}); } catch (x) {} }
  function today() { return new Date().toISOString().slice(0, 10); }
  function dayOfYear() {
    var d = new Date();
    return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
  }

  function queue() {
    if (window.REV && window.REV.queue) { try { return window.REV.queue() || []; } catch (x) {} }
    return [];
  }
  function label() {
    if (window.REV && window.REV.label) { try { return window.REV.label(arNum); } catch (x) {} }
    return 'مفيش حاجة';
  }

  function mount() {
    if (document.getElementById('pr-screen')) return;
    screen = el('div', 'rv-screen pr-screen');
    screen.id = 'pr-screen';
    var head = el('div', 'rv-head');
    var back = el('button', 'rv-back', '‹');
    back.type = 'button';
    back.setAttribute('aria-label', 'رجوع');
    back.addEventListener('click', close);
    head.appendChild(back);
    head.appendChild(el('h2', 'rv-h2', 'المراجعة والنطق'));
    screen.appendChild(head);

    tabsEl = el('div', 'pr-tabs');
    screen.appendChild(tabsEl);

    bodyEl = el('div', 'rv-body pr-body');
    screen.appendChild(bodyEl);
    document.body.appendChild(screen);
  }

  function paintTabs() {
    tabsEl.innerHTML = '';
    TABS.forEach(function (t) {
      var b = el('button', 'pr-tab' + (state.tab === t.id ? ' pr-on' : ''), t.label);
      b.type = 'button';
      b.setAttribute('aria-pressed', state.tab === t.id ? 'true' : 'false');
      b.addEventListener('click', function () {
        if (state.tab === t.id) return;
        state.tab = t.id;
        state.flipped = false;
        paint();
      });
      tabsEl.appendChild(b);
    });
  }

  function paint() {
    paintTabs();
    bodyEl.innerHTML = '';
    if (state.tab === 'rev') paintReview();
    else paintSay();
  }

  /* ---------- review ---------- */
  function ringFor(id) {
    var s = appState(), card = (s.srs || {})[id];
    var b = card && typeof card.b === 'number' ? card.b : 0;
    var ring = el('span', 'vt-ring');
    ring.setAttribute('title', arNum(b) + ' من ٦ درجات');
    var fill = el('span', 'vt-ring-fill');
    fill.style.width = Math.round(Math.min(b, 6) / 6 * 100) + '%';
    ring.appendChild(fill);
    return ring;
  }

  function wordRow(id, withRing) {
    var w = WORDS[id];
    if (!w) return null;
    var row = el('div', 'pr-row');
    if (withRing) row.appendChild(ringFor(id));
    var text = el('span', 'pr-row-text');
    var es = el('bdi', 'pr-row-es', w.es);
    es.setAttribute('dir', 'ltr');
    text.appendChild(es);
    text.appendChild(el('span', 'pr-row-ar', w.ar || ''));
    row.appendChild(text);
    if (w.a) {
      var hear = el('button', 'pr-hear', '🔊');
      hear.type = 'button';
      hear.setAttribute('aria-label', 'اسمع ' + w.es);
      hear.addEventListener('click', function () { play(w.a); });
      row.appendChild(hear);
    }
    return row;
  }

  function paintReview() {
    var q = queue();
    var box = el('div', 'pr-block');
    var top = el('div', 'pr-top');
    top.appendChild(el('span', 'pr-top-t', 'مراجعة النهاردة'));
    top.appendChild(el('span', 'pr-top-n', label()));
    box.appendChild(top);

    var first = q.length ? WORDS[q[0]] : null;
    if (first) {
      var card = el('button', 'pr-card' + (state.flipped ? ' pr-card-flip' : ''));
      card.type = 'button';
      var es = el('div', 'pr-card-es', first.es);
      es.setAttribute('dir', 'ltr');
      card.appendChild(es);
      if (!state.flipped) {
        var ex = el('div', 'pr-card-ex');
        var e1 = el('bdi', '', first.ex || '');
        e1.setAttribute('dir', 'ltr');
        ex.appendChild(e1);
        card.appendChild(ex);
        card.appendChild(el('div', 'pr-card-hint', 'دوس على الكارت عشان تقلبه'));
      } else {
        card.appendChild(el('div', 'pr-card-ar', first.ar || ''));
        if (first.exAr) card.appendChild(el('div', 'pr-card-exar', first.exAr));
        card.appendChild(el('div', 'pr-card-hint', 'دوس تاني عشان ترجع'));
      }
      card.addEventListener('click', function () {
        state.flipped = !state.flipped;
        paint();
      });
      box.appendChild(card);

      if (first.a) {
        var hear = el('button', 'rv-btn pr-play', '🔊 اسمع الكلمة');
        hear.type = 'button';
        hear.addEventListener('click', function (e) { e.stopPropagation(); play(first.a); });
        box.appendChild(hear);
      }

      var go = el('button', 'pr-go', 'ابدأ المراجعة');
      go.type = 'button';
      go.addEventListener('click', function () {
        if (window.REV && window.REV.open) { close(); window.REV.open(); }
      });
      box.appendChild(go);
      box.appendChild(el('p', 'pr-note', 'المراجعة بتقيس اللي انت بتعمله — كتابة، إملاء، واختيار المعنى — ومش بتسألك تحكم على نفسك.'));
    } else {
      box.appendChild(el('p', 'pr-empty', 'مفيش كروت مستحقة دلوقتي. خد درس النهاردة أو اسمع شوية جمل.'));
    }
    bodyEl.appendChild(box);

    var rest = q.slice(1, 6).map(function (id) { return WORDS[id]; }).filter(Boolean);
    if (rest.length) {
      var list = el('div', 'pr-block');
      list.appendChild(el('div', 'pr-list-t', 'كلمات جاية في المراجعة'));
      rest.forEach(function (w) {
        var r = wordRow(w.id, true);
        if (r) list.appendChild(r);
      });
      bodyEl.appendChild(list);
    }
  }

  /* ---------- pronunciation ---------- */
  function sayItem() {
    var data = window.SHDW || [];
    var phrases = data.filter(function (d) { return d.kind === 'phrase' && d.a; });
    if (!phrases.length) return null;
    return phrases[dayOfYear() % phrases.length];
  }

  function paintSay() {
    var it = sayItem();
    var box = el('div', 'pr-block');
    if (!it) {
      box.appendChild(el('p', 'pr-empty', 'مفيش جمل بصوت جاهز.'));
      bodyEl.appendChild(box);
      return;
    }
    box.appendChild(el('div', 'pr-list-t', 'اسمع وكرر'));
    var card = el('div', 'pr-say');
    var es = el('div', 'pr-say-es');
    var b = el('bdi', '', it.es);
    b.setAttribute('dir', 'ltr');
    es.appendChild(b);
    card.appendChild(es);
    if (it.ar) card.appendChild(el('div', 'pr-say-ar', it.ar));
    var row = el('div', 'pr-row-btns');
    [[1, '🔊 اسمعها'], [0.85, '🔊 أبطأ']].forEach(function (p) {
      var btn = el('button', 'rv-btn', p[1]);
      btn.type = 'button';
      btn.addEventListener('click', function () {
        try { var a = new Audio(it.a); a.playbackRate = p[0]; a.play().catch(function () {}); } catch (x) {}
      });
      row.appendChild(btn);
    });
    card.appendChild(row);

    var recRow = el('div', 'pr-row-btns');
    var rec = el('button', 'pr-rec', '🎙 سجّل صوتك');
    rec.type = 'button';
    var mine = el('button', 'rv-btn', 'اسمعه لنفسك');
    mine.type = 'button'; mine.disabled = true;
    var cmp = el('button', 'rv-btn', 'قارن بالأصل');
    cmp.type = 'button'; cmp.disabled = true;
    var recUrl = null, mr = null, buf = [];
    rec.addEventListener('click', function () {
      if (mr && mr.state === 'recording') { mr.stop(); return; }
      if (!navigator.mediaDevices || !window.MediaRecorder) { rec.textContent = 'الميك مش متاح'; return; }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        mr = new MediaRecorder(stream);
        buf = [];
        mr.ondataavailable = function (e) { if (e.data && e.data.size) buf.push(e.data); };
        mr.onstop = function () {
          stream.getTracks().forEach(function (t) { t.stop(); });
          if (recUrl) URL.revokeObjectURL(recUrl);
          recUrl = URL.createObjectURL(new Blob(buf, { type: 'audio/webm' }));
          mine.disabled = false; cmp.disabled = false;
          rec.textContent = '🎙 سجّل تاني';
        };
        mr.start();
        rec.textContent = '⏹ خلص التسجيل';
      }).catch(function () { rec.textContent = 'الميك مرفوض'; });
    });
    mine.addEventListener('click', function () { if (recUrl) new Audio(recUrl).play().catch(function () {}); });
    cmp.addEventListener('click', function () {
      try {
        var a = new Audio(it.a);
        a.onended = function () { if (recUrl) new Audio(recUrl).play().catch(function () {}); };
        a.play().catch(function () {});
      } catch (x) {}
    });
    recRow.appendChild(rec); recRow.appendChild(mine); recRow.appendChild(cmp);
    card.appendChild(recRow);
    box.appendChild(card);

    box.appendChild(el('p', 'pr-note', 'مفيش تقييم آلي للنطق: بتسمع الأصل، بتسجل، بتسمع نفسك، وبتقارن.'));
    var more = el('button', 'rv-btn pr-more', 'جمل تانية في شادوينج');
    more.type = 'button';
    more.addEventListener('click', function () {
      if (window.Shadowing && window.Shadowing.open) { close(); window.Shadowing.open(); }
    });
    box.appendChild(more);
    bodyEl.appendChild(box);
  }

  /* ---------- api ---------- */
  function open(tab) {
    mount();
    state.tab = tab === 'say' ? 'say' : 'rev';
    state.flipped = false;
    paint();
    screen.classList.add('rv-open');
    return true;
  }
  function close() { if (screen) screen.classList.remove('rv-open'); }

  window.PR = { open: open, close: close, tab: function () { return state.tab; } };
})();
