/* FSRS-4.5 scheduler with the published default weights.
   Cards the app already has keep the due date they have: a studied card enters
   review with its stability read off the days left on it, never as a new card. */
(function () {
  var W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031,
           1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
  var DECAY = -0.5, FACTOR = 19 / 81, RET = 0.9, MAXI = 730;
  var HU = [0, 1, 2, 4, 8, 16, 32];

  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dstr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return dstr(new Date()); }
  function addDays(base, n) {
    var d = new Date(base + 'T00:00:00');
    d.setDate(d.getDate() + n);
    return dstr(d);
  }
  function days(a, b) {
    if (!a || !b) return 0;
    return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
  }
  function retrievability(t, S) {
    if (!(S > 0)) return 0;
    return Math.pow(1 + FACTOR * Math.max(0, t) / S, DECAY);
  }
  function initS(g) { return clamp(W[g - 1], 0.1, 100); }
  function initD(g) { return clamp(W[4] - Math.exp(W[5] * (g - 1)) + 1, 1, 10); }
  function nextD(D, g) { return clamp(W[7] * initD(4) + (1 - W[7]) * (D - W[6] * (g - 3)), 1, 10); }
  function recallS(D, S, r, g) {
    var hard = g === 2 ? W[15] : 1, easy = g === 4 ? W[16] : 1;
    var s = S * (1 + Math.exp(W[8]) * (11 - D) * Math.pow(S, -W[9]) *
      (Math.exp(W[10] * (1 - r)) - 1) * hard * easy);
    return clamp(s, 0.1, 36500);
  }
  function forgetS(D, S, r) {
    return clamp(W[11] * Math.pow(D, -W[12]) * (Math.pow(S + 1, W[13]) - 1) *
      Math.exp(W[14] * (1 - r)), 0.1, 36500);
  }
  function intervalFor(S) {
    var i = Math.round(S / FACTOR * (Math.pow(RET, 1 / DECAY) - 1));
    return clamp(i, 1, MAXI);
  }
  function nearestBox(iv) {
    var best = 0, bd = 1e9;
    for (var i = 0; i < HU.length; i++) {
      var d = Math.abs(HU[i] - iv);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  /* a card the old ladder produced: {b, due} and nothing else */
  function fromLegacy(card, T) {
    var b = (card && typeof card.b === 'number') ? card.b : 0;
    var due = card && card.due;
    var left = due ? days(T, due) : 0;
    var S = left > 0 ? left : Math.max(1, HU[b] || 1);
    // the card was last seen one stability ago, so it arrives at 90% recall
    var last = addDays(T, -Math.max(1, Math.round(S)));
    return { S: S, D: 5, reps: b + 1, lapses: 0, last: last };
  }
  function grade(card, rating) {
    var T = today();
    var c = card || {};
    var isNew = !c.S && !c.due && !(c.b > 0);
    var mapped = isNew ? { S: 0, D: 0, reps: 0, lapses: 0, last: '' }
      : (c.S ? { S: c.S, D: c.D, reps: c.reps || 0, lapses: c.lapses || 0, last: c.last || T }
             : fromLegacy(c, T));
    var S = mapped.S, D = mapped.D, reps = (mapped.reps || 0) + 1, lapses = mapped.lapses || 0;
    var elapsed = mapped.last ? Math.max(0, days(mapped.last, T)) : 0;
    var r = isNew ? 0 : retrievability(elapsed, S);
    if (isNew) {
      S = initS(rating);
      D = initD(rating);
      if (rating === 1) lapses += 1;
    } else if (rating === 1) {
      S = forgetS(D, S, r);
      D = nextD(D, rating);
      lapses += 1;
    } else {
      S = recallS(D, S, r, rating);
      D = nextD(D, rating);
    }
    var iv = rating === 1 ? 0 : intervalFor(S);
    return {
      b: nearestBox(iv),
      due: addDays(T, iv),
      S: S,
      D: D,
      reps: reps,
      lapses: lapses,
      last: T,
      iv: iv,
      st: rating === 1 ? 'relearning' : (reps === 1 ? 'learning' : 'review')
    };
  }
  window.FSRS = {
    W: W, grade: grade, today: today, addDays: addDays, days: days,
    retrievability: retrievability, intervalFor: intervalFor
  };
})();
