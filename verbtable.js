/* Verb table — 100 verbs, three tenses, one scrollable table.
   Renders into #vt-screen (a screen the app mounts) and puts a door on the
   home screen next to the conjugation session card. */
(function () {
  var DATA = window.VT || [];
  var PERSONS = ['yo', 'tú', 'él', 'nosotros', 'vosotros', 'ellos'];
  var P_AR = { yo: 'أنا', tú: 'إنت', él: 'هو', nosotros: 'إحنا', vosotros: 'إنتو', ellos: 'هم' };
  var TENSES = [
    { key: 'p', label: 'المضارع', es: 'presente' },
    { key: 'i', label: 'الماضي', es: 'pretérito indefinido' },
    { key: 'f', label: 'المستقبل', es: 'futuro simple' }
  ];

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function buildRow(v, idx) {
    var row = el('div', 'vt-row');
    var head = el('button', 'vt-head');
    head.type = 'button';
    head.setAttribute('aria-expanded', 'false');

    var num = el('span', 'vt-num', String(idx + 1));
    var name = el('span', 'vt-name');
    name.appendChild(el('span', 'vt-inf', v.inf));
    name.appendChild(el('span', 'vt-ar', v.ar));
    var peek = el('span', 'vt-peek');
    TENSES.forEach(function (t) {
      peek.appendChild(el('span', 'vt-peek-i', v[t.key].yo));
    });
    var caret = el('span', 'vt-caret', '‹');
    head.appendChild(num);
    head.appendChild(name);
    head.appendChild(peek);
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
    });

    row.appendChild(head);
    row.appendChild(body);
    return row;
  }

  function renderScreen(host) {
    if (host.getAttribute('data-vt')) return;
    host.setAttribute('data-vt', '1');
    host.innerHTML = '';

    var head = el('div', 'vt-top');
    head.appendChild(el('h2', 'vt-h2', 'تصريف الأفعال'));
    head.appendChild(el('p', 'vt-sub',
      DATA.length + ' فعل، مرتبة على تكرارها في الكلام. اضغط على الفعل يفتح التلات أزمنة: المضارع (presente)، الماضي (pretérito indefinido)، والمستقبل (futuro simple).'));

    var search = document.createElement('input');
    search.type = 'search';
    search.className = 'vt-search';
    search.placeholder = 'دوّر على فعل بالعربي أو بالإسباني';
    search.setAttribute('aria-label', 'بحث');
    head.appendChild(search);

    var count = el('p', 'vt-count', '');
    head.appendChild(count);
    host.appendChild(head);

    var list = el('div', 'vt-list');
    host.appendChild(list);

    var rows = DATA.map(function (v, i) {
      var r = buildRow(v, i);
      r.setAttribute('data-hay', (v.inf + ' ' + v.ar).toLowerCase());
      list.appendChild(r);
      return r;
    });

    function apply() {
      var q = search.value.trim().toLowerCase();
      var shown = 0;
      rows.forEach(function (r) {
        var ok = !q || r.getAttribute('data-hay').indexOf(q) >= 0;
        r.style.display = ok ? '' : 'none';
        if (ok) shown++;
      });
      count.textContent = q ? shown + ' من ' + DATA.length : DATA.length + ' فعل';
    }
    search.addEventListener('input', apply);
    apply();

    host.appendChild(el('p', 'vt-foot',
      'المصدر: جداول التصريف في ويكاموس الإسباني (es.wiktionary.org)، أُخذت منها الصيغ الست لكل زمن. ترتيب الأفعال على قائمة التكرار في الكلام اليومي (FrequencyWords، OpenSubtitles 2018، الإسبانية).'));
  }

  function injectDoor() {
    if (document.getElementById('vt-door')) return;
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
