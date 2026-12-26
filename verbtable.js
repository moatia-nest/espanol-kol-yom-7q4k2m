/* Verb screen — search, filters, a glance card for the verb you picked, the
   full six-person × three-tense expansion, per-verb progress, and training.
   Renders into #vt-screen; the home door is injected next to the conjugation card. */
(function () {
  var DATA = window.VT || [];
  var PERSONS = ['yo', 'tú', 'él', 'nosotros', 'vosotros', 'ellos'];
  var SUF = { 'yo': 'yo', 'tú': 't', 'él': '', 'nosotros': 'nosotros', 'vosotros': 'vosotros', 'ellos': 'ellos' };
  var P_AR = { yo: 'أنا', tú: 'إنت', él: 'هو', nosotros: 'إحنا', vosotros: 'إنتو', ellos: 'هم' };
  var TENSES = [
    { key: 'p', label: 'المضارع', es: 'presente' },
    { key: 'i', label: 'الماضي', es: 'pretérito indefinido' },
    { key: 'f', label: 'المستقبل', es: 'futuro simple' }
  ];
  var REG = {
    ar: { yo: 'o', 'tú': 'as', 'él': 'a', nosotros: 'amos', vosotros: 'áis', ellos: 'an' },
    er: { yo: 'o', 'tú': 'es', 'él': 'e', nosotros: 'emos', vosotros: 'éis', ellos: 'en' },
    ir: { yo: 'o', 'tú': 'es', 'él': 'e', nosotros: 'imos', vosotros: 'ís', ellos: 'en' }
  };

  function arNum(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function ending(inf) { var m = /(ar|er|ir)$/.exec(inf); return m ? m[1] : ''; }
  function stem(inf) { return inf.replace(/(ar|er|ir)$/, ''); }
  function isIrregular(v) {
    var e = ending(v.inf), reg = REG[e];
    if (!reg) return true;
    for (var i = 0; i < PERSONS.length; i++) {
      var p = PERSONS[i];
      var want = stem(v.inf) + reg[p];
      var got = (v.p[p] || '').toLowerCase();
      if (got !== want) return true;
    }
    return false;
  }
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[áàäâ]/g, 'a').replace(/[éèëê]/g, 'e').replace(/[íìïî]/g, 'i')
      .replace(/[óòöô]/g, 'o').replace(/[úùüû]/g, 'u').replace(/ñ/g, 'n')
      .replace(/\s+/g, ' ').trim();
  }
  function state() { return (window.__spGet && window.__spGet()) || {}; }
  function setState(s) { var f = window.__spSetSave || window.__spSet; if (f) f(s); }
  function cjId(v, p) { return 'cj:' + v.inf + ':' + SUF[p]; }

  /* how much of this verb he has practised: its six person cards */
  function practised(v) {
    var srs = state().srs || {}, n = 0;
    PERSONS.forEach(function (p) { if (srs[cjId(v, p)]) n++; });
    return n;
  }
  function gradeCj(v, p, ok) {
    var s = state();
    var srs = Object.assign({}, s.srs || {});
    var id = cjId(v, p);
    var card = srs[id] || null;
    if (window.FSRS) srs[id] = window.FSRS.grade(card, ok ? 3 : 1);
    else srs[id] = { b: ok ? 1 : 0, due: new Date().toISOString().slice(0, 10) };
    setState(Object.assign({}, s, { srs: srs }));
  }

  var ui = { q: '', end: 'all', irr: false, started: false, open: null, drill: null };
  var irrBtnRef = null;

  function buildRow(v, idx) {
    var row = el('div', 'vt-row');
    var head = el('button', 'vt-head');
    head.type = 'button';
    head.setAttribute('aria-expanded', 'false');

    var num = el('span', 'vt-num', arNum(idx + 1));
    var name = el('span', 'vt-name');
    name.appendChild(el('span', 'vt-inf', v.inf));
    name.appendChild(el('span', 'vt-ar', v.ar));

    var badge = el('span', 'vt-badge' + (isIrregular(v) ? ' vt-badge-irr' : ''),
      isIrregular(v) ? 'شاذة' : '-' + ending(v.inf));

    var done = practised(v);
    var ring = el('span', 'vt-ring');
    ring.setAttribute('title', arNum(done) + ' من ٦ صيغ اتدربت');
    var fill = el('span', 'vt-ring-fill');
    fill.style.width = Math.round(done / 6 * 100) + '%';
    ring.appendChild(fill);

    var caret = el('span', 'vt-caret', '‹');
    head.appendChild(num);
    head.appendChild(name);
    head.appendChild(badge);
    head.appendChild(ring);
    head.appendChild(caret);

    var body = el('div', 'vt-body');
    TENSES.forEach(function (t) {
      var block = el('div', 'vt-block');
      block.appendChild(el('div', 'vt-t', t.label + ' · ' + t.es));
      var grid = el('div', 'vt-grid');
      PERSONS.forEach(function (p) {
        var cell = el('div', 'vt-cell');
        cell.appendChild(el('span', 'vt-p', P_AR[p]));
        cell.appendChild(el('span', 'vt-f', v[t.key][p]));
        grid.appendChild(cell);
      });
      block.appendChild(grid);
      body.appendChild(block);
    });

    head.addEventListener('click', function () {
      var open = row.classList.toggle('vt-open');
      head.setAttribute('aria-expanded', open ? 'true' : 'false');
      ui.open = open ? v.inf : null;
      renderCard();
    });

    row.appendChild(head);
    row.appendChild(body);
    return row;
  }

  var cardHost, listHost, countEl, searchEl;

  function renderCard() {
    if (!cardHost) return;
    cardHost.innerHTML = '';
    if (!ui.open) { cardHost.style.display = 'none'; return; }
    var v = null;
    for (var i = 0; i < DATA.length; i++) if (DATA[i].inf === ui.open) { v = DATA[i]; break; }
    if (!v) { cardHost.style.display = 'none'; return; }
    cardHost.style.display = '';
    cardHost.appendChild(el('p', 'vt-card-verb', v.inf));
    cardHost.appendChild(el('p', 'vt-card-ar', v.ar));
    var row = el('div', 'vt-card-tenses');
    [['الماضي', v.i.yo], ['المضارع', v.p.yo], ['المستقبل', v.f.yo]].forEach(function (pair) {
      var c = el('div', 'vt-card-t');
      c.appendChild(el('span', 'vt-card-lab', pair[0]));
      c.appendChild(el('b', 'vt-card-form', pair[1]));
      row.appendChild(c);
    });
    cardHost.appendChild(row);
    cardHost.appendChild(el('p', 'vt-card-note', 'أنا · yo — الصيغ الست كلها تحت في الجدول'));
    var go = el('button', 'vt-card-btn', 'اتدرب على الفعل ده');
    go.type = 'button';
    go.addEventListener('click', function () { startDrill(v); });
    cardHost.appendChild(go);
  }

  /* a short drill on one verb: the six present-tense forms, typed */
  function startDrill(v) {
    ui.drill = { v: v, i: 0, ok: 0, typed: '', checked: false, right: false };
    paintDrill();
  }
  var drillHost;
  function paintDrill() {
    if (!drillHost) return;
    drillHost.innerHTML = '';
    var d = ui.drill;
    if (!d) { drillHost.style.display = 'none'; return; }
    drillHost.style.display = '';
    if (d.i >= PERSONS.length) {
      drillHost.appendChild(el('p', 'vt-drill-q', 'خلصت: ' + arNum(d.ok) + ' من ' + arNum(PERSONS.length)));
      var done = el('button', 'vt-card-btn', 'تمام');
      done.type = 'button';
      done.addEventListener('click', function () { ui.drill = null; paintDrill(); renderCard(); paintList(); });
      drillHost.appendChild(done);
      return;
    }
    var p = PERSONS[d.i];
    drillHost.appendChild(el('p', 'vt-drill-lab', 'المضارع · ' + P_AR[p] + ' (' + p + ')'));
    drillHost.appendChild(el('p', 'vt-drill-q', d.v.inf + ' → ؟'));
    var inp = el('input', 'vt-input');
    inp.type = 'text'; inp.dir = 'ltr'; inp.autocomplete = 'off'; inp.spellcheck = false;
    inp.placeholder = 'اكتب الصيغة';
    inp.value = d.typed || '';
    inp.addEventListener('input', function () { d.typed = inp.value; });
    drillHost.appendChild(inp);
    if (!d.checked) {
      var chk = el('button', 'vt-card-btn', 'اتأكد');
      chk.type = 'button';
      chk.addEventListener('click', function () {
        d.right = norm(d.typed) === norm(d.v.p[p]);
        d.checked = true;
        if (d.right) d.ok += 1;
        gradeCj(d.v, p, d.right);
        paintDrill();
      });
      drillHost.appendChild(chk);
      setTimeout(function () { try { inp.focus(); } catch (x) {} }, 60);
    } else {
      drillHost.appendChild(el('p', 'vt-drill-res ' + (d.right ? 'vt-ok' : 'vt-no'),
        (d.right ? '✓ ' : '✕ ') + d.v.p[p]));
      var next = el('button', 'vt-card-btn', 'التالي');
      next.type = 'button';
      next.addEventListener('click', function () { d.i += 1; d.typed = ''; d.checked = false; paintDrill(); });
      drillHost.appendChild(next);
    }
  }

  function paintList() {
    if (!listHost) return;
    var q = ui.q.trim().toLowerCase();
    var shown = 0;
    [].forEach.call(listHost.children, function (row) {
      var hay = row.getAttribute('data-hay') || '';
      var v = row.__v;
      var ok = !q || hay.indexOf(q) >= 0;
      // the irregular toggle is its own filter, never an AND with an ending
      if (ok && ui.irr) ok = isIrregular(v);
      else if (ok && ui.end !== 'all') ok = ending(v.inf) === ui.end;
      if (ok && ui.started) ok = practised(v) > 0;
      row.style.display = ok ? '' : 'none';
      if (ok) shown++;
      var ring = row.querySelector('.vt-ring-fill');
      if (ring) ring.style.width = Math.round(practised(v) / 6 * 100) + '%';
    });
    if (countEl) countEl.textContent = arNum(shown) + ' من ' + arNum(DATA.length) + ' فعل';
  }

  function renderScreen(host) {
    if (host.getAttribute('data-vt')) { return; }
    host.setAttribute('data-vt', '1');
    host.innerHTML = '';

    var head = el('div', 'vt-top');
    var h2 = el('h2', 'vt-h2', 'تصريف الأفعال');
    head.appendChild(h2);
    head.appendChild(el('p', 'vt-sub', 'الـ١٠٠ فعل اللي بتتكرر في الكلام، في مكان واحد. افتح أي فعل تشوف الصيغ الست في التلات أزمنة.'));
    host.appendChild(head);

    searchEl = document.createElement('input');
    searchEl.type = 'search';
    searchEl.className = 'vt-search';
    searchEl.placeholder = 'ابحث عن فعل… مثال: hablar';
    searchEl.setAttribute('aria-label', 'بحث');
    searchEl.addEventListener('input', function () { ui.q = searchEl.value; paintList(); });
    host.appendChild(searchEl);

    var chips = el('div', 'vt-chips');
    [['all', 'الكل'], ['ar', '-ar'], ['er', '-er'], ['ir', '-ir']].forEach(function (pair) {
      var b = el('button', 'vt-chip' + (ui.end === pair[0] ? ' vt-on' : ''), pair[1]);
      b.type = 'button';
      b.setAttribute('data-end', pair[0]);
      b.addEventListener('click', function () {
        ui.end = pair[0];
        ui.irr = false;
        irrBtnRef && irrBtnRef.classList.remove('vt-on');
        [].forEach.call(chips.children, function (c) {
          if (c.getAttribute('data-end')) c.classList.toggle('vt-on', c.getAttribute('data-end') === ui.end);
        });
        paintList();
      });
      chips.appendChild(b);
    });
    host.appendChild(chips);

    var toggles = el('div', 'vt-chips vt-toggles');
    var irrBtn = el('button', 'vt-chip vt-irr' + (ui.irr ? ' vt-on' : ''), '* الشواذ بس');
    irrBtnRef = irrBtn;
    irrBtn.type = 'button';
    irrBtn.addEventListener('click', function () {
      ui.irr = !ui.irr;
      irrBtn.classList.toggle('vt-on', ui.irr);
      if (ui.irr) {
        ui.end = 'all';
        [].forEach.call(chips.children, function (c) {
          if (c.getAttribute('data-end')) c.classList.toggle('vt-on', c.getAttribute('data-end') === 'all');
        });
      }
      paintList();
    });
    var mineBtn = el('button', 'vt-chip' + (ui.started ? ' vt-on' : ''), 'اللي بدأته');
    mineBtn.type = 'button';
    mineBtn.addEventListener('click', function () {
      ui.started = !ui.started;
      mineBtn.classList.toggle('vt-on', ui.started);
      paintList();
    });
    toggles.appendChild(irrBtn);
    toggles.appendChild(mineBtn);
    host.appendChild(toggles);

    cardHost = el('div', 'vt-card');
    cardHost.style.display = 'none';
    host.appendChild(cardHost);

    drillHost = el('div', 'vt-drill');
    drillHost.style.display = 'none';
    host.appendChild(drillHost);

    countEl = el('p', 'vt-count', '');
    host.appendChild(countEl);

    host.appendChild(el('p', 'vt-legend', 'الحلقة تحت = قد إيه اتدربت على صيغ الفعل الست. الشارة الحمرا «شاذة» معناها الفعل ماشي على غير القاعدة.'));

    listHost = el('div', 'vt-list');
    host.appendChild(listHost);
    DATA.forEach(function (v, i) {
      var r = buildRow(v, i);
      r.__v = v;
      r.setAttribute('data-hay', (v.inf + ' ' + v.ar).toLowerCase());
      listHost.appendChild(r);
    });

    var train = el('button', 'vt-train', 'ابدأ تدريب الأفعال · ٥ دقائق');
    train.type = 'button';
    train.addEventListener('click', function () {
      try { window.__spConj && window.__spConj(); } catch (x) {}
    });
    host.appendChild(train);
    host.appendChild(el('p', 'vt-train-note', 'ده تدريب مخلوط من قايمتك. «اتدرب على الفعل ده» فوق بيدربك على الفعل المفتوح بس.'));

    host.appendChild(el('p', 'vt-foot',
      'المصدر: جداول التصريف في ويكاموس الإسباني (es.wiktionary.org)، أُخذت منها الصيغ الست لكل زمن. ترتيب الأفعال على قائمة التكرار في الكلام اليومي (FrequencyWords، OpenSubtitles 2018، الإسبانية).'));

    paintList();
  }

  function injectDoor() {
    if (document.getElementById('vt-door')) return;
    // the hub already carries this door; a second one on the same screen is noise
    if (document.getElementById('lr-hub')) return;
    var btns = [].slice.call(document.querySelectorAll('.hp-card, .hp-row, button'));
    var target = null;
    for (var i = 0; i < btns.length; i++) {
      var t = (btns[i].textContent || '');
      if (t.indexOf('تصريف') >= 0 && t.indexOf('الأفعال') >= 0) { target = btns[i]; break; }
    }
    if (!target || !window.__openCjTable) return;
    var b = el('button', 'vt-door');
    b.type = 'button';
    b.id = 'vt-door';
    b.appendChild(el('span', 'vt-door-t', 'جدول الـ١٠٠ فعل'));
    b.appendChild(el('span', 'vt-door-s', 'التلات أزمنة في جدول واحد'));
    b.addEventListener('click', function () { window.__openCjTable(); });
    target.parentNode.insertBefore(b, target.nextSibling);
  }

  // start training on one verb straight from its row, from outside this screen
  window.__vtDrill = function (inf) {
    var v = null;
    for (var i = 0; i < DATA.length; i++) if (DATA[i].inf === inf) { v = DATA[i]; break; }
    if (!v) return false;
    try { window.__openCjTable && window.__openCjTable(); } catch (x) {}
    setTimeout(function () { try { startDrill(v); } catch (x) {} }, 140);
    return true;
  };

  var pending = false;
  function tick() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () {
      pending = false;
      var s = document.getElementById('vt-screen');
      if (s) renderScreen(s);
      injectDoor();
    });
  }

  function boot() {
    tick();
    new MutationObserver(tick).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
