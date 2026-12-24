/* Review: FSRS scheduling plus the four review modes (plain card, dictation,
   meaning to word, mix). Self-contained; reads and writes the app's own state
   through window.__spGet / window.__spSet, so the daily plan and the mistake
   feed keep working on the same numbers. */
(function () {
  if (!window.RVW || !window.FSRS) return;
  var WORDS = {};
  window.RVW.forEach(function (w) { WORDS[w.id] = w; });
  var MODES = [
    { id: 'mix', label: 'خلط' },
    { id: 'card', label: 'كارت' },
    { id: 'dictation', label: 'إملاء' },
    { id: 'meaning', label: 'معنى' }
  ];
  var GRADES = [
    { g: 1, label: 'تاني', cls: 'rv-g1' },
    { g: 2, label: 'صعب', cls: 'rv-g2' },
    { g: 3, label: 'كويس', cls: 'rv-g3' },
    { g: 4, label: 'ساهل', cls: 'rv-g4' }
  ];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
                'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  var state = { mode: 'mix', queue: [], idx: 0, reveal: false, checked: false,
                ok: null, graded: 0, due: '', played: -1 };
  var screen, bodyEl, countEl, barEl, toastEl, toastT = 0;

  function arNum(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function appState() { return (window.__spGet && window.__spGet()) || {}; }
  function setState(s) { var f = window.__spSetSave || window.__spSet; if (f) f(s); }
  function toast(msg) {
    if (!toastEl) { toastEl = el('div', 'rv-toast'); document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    toastEl.classList.add('rv-toast-on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('rv-toast-on'); }, 2400);
  }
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
  function dateAr(d) {
    var p = String(d).split('-');
    if (p.length !== 3) return d;
    return Number(p[2]) + ' ' + MONTHS[Number(p[1]) - 1];
  }
  function dueLine(res) {
    if (res.iv === 0) return 'هيرجع تاني في نفس الجلسة';
    var unit = res.iv === 1 ? 'بكرة' : (res.iv === 2 ? 'بعد يومين' : 'بعد ' + res.iv + ' يوم');
    return unit + ' — ' + dateAr(res.due);
  }
  function play(w) {
    if (!w || !w.a) return;
    try { var a = new Audio(w.a); a.play(); } catch (x) {}
  }

  function compose() {
    var s = appState(), srs = s.srs || {}, wrong = s.wrong || {};
    var fresh = {};
    var T = window.FSRS.today(), Y = window.FSRS.addDays(T, -1);
    var ids = [], seen = {};
    function push(id) {
      if (!id || seen[id] || !WORDS[id]) return;
      seen[id] = 1;
      ids.push(id);
    }
    var due = Object.keys(srs).filter(function (id) {
      return srs[id] && srs[id].due && srs[id].due <= T && WORDS[id];
    });
    due.sort(function (a, b) { return srs[a].due < srs[b].due ? -1 : 1; });
    due.forEach(push);
    (wrong[Y] || []).forEach(push);
    (wrong[T] || []).forEach(push);
    var mastered = s.mastered || [];
    window.RVW.filter(function (w) {
      return !srs[w.id] && mastered.indexOf(w.id) < 0;
    }).slice(0, 6).forEach(function (w) { fresh[w.id] = 1; push(w.id); });
    var cut = ids.slice(0, 20);
    return {
      ids: cut,
      total: cut.length,
      fresh: cut.filter(function (id) { return fresh[id]; }).length
    };
  }
  function buildQueue() { return compose().ids; }
  /* what the session will actually open: the home card reads this so its number
     and the session's «كارت ١ من ٩» can never disagree */
  function size() {
    var c = compose();
    return { total: c.total, fresh: c.fresh, due: c.total - c.fresh };
  }
  function label(z) {
    var n = size();
    if (!n.total) return 'مفيش حاجة';
    if (!n.fresh) return z(n.due) + ' مستحقة';
    if (!n.due) return z(n.fresh) + ' جديدة';
    return z(n.due) + ' مستحقة + ' + z(n.fresh) + ' جديدة';
  }

  function modeFor(i) {
    if (state.mode !== 'mix') return state.mode;
    return ['card', 'dictation', 'meaning'][i % 3];
  }

  function open() {
    state.queue = buildQueue();
    state.idx = 0;
    state.graded = 0;
    state.reveal = false;
    state.checked = false;
    state.ok = null;
    state.played = -1;
    paint();
    if (screen) screen.classList.add('rv-open');
  }
  function close() {
    if (screen) screen.classList.remove('rv-open');
  }

  function head() {
    var h = el('div', 'rv-head');
    var back = el('button', 'rv-back', '‹');
    back.type = 'button';
    back.setAttribute('aria-label', 'رجوع');
    back.addEventListener('click', close);
    var t = el('h2', 'rv-h2', 'مراجعة اليوم');
    countEl = el('span', 'rv-count', '');
    h.appendChild(back); h.appendChild(t); h.appendChild(countEl);
    return h;
  }
  function modeBar() {
    var bar = el('div', 'rv-modes');
    barEl = bar;
    MODES.forEach(function (m) {
      var b = el('button', 'rv-mode' + (state.mode === m.id ? ' rv-on' : ''), m.label);
      b.type = 'button';
      b.addEventListener('click', function () {
        state.mode = m.id;
        state.reveal = false; state.checked = false; state.ok = null;
        paint();
      });
      bar.appendChild(b);
    });
    return bar;
  }

  function gradeRow(pick) {
    var row = el('div', 'rv-grades');
    GRADES.forEach(function (gr) {
      var b = el('button', 'rv-grade ' + gr.cls + (pick === gr.g ? ' rv-pick' : ''), gr.label);
      b.type = 'button';
      b.addEventListener('click', function () { apply(gr.g); });
      row.appendChild(b);
    });
    return row;
  }

  function apply(g) {
    var id = state.queue[state.idx];
    var w = WORDS[id];
    var s = appState();
    var srs = Object.assign({}, s.srs || {});
    var res = window.FSRS.grade(srs[id] || null, g);
    srs[id] = res;
    var next = Object.assign({}, s, { srs: srs });
    if (g === 1) {
      var T = window.FSRS.today();
      var wrong = Object.assign({}, s.wrong || {});
      var list = (wrong[T] || []).slice();
      if (list.indexOf(id) < 0) list.push(id);
      wrong[T] = list;
      next.wrong = wrong;
    }
    setState(next);
    state.graded += 1;
    state.due = dueLine(res);
    var line = el('p', 'rv-due', state.due + ' · ' + (w ? w.es : ''));
    bodyEl.appendChild(line);
    setTimeout(function () {
      state.idx += 1;
      state.reveal = false; state.checked = false; state.ok = null; state.due = '';
      state.typed = '';
      paint();
    }, 1150);
  }

  function promptCard(w, mode) {
    var box = el('div', 'rv-card');
    if (mode === 'card') {
      box.appendChild(el('p', 'rv-big', w.es));
      if (!state.reveal) {
        var rev = el('button', 'rv-btn', 'شوف المعنى');
        rev.type = 'button';
        rev.addEventListener('click', function () { state.reveal = true; paint(); });
        box.appendChild(rev);
      } else {
        box.appendChild(el('p', 'rv-ar', w.ar));
        if (w.ex) {
          box.appendChild(el('p', 'rv-ex', w.ex));
          box.appendChild(el('p', 'rv-ex-ar', w.exAr || ''));
        }
      }
      return box;
    }
    if (mode === 'dictation') {
      box.appendChild(el('p', 'rv-hint', 'اسمع واكتب الجملة بالإسباني'));
      var sp = el('button', 'rv-btn rv-play', '▶ اسمع تاني');
      sp.type = 'button';
      sp.addEventListener('click', function () { play(w); });
      box.appendChild(sp);
      return box;
    }
    box.appendChild(el('p', 'rv-hint', 'اكتب الكلمة بالإسباني'));
    box.appendChild(el('p', 'rv-big rv-big-ar', w.ar));
    return box;
  }

  function answerBox(w, mode) {
    var box = el('div', 'rv-answer');
    if (mode === 'card') return box;
    var input = el('input', 'rv-input');
    input.type = 'text';
    input.dir = 'ltr';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.placeholder = 'اكتب هنا';
    if (state.checked) input.value = state.typed || '';
    input.addEventListener('input', function () { state.typed = input.value; });
    box.appendChild(input);

    if (!state.checked) {
      var chk = el('button', 'rv-btn rv-check', 'اتأكد');
      chk.type = 'button';
      chk.addEventListener('click', function () {
        state.typed = input.value;
        state.ok = matches(input.value, w.es);
        state.checked = true;
        paint();
      });
      box.appendChild(chk);
      setTimeout(function () { try { input.focus(); } catch (x) {} }, 60);
      return box;
    }
    var said = el('p', 'rv-said', (state.ok ? '✓ ' : '✕ ') + (state.typed || '—'));
    said.classList.add(state.ok ? 'rv-ok' : 'rv-no');
    box.appendChild(said);
    box.appendChild(el('p', 'rv-correct', w.es));
    var sp = el('button', 'rv-btn rv-play', '▶ اسمع الصح');
    sp.type = 'button';
    sp.addEventListener('click', function () { play(w); });
    box.appendChild(sp);
    var ar = el('p', 'rv-ar rv-blur', w.ar);
    ar.addEventListener('click', function () { ar.classList.remove('rv-blur'); });
    box.appendChild(ar);
    return box;
  }

  function paint() {
    if (!screen) return;
    if (barEl) {
      [].forEach.call(barEl.children, function (b, i) {
        if (MODES[i] && MODES[i].id === state.mode) b.classList.add('rv-on');
        else b.classList.remove('rv-on');
      });
    }
    bodyEl.innerHTML = '';
    var id = state.queue[state.idx];
    if (!id) {
      countEl.textContent = '';
      var done = el('div', 'rv-done');
      done.appendChild(el('p', 'rv-big', state.graded ? 'خلصت ' + state.graded + ' كارت' : 'مفيش حاجة مستحقة دلوقتي'));
      if (state.graded) done.appendChild(el('p', 'rv-hint', 'الجاي في المراجعة اتحسب على نظام FSRS'));
      var back = el('button', 'rv-btn', 'تمام');
      back.type = 'button';
      back.addEventListener('click', close);
      done.appendChild(back);
      bodyEl.appendChild(done);
      return;
    }
    var w = WORDS[id];
    var mode = modeFor(state.idx);
    countEl.textContent = 'كارت ' + arNum(state.idx + 1) + ' من ' + arNum(state.queue.length);
    bodyEl.appendChild(promptCard(w, mode));
    bodyEl.appendChild(answerBox(w, mode));
    if (mode === 'dictation' && state.played !== state.idx) {
      state.played = state.idx;
      setTimeout(function () { play(w); }, 120);
    }
    var pick = null;
    if (state.checked) pick = state.ok ? 3 : 1;
    else if (mode === 'card' && state.reveal) pick = null;
    if (mode === 'card' && !state.reveal) return;
    if (mode !== 'card' && !state.checked) return;
    bodyEl.appendChild(gradeRow(pick));
  }

  function mount() {
    if (document.getElementById('rv-screen')) return;
    screen = el('div', 'rv-screen');
    screen.id = 'rv-screen';
    bodyEl = el('div', 'rv-body');
    screen.appendChild(head());
    screen.appendChild(modeBar());
    screen.appendChild(bodyEl);
    document.body.appendChild(screen);
  }

  // words learned before the scheduler existed sit in mastered with no srs
  // entry, which made "seen" read lower than "known". Give them a card, due
  // today, mapped the same way as every other legacy card.
  function backfill() {
    var s = appState();
    var mastered = s.mastered || [];
    var srs = Object.assign({}, s.srs || {});
    var T = window.FSRS.today(), added = 0;
    mastered.forEach(function (id) {
      if (id.indexOf('cj:') === 0 || srs[id] || !WORDS[id]) return;
      srs[id] = { b: 2, due: T };
      added += 1;
    });
    if (added) setState(Object.assign({}, s, { srs: srs }));
    return added;
  }

  window.REV = { open: function () { backfill(); mount(); open(); }, close: close, state: state, queue: buildQueue, backfill: backfill, size: size, label: label };
  /* the home card renders before this file loads, so it needs one re-render
     now that the session size exists */
  try {
    var _s = window.__spGet && window.__spGet();
    if (_s && window.__spSetSave) window.__spSetSave(Object.assign({}, _s));
  } catch (x) {}
  function boot() {
    mount();
    // the app hydrates a moment after this script runs, so the state the
    // backfill needs is not there yet on the first pass: keep trying briefly
    var tries = 0;
    var t = setInterval(function () {
      tries += 1;
      var s = window.__spGet ? window.__spGet() : null;
      if (s && s.points !== undefined) {
        backfill();
        if (tries > 3) clearInterval(t);
      }
      if (tries > 12) clearInterval(t);
    }, 700);
  }
  if (document.readyState !== 'loading') boot();
  else document.addEventListener('DOMContentLoaded', boot);
})();
