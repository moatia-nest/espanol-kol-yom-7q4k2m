/* Cultura — PCIC cultural inventories, fase de aproximación.
   Mounts into the app's own culture screen (#cu-screen) and fills the
   entry-point card that the level screen renders (#cu-door). */
(function () {
  var DATA = window.CU || [];
  var PROF = window.CUP || [];
  var CONS = window.CUC || [];
  var INV = {
    rc: 'المرجعيات الثقافية',
    sc: 'المعارف والسلوكيات'
  };
  var SUB = { '1': '١', '2': '٢', '3': '٣' };


  // Spanish words inside an Arabic paragraph need their own bidi island,
  // or the opening ¿ ¡ jump to the wrong end of the line.
  var LAT = /[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF\u00BF\u00A1\u00AB\u00BB][A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF0-9\u00BF\u00A1\u00AB\u00BB.,;:!?'\u2019\- ]*[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF0-9\u00BF\u00A1\u00BB]|[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF]/g;
  function esc(x) {
    return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function bidi(t) {
    var out = '', last = 0, m;
    LAT.lastIndex = 0;
    while ((m = LAT.exec(t))) {
      out += esc(t.slice(last, m.index));
      out += '<bdi lang="es" dir="ltr">' + esc(m[0]) + '</bdi>';
      last = m.index + m[0].length;
    }
    return out + esc(t.slice(last));
  }
  function bodyP(text, cls) {
    var n = el('p', cls || 'cu-body');
    n.innerHTML = bidi(text || '');
    return n;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function groupOf(anchor) {
    var first = String(anchor || '').trim().charAt(0);
    return SUB[first] ? first : '1';
  }

  function renderScreen(host) {
    if (host.getAttribute('data-cu')) return;
    host.setAttribute('data-cu', '1');
    host.innerHTML = '';

    var head = el('div', 'cu-head');
    head.appendChild(el('h2', 'cu-h2', 'ثقافة'));
    head.appendChild(el('p', 'cu-sub',
      'الحياة والناس والعادات في إسبانيا، مرتّبة على مداخل خطة ثيربانتس. ' +
      DATA.length + ' مدخل في مرحلة الاقتراب، و' + PROF.length + ' في مرحلة التعميق، و' + CONS.length + ' في مرحلة التثبيت. كل مدخل مربوط برقمه في الخطة.'));
    host.appendChild(head);

    var lastInv = '';
    var lastG = '';
    DATA.forEach(function (e) {
      var inv = e.v === 'sc' ? 'sc' : 'rc';
      var g = groupOf(e.a);
      if (inv !== lastInv) {
        lastInv = inv;
        lastG = '';
        host.appendChild(el('h3', 'cu-inv', INV[inv]));
      }
      if (g !== lastG) {
        lastG = g;
        host.appendChild(el('div', 'cu-group', SUB[g]));
      }
      var card = el('article', 'cu-card');
      card.appendChild(el('div', 'cu-chip', (inv === 'rc' ? 'RC · ' : 'SC · ') + (e.a || '')));
      if (e.i) {
        var img = document.createElement('img');
        img.className = 'cu-img';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.alt = '';
        img.src = 'img/cultura/' + e.i;
        img.style.objectPosition = 'center ' + (e.p == null ? 15 : e.p) + '%';
        card.appendChild(img);
      }
      card.appendChild(bodyP(e.b));
      if (e.s) card.appendChild(el('p', 'cu-src', e.s));
      host.appendChild(card);
    });

    function profBlock(inv, title, prefix) {
      var set = PROF.filter(function (e) { return (e.v === 'sc' ? 'sc' : 'rc') === inv; });
      if (!set.length) return;
      host.appendChild(el('h3', 'cu-inv cu-inv-prof', title));
      host.appendChild(el('p', 'cu-phase-note',
        'المرحلة التانية في الخطة، ' + set.length + ' مدخل. مش مستوى، ومالهاش علاقة بـ A1 أو A2.'));

      var lastP = '';
      set.forEach(function (e) {
        var g = groupOf(e.a);
        if (g !== lastP) {
          lastP = g;
          host.appendChild(el('div', 'cu-group', SUB[g]));
        }
        var card = el('article', 'cu-card');
        card.appendChild(el('div', 'cu-chip cu-chip-prof', prefix + ' · prof · ' + (e.a || '')));
        card.appendChild(bodyP(e.b));
        if (e.s) card.appendChild(el('p', 'cu-src', e.s));
        host.appendChild(card);
      });
    }


    function consBlock(inv, title, prefix) {
      var set = CONS.filter(function (e) { return (e.v === 'sc' ? 'sc' : 'rc') === inv; });
      if (!set.length) return;
      host.appendChild(el('h3', 'cu-inv cu-inv-cons', title));
      host.appendChild(el('p', 'cu-phase-note',
        'المرحلة التالتة في الخطة، ' + set.length + ' مدخل. مش مستوى، ومالهاش علاقة بـ A1 أو A2.'));

      var lastC = '';
      set.forEach(function (e) {
        var g = groupOf(e.a);
        if (g !== lastC) {
          lastC = g;
          host.appendChild(el('div', 'cu-group', SUB[g]));
        }
        var card = el('article', 'cu-card');
        card.appendChild(el('div', 'cu-chip cu-chip-cons', prefix + ' · cons · ' + (e.a || '')));
        card.appendChild(bodyP(e.b));
        if (e.s) card.appendChild(el('p', 'cu-src', e.s));
        host.appendChild(card);
      });
    }

    profBlock('rc', 'المرجعيات الثقافية · profundización', 'RC');
    profBlock('sc', 'المعارف والسلوكيات · profundización', 'SC');

    consBlock('rc', 'المرجعيات الثقافية · consolidación', 'RC');
    consBlock('sc', 'المعارف والسلوكيات · consolidación', 'SC');

    host.appendChild(el('p', 'cu-foot',
      'المصدر: Instituto Cervantes, Plan curricular, inventarios de Referentes culturales y Saberes y comportamientos socioculturales.'));
  }

  function openCultureTab() {
    var tabs = document.querySelectorAll('.sp-tabbar .sp-tab');
    if (tabs.length >= 6) tabs[5].click();
  }

  function renderDoor(host) {
    if (host.getAttribute('data-cu')) return;
    host.setAttribute('data-cu', '1');
    host.innerHTML = '';

    var b = el('button', 'cu-door-b');
    b.type = 'button';
    var art = el('span', 'cu-door-art');
    art.setAttribute('aria-hidden', 'true');
    art.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z"/></svg>';
    var body = el('span', 'cu-door-body');
    body.appendChild(el('span', 'cu-door-t', 'ثقافة'));
    body.appendChild(el('span', 'cu-door-s', 'نفس مداخل الخطة: الحياة والناس والعادات'));
    var arrow = el('span', 'cu-door-a', '‹');
    b.appendChild(art);
    b.appendChild(body);
    b.appendChild(arrow);
    b.addEventListener('click', openCultureTab);
    host.appendChild(b);
  }

  var pending = false;
  function tick() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () {
      pending = false;
      var s = document.getElementById('cu-screen');
      if (s) renderScreen(s);
      var d = document.getElementById('cu-door');
      if (d) renderDoor(d);
    });
  }

  function boot() {
    tick();
    new MutationObserver(tick).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.Cultura = { count: DATA.length };
})();
