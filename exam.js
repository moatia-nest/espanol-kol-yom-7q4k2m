/* Weekly exam: built from what he actually touched in the last seven days,
   never from cards he has not met, and it does not open below a floor. */
(function () {
  if (!window.RVW || !window.FSRS) return;
  var WORDS = {};
  window.RVW.forEach(function (w) { WORDS[w.id] = w; });
  var KEY = 'sp.exam.v1';
  var SHADOW = 'sp.shadow.v1';
  var FLOOR = 10;      // things touched: cards reviewed + sentences shadowed
  var MAXQ = 20;
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
                'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  var st = { items: [], idx: 0, typed: '', checked: false, ok: null, reveal: false,
             right: 0, wrong: [], done: false };
  var screen, bodyEl, countEl;

  function arNum(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function appState() { return (window.__spGet && window.__spGet()) || {}; }
  function setState(s) { var f = window.__spSetSave || window.__spSet; if (f) f(s); }
  function today() { return window.FSRS.today(); }
  function daysAgo(n) { return window.FSRS.addDays(today(), -n); }
  function readStore(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function writeStore(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function dateAr(d) { var p = String(d).split('-'); return p.length === 3 ? Number(p[2]) + ' ' + MONTHS[Number(p[1]) - 1] : d; }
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
  function play(a) { if (!a) return; try { new Audio(a).play(); } catch (x) {} }

  /* what he touched this week */
  function week() {
    var s = appState(), srs = s.srs || {};
    var from = daysAgo(6);
    var words = Object.keys(srs).filter(function (id) {
      if (!WORDS[id]) return false;
      var c = srs[id] || {};
      var when = c.last || c.due || '';
      return when >= from && when <= today();
    });
    var sh = readStore(SHADOW);
    var shCount = 0, shIds = [];
    Object.keys(sh.days || {}).forEach(function (d) { if (d >= from && d <= today()) shCount += sh.days[d]; });
    Object.keys(sh.dayIds || {}).forEach(function (d) {
      if (d >= from && d <= today()) shIds = shIds.concat(sh.dayIds[d] || []);
    });
    return { words: words, shadowCount: shCount, shadowIds: shIds, touched: words.length + shCount };
  }

  function lastRun() { return readStore(KEY).last || ''; }
  function daysSince(d) { return d ? window.FSRS.days(d, today()) : 999; }

  function build() {
    var w = week();
    var pool = w.words.slice();
    // deterministic-ish shuffle
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    var items = pool.slice(0, MAXQ).map(function (id, k) {
      return { kind: ['card', 'dictation', 'meaning'][k % 3], id: id, w: WORDS[id] };
    });
    return { items: items, touched: w.touched };
  }

  function paint() {
    if (!screen) return;
    bodyEl.innerHTML = '';
    var w = week();
    var since = lastRun();

    if (since && daysSince(since) < 7) {
      countEl.textContent = '';
      var box = el('div', 'ex-note');
      box.appendChild(el('p', 'ex-big', 'امتحان الأسبوع خلص'));
      box.appendChild(el('p', 'ex-sub', 'الجاي يوم ' + dateAr(window.FSRS.addDays(since, 7))));
      var b = el('button', 'rv-btn', 'تمام');
      b.type = 'button';
      b.addEventListener('click', close);
      box.appendChild(b);
      bodyEl.appendChild(box);
      return;
    }

    if (w.touched < FLOOR) {
      countEl.textContent = '';
      var low = el('div', 'ex-note');
      low.appendChild(el('p', 'ex-big', 'لسه مفيش كفاية نختبر الأسبوع ده'));
      low.appendChild(el('p', 'ex-sub', 'لمست ' + w.touched + ' حاجة الأسبوع ده. الامتحان بيفتح من ' + FLOOR + ' حاجة وطالع، عشان النتيجة تبقى ليها معنى.'));
      var go = el('button', 'rv-btn ex-go', 'افتح درس النهاردة');
      go.type = 'button';
      go.addEventListener('click', function () {
        close();
        try { window.__spStart && window.__spStart(); } catch (x) {}
      });
      low.appendChild(go);
      var back = el('button', 'rv-btn', 'رجوع');
      back.type = 'button';
      back.addEventListener('click', close);
      low.appendChild(back);
      bodyEl.appendChild(low);
      return;
    }

    if (st.done) { finish(); return; }

    var it = st.items[st.idx];
    if (!it) { st.done = true; finish(); return; }
    countEl.textContent = 'سؤال ' + arNum(st.idx + 1) + ' من ' + arNum(st.items.length);

    var card = el('div', 'rv-card');
    if (it.kind === 'card') {
      card.appendChild(el('p', 'rv-big', it.w.es));
      if (!st.reveal) {
        var rv = el('button', 'rv-btn', 'شوف المعنى');
        rv.type = 'button';
        rv.addEventListener('click', function () { st.reveal = true; paint(); });
        card.appendChild(rv);
      } else {
        card.appendChild(el('p', 'rv-ar', it.w.ar));
      }
    } else if (it.kind === 'dictation') {
      card.appendChild(el('p', 'rv-hint', 'اسمع واكتب اللي سمعته'));
      var sp = el('button', 'rv-btn rv-play', '▶ اسمع');
      sp.type = 'button';
      sp.addEventListener('click', function () { play(it.w.a); });
      card.appendChild(sp);
      setTimeout(function () { play(it.w.a); }, 150);
    } else {
      card.appendChild(el('p', 'rv-hint', 'اكتب الكلمة بالإسباني'));
      card.appendChild(el('p', 'rv-big rv-big-ar', it.w.ar));
    }
    bodyEl.appendChild(card);

    if (it.kind === 'card') {
      if (st.reveal) {
        var row = el('div', 'rv-grades ex-two');
        var yes = el('button', 'rv-grade rv-g3', 'عرفتها');
        yes.type = 'button';
        yes.addEventListener('click', function () { answer(true); });
        var no = el('button', 'rv-grade rv-g1', 'مش عارف');
        no.type = 'button';
        no.addEventListener('click', function () { answer(false); });
        row.appendChild(yes); row.appendChild(no);
        bodyEl.appendChild(row);
      }
      return;
    }

    var ans = el('div', 'rv-answer');
    var input = el('input', 'rv-input');
    input.type = 'text'; input.dir = 'ltr'; input.autocomplete = 'off'; input.spellcheck = false;
    input.placeholder = 'اكتب هنا';
    if (st.checked) input.value = st.typed || '';
    input.addEventListener('input', function () { st.typed = input.value; });
    ans.appendChild(input);
    if (!st.checked) {
      var chk = el('button', 'rv-btn rv-check', 'اتأكد');
      chk.type = 'button';
      chk.addEventListener('click', function () { st.typed = input.value; answer(matches(input.value, it.w.es)); });
      ans.appendChild(chk);
      setTimeout(function () { try { input.focus(); } catch (x) {} }, 60);
    } else {
      var said = el('p', 'rv-said ' + (st.ok ? 'rv-ok' : 'rv-no'), (st.ok ? '✓ ' : '✕ ') + (st.typed || '—'));
      ans.appendChild(said);
      ans.appendChild(el('p', 'rv-correct', it.w.es));
      var ar = el('p', 'rv-ar rv-blur', it.w.ar);
      ar.addEventListener('click', function () { ar.classList.remove('rv-blur'); });
      ans.appendChild(ar);
      var next = el('button', 'rv-btn', 'التالي');
      next.type = 'button';
      next.addEventListener('click', function () { advance(); });
      ans.appendChild(next);
    }
    bodyEl.appendChild(ans);
  }

  function answer(ok) {
    var it = st.items[st.idx];
    st.checked = true; st.ok = ok;
    if (ok) st.right += 1;
    else st.wrong.push(it.id);
    if (it.kind !== 'card') { paint(); return; }
    advance();
  }

  function advance() {
    st.idx += 1; st.checked = false; st.ok = null; st.typed = ''; st.reveal = false;
    if (st.idx >= st.items.length) st.done = true;
    paint();
  }

  function finish() {
    bodyEl.innerHTML = '';
    countEl.textContent = '';
    // every wrong answer goes back into review, due now
    var s = appState();
    var srs = Object.assign({}, s.srs || {});
    st.wrong.forEach(function (id) {
      var c = srs[id] || {};
      srs[id] = Object.assign({}, c, { due: today() });
    });
    if (st.wrong.length) setState(Object.assign({}, s, { srs: srs }));
    writeStore(KEY, { last: today(), right: st.right, total: st.items.length });

    var box = el('div', 'ex-note');
    box.appendChild(el('p', 'ex-big', st.right + ' من ' + st.items.length));
    if (st.wrong.length) {
      box.appendChild(el('p', 'ex-sub', 'اللي غلط رجع للمراجعة دلوقتي:'));
      var list = el('div', 'ex-wrong');
      st.wrong.forEach(function (id) {
        var w = WORDS[id];
        if (!w) return;
        var row = el('div', 'ex-wrong-row');
        row.appendChild(el('b', null, w.es));
        row.appendChild(el('span', null, w.ar));
        list.appendChild(row);
      });
      box.appendChild(list);
    } else {
      box.appendChild(el('p', 'ex-sub', 'كله صح. مفيش حاجة راجعة للمراجعة.'));
    }
    var done = el('button', 'rv-btn', 'تمام');
    done.type = 'button';
    done.addEventListener('click', close);
    box.appendChild(done);
    bodyEl.appendChild(box);
  }

  function head() {
    var h = el('div', 'rv-head');
    var back = el('button', 'rv-back', '‹');
    back.type = 'button';
    back.setAttribute('aria-label', 'رجوع');
    back.addEventListener('click', close);
    h.appendChild(back);
    h.appendChild(el('h2', 'rv-h2', 'امتحان الأسبوع'));
    countEl = el('span', 'rv-count', '');
    h.appendChild(countEl);
    return h;
  }

  function mount() {
    if (document.getElementById('ex-screen')) return;
    screen = el('div', 'rv-screen');
    screen.id = 'ex-screen';
    bodyEl = el('div', 'rv-body');
    screen.appendChild(head());
    screen.appendChild(bodyEl);
    document.body.appendChild(screen);
  }
  function open() {
    mount();
    st = { items: [], idx: 0, typed: '', checked: false, ok: null, reveal: false, right: 0, wrong: [], done: false };
    var b = build();
    st.items = b.items;
    screen.classList.add('rv-open');
    paint();
  }
  function close() { if (screen) screen.classList.remove('rv-open'); }

  window.EXAM = { open: open, close: close, week: week, floor: FLOOR };
  function boot() { mount(); }
  if (document.readyState !== 'loading') boot();
  else document.addEventListener('DOMContentLoaded', boot);
})();
