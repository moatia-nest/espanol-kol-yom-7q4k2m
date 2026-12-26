/* nav.js - browser back returns to the screen you came from, it does not leave the app.
   Every sub-screen that opens gets one history entry; pressing back presses that
   screen's own back control. Nothing else about the screens changes. */
(function () {
  if (window.__spNav) return;
  window.__spNav = 1;

  var SEL = '.rv-screen,.ls-screen,.pr-screen,.sh-screen,.vt-screen,.cu-screen,.ex-screen,.lr-screen';
  var stack = [];
  var depth = 0;      // history entries for app-bundle detail views
  var selfPop = 0;    // detail entries popped by us, not by the user
  var guard = 0;      // history.back() calls we made ourselves
  var closing = [];   // screens the user is closing right now
  var queued = false;

  function openCls(el) {
    for (var i = 0; i < el.classList.length; i++) {
      if (/-open$/.test(el.classList[i])) return el.classList[i];
    }
    return null;
  }

  function shown(el) {
    if (!el || el.nodeType !== 1 || !document.body.contains(el)) return false;
    if (openCls(el)) return true;
    var s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false;
    var r = el.getBoundingClientRect();
    return r.width >= window.innerWidth * 0.9 && r.height >= window.innerHeight * 0.5;
  }

  function closeEl(el) {
    var b = el.querySelector('[aria-label="رجوع"]');
    if (!b) {
      var btns = el.querySelectorAll('button');
      for (var i = 0; i < btns.length; i++) {
        var t = (btns[i].textContent || '').trim();
        if (t === '‹' || t === '×' || t === '✕') { b = btns[i]; break; }
      }
    }
    if (b) { b.click(); return; }
    var c = openCls(el);
    if (c) el.classList.remove(c);
    document.documentElement.style.overflow = stack.length ? 'hidden' : '';
  }

  // Screens drawn by the app bundle (a grammar rule, an encyclopedia group, the
  // level test) have no screen element of their own, only their own back control.
  // A visible back control outside a tracked screen is one level of depth.
  function insideStack(b) {
    for (var i = 0; i < stack.length; i++) if (stack[i].contains(b)) return true;
    return false;
  }
  function backs() {
    var list = document.querySelectorAll('[aria-label="رجوع"]'), out = [];
    for (var i = 0; i < list.length; i++) {
      var r = list[i].getBoundingClientRect();
      if (r.width < 6 || r.height < 6) continue;
      if (insideStack(list[i])) continue;
      out.push(list[i]);
    }
    return out;
  }

  function scan() {
    queued = false;
    // screens that went away
    for (var i = stack.length - 1; i >= 0; i--) {
      var el = stack[i];
      if (shown(el)) continue;
      stack.splice(i, 1);
      var ci = closing.indexOf(el);
      if (ci >= 0) { closing.splice(ci, 1); continue; }   // the user pressed the screen's back
      if (guard > 0) { guard--; continue; }               // our own history.back() coming home
      guard++;
      try { history.back(); } catch (e) { guard--; }
    }
    // screens that appeared
    var list = document.querySelectorAll(SEL);
    for (var j = 0; j < list.length; j++) {
      var e = list[j];
      if (stack.indexOf(e) >= 0 || !shown(e)) continue;
      stack.push(e);
      try { history.pushState({ spNav: stack.length }, ''); } catch (err) {}
    }
    // app-bundle detail views: one history entry per visible back control
    var n = backs().length;
    while (depth < n) {
      depth++;
      try { history.pushState({ spNav: 'd' + depth }, ''); } catch (err) {}
    }
    while (depth > n) {
      depth--;
      if (selfPop > 0) { selfPop--; continue; }
      guard++;
      try { history.back(); } catch (err) { guard--; }
    }
  }

  function queue() {
    if (queued) return;
    queued = true;
    (window.requestAnimationFrame || window.setTimeout)(scan);
  }

  window.addEventListener('popstate', function () {
    if (guard > 0) { guard--; return; }
    var el = stack[stack.length - 1];
    if (!el) {
      if (depth > 0) {
        var b = backs()[0];
        if (b) { selfPop++; b.click(); queue(); return; }
        depth--;
        return;
      }
      return;                        // nothing open: let the browser do its normal thing
    }
    stack.pop();
    closing.push(el);
    closeEl(el);
    queue();
  });

  function boot() {
    new MutationObserver(queue).observe(document.body, {
      attributes: true, attributeFilter: ['class', 'style'], childList: true, subtree: true
    });
    scan();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
