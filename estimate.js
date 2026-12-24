/* One place for every time estimate in the app.
   A lesson's length is computed once, from its own word count, right here.
   The home card, the day goal and the lesson card read these numbers instead
   of each carrying their own copy of the arithmetic, so they cannot disagree. */
(function () {
  var PER_WORD = 0.6;     // a lesson word: hear it, pick it, type it, say it
  var PER_REVIEW = 0.4;   // a review pass is quicker than meeting a word
  var STORY = 3;
  var CONVO = 4;
  var OTHER = 2;

  function words(n) {
    n = +n || 0;
    return n > 0 ? Math.max(2, Math.round(n * PER_WORD)) : 0;
  }
  function review(n) {
    n = +n || 0;
    return n > 0 ? Math.max(1, Math.round(n * PER_REVIEW)) : 0;
  }
  function item(it) {
    if (!it) return 0;
    var n = (it.wordIds || []).length;
    if (it.kind === 'words') return words(n);
    if (it.kind === 'review') return review(n);
    if (it.kind === 'story') return STORY;
    if (it.kind === 'convo') return CONVO;
    return OTHER;
  }

  window.__spEst = { words: words, review: review, item: item };
})();
