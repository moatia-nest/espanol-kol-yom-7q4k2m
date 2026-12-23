/* Shadowing — one voiced sentence at a time: listen, repeat out loud, record,
   compare with the original, loop and slow it down, and save what you want
   into the cards the review reads.
   Data comes from shadow-data.js (window.SHDW), built by dev/build-shadow.py:
   every item there has a recording on disk. */
(function () {
  var DATA = window.SHDW || [];
  if (!DATA.length) return;

  var STORE = 'sp.shadow.v1';
  var SPEEDS = [1, 0.85, 0.75];

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function store() {
    try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
  }
  function saveStore(s) {
    try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) {}
  }
  function today() { return new Date().toISOString().slice(0, 10); }
  function bump() {
    var s = store(); s.days = s.days || {};
    s.days[today()] = (s.days[today()] || 0) + 1;
    saveStore(s); paintCount();
  }
  function savedIds() { var s = store(); return s.saved || (s.saved = []); }

  // ---- groups: phrase groups and conversations, each its own set of lines
  var GROUPS = [];
  (function () {
    var by = {};
    DATA.forEach(function (it) {
      var key = it.kind === 'story' ? 's|' + it.story
        : (it.kind === 'phrase' ? 'g|' + it.srcEs : 'c|' + it.src);
      if (!by[key]) {
        by[key] = {
          key: key,
          title: it.kind === 'phrase' ? it.srcEs : it.src,
          sub: it.kind === 'phrase' ? it.src : it.srcEs,
          level: it.level || 'A1',
          isStory: it.kind === 'story',
          order: it.storyOrder || 0,
          items: []
        };
        GROUPS.push(by[key]);
      }
      by[key].items.push(it);
    });
    // stories first, each in reading order; the rest keep their own order
    GROUPS.sort(function (a, b) {
      if (a.isStory !== b.isStory) return a.isStory ? -1 : 1;
      if (a.isStory && b.isStory) return a.order - b.order;
      return 0;
    });
    GROUPS.forEach(function (g) {
      if (g.isStory) {
        g.items.sort(function (x, y) { return (x.line || 0) - (y.line || 0); });
      }
    });
  })();

  var state = { group: null, idx: 0, speed: 1, loop: false, mode: 'es', recording: null, recUrl: null, chunks: [] };
  var audio = new Audio();
  audio.preload = 'auto';

  var screen, body, head, countEl, clipPanel, listPanel, ctrlBar;

  function paintCount() {
    if (!countEl) return;
    var s = store(), d = s.days || {};
    var n = d[today()] || 0;
    countEl.textContent = n ? 'شادوينج النهارده: ' + n + ' جملة' : 'لسه مفيش جمل النهارده';
  }

  function playItem(it, cb) {
    audio.src = it.a;
    audio.playbackRate = state.speed;
    audio.loop = state.loop;
    var done = function () {
      audio.removeEventListener('ended', done);
      if (cb) cb();
    };
    audio.addEventListener('ended', done);
    audio.play().catch(function () {});
  }

  function speakBar(item) {
    var bar = el('div', 'sh-bar');
    var play = el('button', 'sh-btn sh-play');
    play.type = 'button';
    play.setAttribute('aria-label', 'اسمع الجملة');
    play.textContent = '▶ اسمع';
    play.addEventListener('click', function () { playItem(item); });

    var loop = el('button', 'sh-btn' + (state.loop ? ' sh-on' : ''), 'تكرار');
    loop.type = 'button';
    loop.addEventListener('click', function () {
      state.loop = !state.loop;
      audio.loop = state.loop;
      loop.className = 'sh-btn' + (state.loop ? ' sh-on' : '');
    });

    var spd = el('button', 'sh-btn', state.speed === 1 ? 'سرعة ١×' : 'سرعة ' + String(state.speed).replace('0.', '٫') + '×');
    spd.type = 'button';
    spd.addEventListener('click', function () {
      var i = SPEEDS.indexOf(state.speed);
      state.speed = SPEEDS[(i + 1) % SPEEDS.length];
      audio.playbackRate = state.speed;
      spd.textContent = state.speed === 1 ? 'سرعة ١×' : 'سرعة ' + String(state.speed).replace('0.', '٫') + '×';
    });

    bar.appendChild(play);
    bar.appendChild(loop);
    bar.appendChild(spd);
    return bar;
  }

  function recordBar(item) {
    var bar = el('div', 'sh-bar');
    var rec = el('button', 'sh-btn sh-rec', '🎙 سجّل صوتك');
    rec.type = 'button';
    var mine = el('button', 'sh-btn', 'اسمعه لنفسك');
    mine.type = 'button';
    mine.disabled = true;
    var cmp = el('button', 'sh-btn sh-cmp', 'قارن بالأصل');
    cmp.type = 'button';
    cmp.disabled = true;

    rec.addEventListener('click', function () {
      if (state.recording && state.recording.state === 'recording') {
        state.recording.stop();
        return;
      }
      if (!navigator.mediaDevices || !window.MediaRecorder) {
        rec.textContent = 'الميك مش متاح';
        return;
      }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        var mr = new MediaRecorder(stream);
        state.recording = mr;
        state.chunks = [];
        mr.ondataavailable = function (e) { if (e.data && e.data.size) state.chunks.push(e.data); };
        mr.onstop = function () {
          stream.getTracks().forEach(function (t) { t.stop(); });
          var blob = new Blob(state.chunks, { type: 'audio/webm' });
          if (state.recUrl) URL.revokeObjectURL(state.recUrl);
          state.recUrl = URL.createObjectURL(blob);
          mine.disabled = false;
          cmp.disabled = false;
          rec.textContent = '🎙 سجّل تاني';
          bump();
        };
        mr.start();
        rec.textContent = '⏹ خلص التسجيل';
      }).catch(function () { rec.textContent = 'الميك مرفوض'; });
    });

    mine.addEventListener('click', function () {
      if (state.recUrl) new Audio(state.recUrl).play().catch(function () {});
    });

    cmp.addEventListener('click', function () {
      playItem(item, function () {
        if (state.recUrl) new Audio(state.recUrl).play().catch(function () {});
      });
    });

    bar.appendChild(rec);
    bar.appendChild(mine);
    bar.appendChild(cmp);
    return bar;
  }

  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[¿?¡!.,;:«»"()]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }

  // Save the sentence into the cards the review already reads: every word of it
  // that exists in the app vocabulary becomes due now. Nothing is invented and
  // no card is created for a word the app does not have.
  function saveToCards(item, btn) {
    var words = window.__spWords || [];
    var set = window.__spSet;
    var tokens = norm(item.es).split(' ');
    var byEs = {};
    words.forEach(function (w) {
      var k = norm(w.es);
      if (k) byEs[k] = w;
      var parts = k.split(' ');
      if (parts.length === 2 && (parts[0] === 'el' || parts[0] === 'la' || parts[0] === 'los' || parts[0] === 'las')) {
        byEs[parts[1]] = byEs[parts[1]] || w;
      }
    });
    var hits = [], seen = {};
    tokens.forEach(function (t) {
      var w = byEs[t];
      if (w && !seen[w.id]) { seen[w.id] = 1; hits.push(w); }
    });
    if (!set || !hits.length) {
      btn.textContent = 'مش لاقي كلمات من الكروت';
      return;
    }
    // read the state the app has now, write the new map back in one go:
    // React's updater runs later, so counting inside it would report nothing
    var st = (window.__spGet && window.__spGet()) || {};
    var srs = Object.assign({}, st.srs || {});
    var added = 0, already = 0;
    hits.forEach(function (w) {
      if (!srs[w.id]) { srs[w.id] = { b: 0, due: Date.now() }; added++; }
      else if (srs[w.id].due > Date.now()) { srs[w.id] = { b: 0, due: Date.now() }; already++; }
      else { already++; }
    });
    set(Object.assign({}, st, { srs: srs }));
    var ids = savedIds();
    if (ids.indexOf(item.id) < 0) { ids.push(item.id); saveStore(Object.assign(store(), { saved: ids })); }
    btn.textContent = '✓';
    btn.classList.add('sh-on');
    toast(added ? 'اتحفظت: ' + added + ' كلمة جديدة في الكروت'
      : (already ? 'الكلمات دي في الكروت وجاهزة للمراجعة' : 'اتحفظت'));
  }

  var toastEl = null, toastT = 0;
  function toast(msg) {
    if (!toastEl) {
      toastEl = el('div', 'sh-toast');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('sh-toast-on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('sh-toast-on'); }, 2600);
  }

  function lineRow(item, i) {
    var row = el('div', 'sh-line' + (i === state.idx ? ' sh-cur' : ''));
    var es = el('div', 'sh-es', item.es);
    var ar = el('div', 'sh-ar', item.ar || '');
    if (state.mode === 'hidden') es.classList.add('sh-hide');
    if (state.mode !== 'both') ar.classList.add('sh-hide');
    es.addEventListener('click', function () {
      if (state.mode === 'hidden') { state.mode = 'es'; }
      else { ar.classList.toggle('sh-hide'); }
      state.idx = i;
      paint();
    });
    ar.addEventListener('click', function () { ar.classList.toggle('sh-hide'); });

    var wasSaved = savedIds().indexOf(item.id) >= 0;
    var save = el('button', 'sh-save', wasSaved ? '✓' : '＋');
    save.type = 'button';
    if (wasSaved) { save.classList.add('sh-on'); }
    save.title = wasSaved ? 'الجملة دي محفوظة في الكروت' : 'احفظ الجملة في الكروت';
    save.setAttribute('aria-label', save.title);
    save.addEventListener('click', function (e) { e.stopPropagation(); saveToCards(item, save); });

    row.appendChild(es);
    row.appendChild(ar);
    row.appendChild(save);
    return row;
  }

  function paint() {
    if (!screen) return;
    body.innerHTML = '';
    var g = state.group;
    if (!g) {
      body.appendChild(el('p', 'sh-note', 'اختار مجموعة: الجمل اللي في المحادثات والمواقف، كلها بصوت إسباني.' ));
      var stories = GROUPS.filter(function (g) { return g.isStory; });
      var rest = GROUPS.filter(function (g) { return !g.isStory; });
      function row(gr) {
        var b = el('button', 'sh-group' + (gr.isStory ? ' sh-group-story' : ''));
        b.type = 'button';
        b.appendChild(el('span', 'sh-g-t', gr.title));
        b.appendChild(el('span', 'sh-g-s', gr.sub));
        b.appendChild(el('span', 'sh-g-n', gr.isStory
          ? 'قصة · ' + gr.items.length + ' جمل بالترتيب'
          : gr.items.length + ' جملة · ' + gr.level));
        b.addEventListener('click', function () { state.group = gr; state.idx = 0; paint(); });
        return b;
      }
      if (stories.length) {
        body.appendChild(el('p', 'sh-sec', 'قصص كاملة — من أول سطر لآخره'));
        var w1 = el('div', 'sh-groups');
        stories.forEach(function (gr) { w1.appendChild(row(gr)); });
        body.appendChild(w1);
      }
      if (rest.length) {
        body.appendChild(el('p', 'sh-sec', 'محادثات ومواقف'));
        var w2 = el('div', 'sh-groups');
        rest.forEach(function (gr) { w2.appendChild(row(gr)); });
        body.appendChild(w2);
      }
      return;
    }

    // clip panel: an embed when the group has one, otherwise a plain note
    clipPanel = null;
    if (g.yt) {
      clipPanel = el('div', 'sh-clip');
      var ifr = document.createElement('iframe');
      ifr.src = 'https://www.youtube-nocookie.com/embed/' + g.yt + '?rel=0';
      ifr.title = g.title;
      ifr.loading = 'lazy';
      ifr.allow = 'accelerometer; encrypted-media; picture-in-picture';
      ifr.setAttribute('allowfullscreen', '');
      clipPanel.appendChild(ifr);
    } else {
    }
    // no clip id, no panel: an empty strip reads as broken, not as missing
    if (clipPanel) body.appendChild(clipPanel);

    var cur = g.items[state.idx] || g.items[0];
    var now = el('div', 'sh-now');
    now.appendChild(el('div', 'sh-now-src', g.title + ' · ' + (state.idx + 1) + '/' + g.items.length));
    var big = el('p', 'sh-big', cur.es);
    if (state.mode === 'hidden') big.classList.add('sh-hide');
    now.appendChild(big);
    var bigAr = el('p', 'sh-big-ar', cur.ar || '');
    if (state.mode !== 'both') bigAr.classList.add('sh-hide');
    bigAr.addEventListener('click', function () { bigAr.classList.remove('sh-hide'); });
    now.appendChild(bigAr);
    now.appendChild(speakBar(cur));
    now.appendChild(recordBar(cur));
    body.appendChild(now);

    // text mode switcher
    var modes = el('div', 'sh-modes');
    [['hidden', 'مخفي'], ['es', 'إسباني'], ['both', 'إسباني + عربي']].forEach(function (m) {
      var b = el('button', 'sh-mode' + (state.mode === m[0] ? ' sh-on' : ''), m[1]);
      b.type = 'button';
      b.addEventListener('click', function () { state.mode = m[0]; paint(); });
      modes.appendChild(b);
    });
    body.appendChild(modes);

    listPanel = el('div', 'sh-list');
    g.items.forEach(function (it, i) { listPanel.appendChild(lineRow(it, i)); });
    body.appendChild(listPanel);
  }

  function open() {
    if (!screen) {
      screen = el('div', 'sh-screen');
      screen.id = 'sh-screen';
      head = el('div', 'sh-head');
      var back = el('button', 'sh-back', '‹');
      back.type = 'button';
      back.setAttribute('aria-label', 'رجوع');
      back.addEventListener('click', function () {
        if (state.group) { state.group = null; paint(); } else { close(); }
      });
      head.appendChild(back);
      head.appendChild(el('h2', 'sh-h2', 'الشادوينج'));
      countEl = el('span', 'sh-count', '');
      head.appendChild(countEl);
      screen.appendChild(head);
      body = el('div', 'sh-body');
      screen.appendChild(body);
      document.body.appendChild(screen);
    }
    screen.classList.add('sh-open');
    document.documentElement.style.overflow = 'hidden';
    paintCount();
    paint();
  }
  function close() {
    if (screen) screen.classList.remove('sh-open');
    document.documentElement.style.overflow = '';
  }

  function door() {
    if (document.getElementById('sh-door')) return;
    var b = el('button', 'sh-door');
    b.id = 'sh-door';
    b.type = 'button';
    b.setAttribute('aria-label', 'الشادوينج');
    b.innerHTML = '<span class="sh-door-ico" aria-hidden="true">🎙</span><span class="sh-door-t">شادوينج</span>';
    b.addEventListener('click', open);
    document.body.appendChild(b);
  }

  function boot() { door(); paintCount(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.Shadowing = { open: open, groups: GROUPS.length, items: DATA.length };
})();
