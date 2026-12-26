// The browser back button must not be the thing that closes the app,
// and the copy it sits next to must be correct Arabic.
const fs = require('fs');
const problems = [];
const html = fs.readFileSync('index.html', 'utf8');
const nav = fs.existsSync('nav.js') ? fs.readFileSync('nav.js', 'utf8') : '';
const app = fs.readFileSync('app.js', 'utf8');
const css = fs.readFileSync('app.css', 'utf8');
const has = (hay, needle) => hay.indexOf(needle) >= 0;

const DARSA = '"\\u062f\\u0631\\u0633"';        // درس
const DARSAYN = '"\\u062f\\u0631\\u0633\\u064a\\u0646"'; // درسين
const DOROS = '"\\u062f\\u0631\\u0648\\u0633"';  // دروس

if (!/nav\.js\?v=/.test(html)) problems.push('index.html does not load nav.js');
if (!has(nav, 'popstate')) problems.push('nav.js never listens for popstate');
if (!has(nav, 'pushState')) problems.push('nav.js never pushes a history entry when a screen opens');
if (!has(nav, 'rv-screen') || !has(nav, 'sh-screen')) problems.push('nav.js does not cover the screens');

if (!has(app, 'z(list.length)+" "')) problems.push('the grammar counter has no plural rule');
if (!has(app, 'list.length<=10?' + DOROS)) problems.push('the grammar counter does not use دروس for 3-10');
if (!has(app, 'list.length===2?' + DARSAYN)) problems.push('the grammar counter does not use درسين for 2');
if (!has(app, 'list.length===1?' + DARSA)) problems.push('the grammar counter does not use درس for 1');
if (has(app, 'z(list.length)+' + DOROS)) problems.push('the grammar counter still says N دروس for every N');

if (has(app, '"+"+lck.length+')) problems.push('the +N levels chip prints Latin digits');
// a title that starts with a Latin word inside an LTR row gets its words reversed
['"ar":"ser ', '"ar":"\\u2066ser', '"ar":"\\u202atener', '"ar":"\\u202ahay'].forEach(function (bad) {
  if (has(app, bad)) problems.push('a grammar title still starts with a Latin word: ' + bad);
});
if (has(css, '#9b7c88')) problems.push('inactive tab labels are back to 3.5:1 contrast');

// «أكمل تعلمك»: one entry that holds review, pronunciation and the verb table
const learn = fs.existsSync('learn.js') ? fs.readFileSync('learn.js', 'utf8') : '';
if (!/learn\.js\?v=/.test(html)) problems.push('index.html does not load learn.js');
if (!has(learn, 'أكمل تعلمك')) problems.push('the learn screen has no heading');
if (!has(learn, "PR.open('rev')") || !has(learn, "PR.open('pron')")) problems.push('review and pronunciation are not both wired');
if (!has(learn, '__vtDrill')) problems.push('a verb row cannot start training on its own verb');
if (!has(learn, 'lr-cards')) problems.push('review and pronunciation are not laid out side by side');
if (!has(learn, 'جدول الـ١٠٠ فعل')) problems.push('the learn screen writes the hundred in Latin digits');
if (has(learn, 'الـ100')) problems.push('the learn screen writes the hundred in Latin digits');
if (!has(nav, 'lr-screen')) problems.push('nav.js does not track the learn screen');

// the four old home cards must not come back: the hub holds all of them now
if (has(app, 'className:"hp-trio"')) problems.push('the old review/conj/pron cards are back on home');
const vt = fs.readFileSync('verbtable.js', 'utf8');
if (!has(vt, "document.getElementById('lr-hub')")) problems.push('verbtable still injects a second verb door next to the hub');
if (!has(app, 'hp-hub-slot')) problems.push('home has no slot for the hub');
// counted nouns follow the rule through one helper
if (!has(app, 'spPl=')) problems.push('no plural helper in the bundle');
if (!has(app, 'spPl(n2,')) problems.push('the encyclopedia word count still has a fixed noun');
if (!has(app, 'spPl(lck.length,')) problems.push('the levels chip still has a fixed noun');

if (problems.length) {
  console.error('NAV FAIL');
  problems.forEach(p => console.error(' - ' + p));
  process.exit(1);
}
console.log('nav OK (back button, Arabic plurals, digits, bidi, contrast)');
