/* Lesson — the day's lesson as one flow.
   Meet the words, recognise them, produce them, say one sentence out loud,
   close. One screen at a time, a thin bar across the top, and it remembers the
   exact step so leaving costs nothing and reopening continues there.
   Words come from today's plan item and nowhere else; grading goes through the
   app's own recordAnswer so points, streak, FSRS and the plan keep one truth. */
(function () {
  var STORE = 'sp.lesson.v1';
  var SHADOW = 'sp.shadow.v1';
  var CHUNK = 6;
  var PHASES = ['meet', 'recog', 'produce'];

  var st = null;          // live lesson state
  var screen, bodyEl, countEl, barFill, h2El;
  var AUD = (function () {
    var m = {};
    (window.RVW || []).forEach(function (w) { if (w && w.a) m[w.id] = w.a; });
    return m;
  })();

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function arNum(n) {
    return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; });
  }
  function appState() { return (window.__spGet && window.__spGet()) || {}; }
  function words() { return window.__spWords || []; }
  function byId() {
    var m = {};
    words().forEach(function (w) { m[w.id] = w; });
    return m;
  }
  function today() { return new Date().toISOString().slice(0, 10); }
  function readStore() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } }
  function writeStore(v) { try { localStorage.setItem(STORE, JSON.stringify(v)); } catch (e) {} }
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[áàäâ]/g, 'a').replace(/[éèëê]/g, 'e').replace(/[íìïî]/g, 'i')
      .replace(/[óòöô]/g, 'o').replace(/[úùüû]/g, 'u').replace(/ñ/g, 'n')
      .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function stripArt(s) { return s.replace(/^(el|la|los|las|un|una|unos|unas) /, ''); }
  function matches(input, target) {
    var a = norm(input), b = norm(target);
    if (!a) return false;
    return a === b || stripArt(a) === stripArt(b) || stripArt(a) === b || a === stripArt(b);
  }
  function play(src) {
    if (!src) return;
    try { var a = new Audio(src); a.play().catch(function () {}); } catch (x) {}
  }
  function shuffle(arr) {
    var r = arr.slice();
    for (var i = r.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = r[i]; r[i] = r[j]; r[j] = t;
    }
    return r;
  }

  /* ---------- today's lesson, straight from the plan ---------- */
  function doneItem(s, it) { return (s.unitsDone || []).indexOf(it.id) >= 0; }
  function planItem() {
    var s = appState(), plan = s.plan;
    if (!plan || !plan.items) return null;
    for (var i = 0; i < plan.items.length; i++) {
      var it = plan.items[i];
      if (it.kind === 'words' && !it.extra && !doneItem(s, it)) return it;
    }
    return null;
  }
  function keyOf(item) { return today() + '|' + item.id; }
  function savedFor(item) {
    var all = readStore();
    var e = all[keyOf(item)];
    return e && e.phase ? e : null;
  }

  /* the sentence he says out loud: a real recording from the app that uses the
     day's words, chosen by overlap. No clip means no say step, and the close
     says so rather than playing nothing. */
  function saySentence(wordList) {
    var items = window.SHDW || [];
    if (!items.length) return null;
    var want = [];
    wordList.forEach(function (w) {
      norm(w.es).split(' ').forEach(function (t) {
        if (t.length > 2 && t !== 'los' && t !== 'las' && t !== 'una' && t !== 'unos' && t !== 'unas' && want.indexOf(t) < 0) want.push(t);
      });
    });
    var best = null, bestN = 0;
    items.forEach(function (it) {
      if (!it.a || !it.es) return;
      var toks = norm(it.es).split(' ');
      var n = 0;
      toks.forEach(function (t) { if (want.indexOf(t) >= 0) n++; });
      if (n > bestN) { bestN = n; best = it; }
    });
    return bestN > 0 ? best : null;
  }

  /* ---------- state ---------- */
  function build(item) {
    var m = byId();
    var list = (item.wordIds || []).map(function (id) { return m[id]; }).filter(Boolean);
    var s = {
      item: item,
      words: list,
      day: today(),
      phase: 'open',
      chunk: 0,
      i: 0,
      passed: {},        // word id -> true once its produce step cleared
      bad: {},           // recog option index already refused on this question
      typed: '',
      checked: null,
      say: saySentence(list),
      said: false,
      skipped: false,
      finished: false
    };
    return s;
  }
  function restore(item) {
    var s = build(item);
    var e = savedFor(item);
    if (!e) return s;
    s.phase = e.phase;
    s.chunk = Math.min(e.chunk || 0, Math.max(0, Math.ceil(s.words.length / CHUNK) - 1));
    s.i = e.i || 0;
    (e.passed || []).forEach(function (id) { s.passed[id] = true; });
    if (s.phase === 'say' && !s.say) s.phase = 'close';
    return s;
  }
  function save() {
    if (!st || !st.item) return;
    var all = readStore();
    all[keyOf(st.item)] = {
      day: st.day, phase: st.phase, chunk: st.chunk, i: st.i,
      passed: Object.keys(st.passed).filter(function (k) { return st.passed[k]; })
    };
    writeStore(all);
  }
  function clearSaved(item) {
    var all = readStore();
    delete all[keyOf(item)];
    writeStore(all);
  }
  function passedN() {
    return st.words.filter(function (w) { return st.passed[w.id]; }).length;
  }
  function chunks() { return Math.max(1, Math.ceil(st.words.length / CHUNK)); }
  function chunkWords(c) { return st.words.slice(c * CHUNK, c * CHUNK + CHUNK); }

  /* ---------- chrome ---------- */
  function mount() {
    if (document.getElementById('ls-screen')) return;
    screen = el('div', 'rv-screen ls-screen');
    screen.id = 'ls-screen';
    var head = el('div', 'rv-head');
    var back = el('button', 'rv-back', '‹');
    back.type = 'button';
    back.setAttribute('aria-label', 'رجوع');
    back.addEventListener('click', close);
    head.appendChild(back);
    h2El = el('h2', 'rv-h2', 'الدرس');
    head.appendChild(h2El);
    countEl = el('span', 'rv-count', '');
    head.appendChild(countEl);
    var bar = el('div', 'ls-bar');
    barFill = el('span', 'ls-bar-fill');
    bar.appendChild(barFill);
    bodyEl = el('div', 'rv-body ls-body');
    screen.appendChild(head);
    screen.appendChild(bar);
    screen.appendChild(bodyEl);
    document.body.appendChild(screen);
  }
  function close() {
    if (screen) screen.classList.remove('rv-open');
    try { window.__spStartRepaint && window.__spStartRepaint(); } catch (x) {}
  }

  function paintBar() {
    var total = st.words.length;
    var done = passedN() + (st.said || st.skipped ? 1 : 0);
    var pct = Math.round(done / Math.max(1, total + 1) * 100);
    if (barFill) barFill.style.width = pct + '%';
    if (countEl) countEl.textContent = arNum(passedN()) + ' من ' + arNum(total) + ' كلمة';
    if (h2El) h2El.textContent = 'الدرس';
  }

  /* ---------- phases ---------- */
  function paint() {
    if (!st) return;
    paintBar();
    bodyEl.innerHTML = '';
    if (st.phase === 'open') return paintOpen();
    if (st.phase === 'meet') return paintMeet();
    if (st.phase === 'recog') return paintRecog();
    if (st.phase === 'produce') return paintProduce();
    if (st.phase === 'say') return paintSay();
    if (st.phase === 'close') return paintClose();
  }

  function paintOpen() {
    var item = st.item;
    var n = st.words.length;
    var mins = window.__spEst && window.__spEst.words(n);
    var card = el('div', 'rv-card ls-hero');
    var catAr = item.title || 'الدرس';
    var catEs = item.sub || '';
    card.appendChild(el('span', 'ls-kicker', 'اليوم ' + arNum((appState().plan || {}).dayNo || 1)));
    var t = el('div', 'ls-hero-title');
    t.appendChild(el('span', 'ls-hero-ar', catAr));
    if (catEs) {
      var isAr = /[\u0600-\u06FF]/.test(catEs);
      var es = el(isAr ? 'span' : 'bdi', 'ls-hero-es' + (isAr ? ' ls-hero-ar-sub' : ''), catEs);
      es.setAttribute('dir', isAr ? 'rtl' : 'ltr');
      t.appendChild(es);
    }
    card.appendChild(t);
    card.appendChild(el('p', 'ls-meta', arNum(n) + ' كلمة' + (mins ? ' · حوالي ' + arNum(mins) + ' دقيقة' : '')));
    var resumeAt = savedFor(item);
    var go;
    if (resumeAt && (resumeAt.phase !== 'open')) {
      card.appendChild(el('p', 'ls-resume', 'خلصت ' + arNum(passedN()) + ' من ' + arNum(n) + ' كلمة'
      + (n - passedN() > 0 ? ' · فاضل ' + arNum(n - passedN()) : '')));
      go = el('button', 'rv-btn ls-go', 'كمّل');
    } else {
      card.appendChild(el('p', 'ls-sub', 'تتعرف على الكلمات، تسمعها، تكتبها، وتقول جملة بصوتك. لو خرجت في النص، بترجع من نفس المكان.'));
      go = el('button', 'rv-btn ls-go', 'يلا');
    }
    go.type = 'button';
    go.addEventListener('click', function () {
      var keep = savedFor(item);
      if (keep && keep.phase && keep.phase !== 'open') {
        st.phase = keep.phase;
        st.chunk = Math.min(keep.chunk || 0, chunks() - 1);
        st.i = keep.i || 0;
      } else {
        st.phase = 'meet'; st.chunk = resumeChunk(); st.i = 0;
      }
      save(); paint();
      var w = currentWord();
      if (w) play(audioOf(w));
    });
    card.appendChild(go);
    bodyEl.appendChild(card);
  }

  function audioOf(w) { return w ? (AUD[w.id] || null) : null; }

  function resumeChunk() {
    // first chunk that still holds a word he has not passed
    for (var c = 0; c < chunks(); c++) {
      var ws = chunkWords(c);
      for (var i = 0; i < ws.length; i++) if (!st.passed[ws[i].id]) return c;
    }
    return 0;
  }
  function firstUnpassed() {
    for (var i = 0; i < st.words.length; i++) if (!st.passed[st.words[i].id]) return st.words[i];
    return null;
  }
  function currentWord() {
    var ws = chunkWords(st.chunk);
    return ws[Math.min(st.i, ws.length - 1)] || null;
  }

  function photo(w, cls) {
    if (!w || !w.img) return el('span', 'ls-ph ls-ph-plain', w ? w.es : '');
    var img = el('img', cls || 'ls-ph');
    img.src = w.img;
    img.alt = w.ar || w.es || '';
    img.loading = 'lazy';
    img.addEventListener('error', function () {
      var box = el('span', 'ls-ph ls-ph-plain', w.es || '');
      if (img.parentNode) img.parentNode.replaceChild(box, img);
    });
    return img;
  }

  function paintMeet() {
    var ws = chunkWords(st.chunk);
    var w = ws[st.i];
    if (!w) return nextFromMeet();
    var card = el('div', 'rv-card ls-card');
    card.appendChild(photo(w));
    var es = el('div', 'ls-word-es', w.es);
    es.setAttribute('dir', 'ltr');
    card.appendChild(es);
    var ar = el('div', 'ls-word-ar', w.ar || '');
    ar.setAttribute('dir', 'rtl');
    card.appendChild(ar);
    var btns = el('div', 'ls-row');
    if (audioOf(w)) {
      var hear = el('button', 'rv-btn ls-play', '🔊 اسمعها');
      hear.type = 'button';
      hear.addEventListener('click', function () { play(audioOf(w)); });
      btns.appendChild(hear);
    }
    var sen = el('button', 'rv-btn', 'في جملة');
    sen.type = 'button';
    sen.addEventListener('click', function () {
      if (w.sentence && w.sentence.es) {
        var box = card.querySelector('.ls-sent');
        if (box) { box.textContent = ''; return; }
        var s = el('p', 'ls-sent');
        var e1 = el('bdi', 'ls-sent-es', w.sentence.es);
        e1.setAttribute('dir', 'ltr');
        s.appendChild(e1);
        if (w.sentence.ar) s.appendChild(el('span', 'ls-sent-ar', w.sentence.ar));
        card.appendChild(s);
      }
    });
    btns.appendChild(sen);
    card.appendChild(btns);
    var nx = el('button', 'rv-btn ls-go', st.i + 1 < ws.length ? 'اللي بعده' : 'تمام، جرّب نفسك');
    nx.type = 'button';
    nx.addEventListener('click', function () {
      if (st.i + 1 < ws.length) { st.i++; save(); paint(); var nw = currentWord(); if (nw) play(audioOf(nw)); }
      else { st.phase = 'recog'; st.i = 0; st.bad = {}; save(); paint(); }
    });
    card.appendChild(nx);
    bodyEl.appendChild(card);
  }
  function nextFromMeet() { st.phase = 'recog'; st.i = 0; save(); paint(); }

  function optionsFor(w, pool) {
    var others = shuffle(pool.filter(function (x) { return x.id !== w.id; })).slice(0, 2);
    return shuffle([w].concat(others));
  }

  function paintRecog() {
    var ws = chunkWords(st.chunk);
    var w = ws[st.i];
    if (!w) { st.phase = 'produce'; st.i = 0; save(); return paint(); }
    var card = el('div', 'rv-card ls-card');
    var clip = audioOf(w);
    if (clip) {
      card.appendChild(el('p', 'ls-hint', 'اسمع واختار الكلمة الصح'));
      var hear = el('button', 'rv-btn ls-play ls-big-play', '🔊');
      hear.type = 'button';
      hear.setAttribute('aria-label', 'اسمع');
      hear.addEventListener('click', function () { play(clip); });
      card.appendChild(hear);
    } else {
      card.appendChild(el('p', 'ls-hint', 'اختار الكلمة اللي معناها'));
      var ar = el('div', 'ls-word-ar ls-recog-ar', w.ar || w.es);
      ar.setAttribute('dir', 'rtl');
      card.appendChild(ar);
    }
    var opts = optionsFor(w, st.words.length >= 3 ? st.words : words());
    var grid = el('div', 'ls-opts');
    opts.forEach(function (o) {
      var b = el('button', 'ls-opt');
      b.type = 'button';
      var es = el('bdi', 'ls-opt-es', o.es);
      es.setAttribute('dir', 'ltr');
      b.appendChild(es);
      b.addEventListener('click', function () {
        if (o.id === w.id) {
          b.classList.add('ls-opt-ok');
          setTimeout(function () {
            if (st.i + 1 < ws.length) { st.i++; st.bad = {}; save(); paint(); play(audioOf(currentWord())); }
            else { st.phase = 'produce'; st.i = 0; st.typed = ''; save(); paint(); }
          }, 260);
        } else {
          b.classList.add('ls-opt-no');
          b.disabled = true;
        }
      });
      grid.appendChild(b);
    });
    card.appendChild(grid);
    bodyEl.appendChild(card);
    if (st.i === 0 && clip) setTimeout(function () { play(clip); }, 120);
  }

  function paintProduce() {
    var ws = chunkWords(st.chunk);
    var w = ws[st.i];
    if (!w) { st.phase = 'say'; save(); return paint(); }
    var card = el('div', 'rv-card ls-card');
    card.appendChild(el('p', 'ls-hint', 'اكتبها بالإسباني'));
    var ar = el('div', 'ls-word-ar ls-prod-ar', w.ar || '');
    ar.setAttribute('dir', 'rtl');
    card.appendChild(ar);
    if (st.checked === null) {
      var input = el('input', 'rv-input ls-input');
      input.type = 'text';
      input.value = st.typed || '';
      input.setAttribute('dir', 'ltr');
      input.setAttribute('autocapitalize', 'off');
      input.setAttribute('autocorrect', 'off');
      input.setAttribute('spellcheck', 'false');
      input.setAttribute('placeholder', 'بالإسباني…');
      input.addEventListener('input', function () { st.typed = input.value; });
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') verify(); });
      card.appendChild(input);
      var checkBtn = el('button', 'rv-btn ls-go', 'تحقّق');
      checkBtn.type = 'button';
      checkBtn.addEventListener('click', verify);
      card.appendChild(checkBtn);
      setTimeout(function () { try { input.focus(); } catch (x) {} }, 60);
    } else {
      var ok = st.checked === true;
      var said = el('p', 'ls-said ' + (ok ? 'rv-ok' : 'rv-no'));
      said.appendChild(document.createTextNode(ok ? '✓ ' : '✗ '));
      var mine = el('bdi', '', st.typed || '—');
      mine.setAttribute('dir', 'ltr');
      said.appendChild(mine);
      card.appendChild(said);
      if (!ok) {
        var corr = el('p', 'rv-correct ls-correct');
        var ce = el('bdi', '', w.es);
        ce.setAttribute('dir', 'ltr');
        corr.appendChild(ce);
        card.appendChild(corr);
        var hear = el('button', 'rv-btn ls-play', '🔊 اسمعها صح');
        hear.type = 'button';
        hear.addEventListener('click', function () { play(audioOf(w)); });
        card.appendChild(hear);
      }
      var nx = el('button', 'rv-btn ls-go', 'كمّل');
      nx.type = 'button';
      nx.addEventListener('click', advanceProduce);
      card.appendChild(nx);
    }
    bodyEl.appendChild(card);

    function verify() {
      if (st.checked !== null) return;
      var ok = matches(st.typed, w.es);
      st.checked = ok;
      st.passed[w.id] = true;
      try { if (window.__spGrade) window.__spGrade(w, ok); } catch (x) {}
      if (!ok) play(audioOf(w));
      save();
      paint();
    }
  }

  function advanceProduce() {
    var ws = chunkWords(st.chunk);
    st.checked = null; st.typed = '';
    if (st.i + 1 < ws.length) { st.i++; save(); paint(); return; }
    if (st.chunk + 1 < chunks()) { st.chunk++; st.i = 0; st.phase = 'meet'; save(); paint(); var w = currentWord(); if (w) play(audioOf(w)); return; }
    st.phase = st.say ? 'say' : 'close';
    save(); paint();
  }

  /* ---------- say it ---------- */
  function paintSay() {
    var it = st.say;
    var card = el('div', 'rv-card ls-card ls-say');
    card.appendChild(el('p', 'ls-hint', 'آخر حاجة: قول الجملة دي بصوتك'));
    var es = el('p', 'ls-say-es');
    var b = el('bdi', '', it.es);
    b.setAttribute('dir', 'ltr');
    es.appendChild(b);
    card.appendChild(es);
    if (it.ar) card.appendChild(el('p', 'ls-say-ar', it.ar));
    var row = el('div', 'ls-row');
    [1, 0.85].forEach(function (sp) {
      var lb = el('button', 'rv-btn ls-play', sp === 1 ? '🔊 عادي' : '🔊 أبطأ');
      lb.type = 'button';
      lb.addEventListener('click', function () {
        try { var a = new Audio(it.a); a.playbackRate = sp; a.play().catch(function () {}); } catch (x) {}
      });
      row.appendChild(lb);
    });
    card.appendChild(row);

    var recRow = el('div', 'ls-row ls-rec-row');
    var rec = el('button', 'rv-btn ls-rec', '🎙 سجّل صوتك');
    rec.type = 'button';
    var mine = el('button', 'rv-btn', 'اسمعه لنفسك');
    mine.type = 'button';
    mine.disabled = true;
    var cmp = el('button', 'rv-btn', 'قارن بالأصل');
    cmp.type = 'button';
    cmp.disabled = true;
    var recUrl = null, mr = null, chunksBuf = [];
    rec.addEventListener('click', function () {
      if (mr && mr.state === 'recording') { mr.stop(); return; }
      if (!navigator.mediaDevices || !window.MediaRecorder) { rec.textContent = 'الميك مش متاح'; return; }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        mr = new MediaRecorder(stream);
        chunksBuf = [];
        mr.ondataavailable = function (e) { if (e.data && e.data.size) chunksBuf.push(e.data); };
        mr.onstop = function () {
          stream.getTracks().forEach(function (t) { t.stop(); });
          if (recUrl) URL.revokeObjectURL(recUrl);
          recUrl = URL.createObjectURL(new Blob(chunksBuf, { type: 'audio/webm' }));
          mine.disabled = false; cmp.disabled = false;
          rec.textContent = '🎙 سجّل تاني';
          st.said = true;
          bumpShadow(it.id);
          paintBar();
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

    var row2 = el('div', 'ls-row');
    var skip = el('button', 'rv-btn ls-skip', st.said ? 'تمام' : 'عدّي المرة دي');
    skip.type = 'button';
    skip.addEventListener('click', function () {
      if (!st.said) st.skipped = true;
      st.phase = 'close'; save(); paint();
    });
    row2.appendChild(skip);
    card.appendChild(row2);
    bodyEl.appendChild(card);
    setTimeout(function () { try { var a = new Audio(it.a); a.play().catch(function () {}); } catch (x) {} }, 150);
  }

  function bumpShadow(id) {
    try {
      var s = JSON.parse(localStorage.getItem(SHADOW)) || {};
      s.days = s.days || {}; s.dayIds = s.dayIds || {};
      s.days[today()] = (s.days[today()] || 0) + 1;
      var list = s.dayIds[today()] || [];
      if (id && list.indexOf(id) < 0) list.push(id);
      s.dayIds[today()] = list;
      localStorage.setItem(SHADOW, JSON.stringify(s));
    } catch (e) {}
  }

  /* ---------- close ---------- */
  function paintClose() {
    if (!st.finished) {
      st.finished = true;
      try { if (window.__spFinishUnit) window.__spFinishUnit(st.item.id, 1, st.words.length); } catch (x) {}
      clearSaved(st.item);
    }
    var s = appState();
    var card = el('div', 'rv-card ls-card ls-done');
    card.appendChild(el('div', 'ls-done-mark', '✓'));
    card.appendChild(el('h3', 'ls-done-t', 'خلصت درس النهارده'));
    var n = passedN();
    var line = arNum(n) + ' من ' + arNum(st.words.length) + ' كلمة عدّت عليك';
    if (st.said) line += ' · جملة قلتها بصوتك';
    else if (st.skipped) line += ' · الجملة استنيتها';
    card.appendChild(el('p', 'ls-done-s', line));
    var pts = el('p', 'ls-done-s');
    pts.appendChild(document.createTextNode('نقطتك: '));
    pts.appendChild(el('b', '', arNum(s.points || 0)));
    card.appendChild(pts);
    if (!st.say) card.appendChild(el('p', 'ls-done-s ls-note', 'مفيش جملة بصوت جاهز فيها كلمات النهارده، فخطوة الكلام اتخطّت.'));
    var next = nextAfter();
    if (next) card.appendChild(el('p', 'ls-done-next', 'اللي بعده: ' + next));
    var done = el('button', 'rv-btn ls-go', 'تمام');
    done.type = 'button';
    done.addEventListener('click', close);
    card.appendChild(done);
    bodyEl.appendChild(card);
  }

  function nextAfter() {
    var s = appState(), plan = s.plan;
    if (!plan || !plan.items) return '';
    var here = st && st.item ? st.item.id : '';
    for (var i = 0; i < plan.items.length; i++) {
      var it = plan.items[i];
      if (it.extra) continue;
      if (it.id === here) continue;   // the item he just finished reads as unfinished until the app re-renders
      if (doneItem(s, it)) continue;
      if (it.kind === 'words') return it.title || 'كلمات جديدة';
      if (it.kind === 'story') return it.title || 'قصة';
      if (it.kind === 'convo') return it.title || 'محادثة';
    }
    return '';
  }

  /* ---------- api ---------- */
  function open() {
    var item = planItem();
    if (!item) return false;
    mount();
    st = restore(item);
    st.phase = 'open';      // the card always comes first: it is where he decides to resume
    screen.classList.add('rv-open');
    paint();
    return true;
  }
  function resuming() {
    var item = planItem();
    if (!item) return false;
    var e = savedFor(item);
    return !!(e && e.phase && e.phase !== 'open');
  }

  window.LSN = { open: open, close: close, resuming: resuming, chunk: CHUNK };
})();
