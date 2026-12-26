// Scene gate: the three shadowing scenes are embeds of real clips, every line
// sits inside the range that was checked, and nothing here pretends to be a
// recording of its own. Also proves the fallback and the line-to-second wiring
// are still in the shadowing screen.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const problems = [];
const win = {};
new Function('window', read('scene-data.js'))(win);
const scenes = win.SCENES;
if (!Array.isArray(scenes) || !scenes.length) problems.push('scene-data.js did not publish SCENES');

const seen = {};
for (const sc of scenes || []) {
  const at = sc.id || '(no id)';
  if (!sc.id) problems.push('a scene has no id');
  if (seen[sc.id]) problems.push('duplicate scene id ' + at);
  seen[sc.id] = 1;
  for (const f of ['title', 'sub', 'level', 'watch', 'note', 'why']) {
    if (!(sc[f] || '').trim()) problems.push(at + ': missing ' + f);
  }
  if (!/^[A-Za-z0-9_-]{11}$/.test(sc.yt || '')) problems.push(at + ': bad youtube id ' + sc.yt);
  if ((sc.watch || '').indexOf(sc.yt) < 0) problems.push(at + ': watch link does not point at the same video');
  if (!(sc.start >= 0) || !(sc.end > sc.start)) problems.push(at + ': bad range ' + sc.start + '-' + sc.end);
  if (typeof sc.rough !== 'boolean') problems.push(at + ': rough must be true or false');
  if (sc.rough && !/مش نضيف|متداخل/.test(sc.note)) problems.push(at + ': a rough scene must say so in its note');
  const lines = sc.lines || [];
  if (lines.length < 4 || lines.length > 6) problems.push(at + ': expected four to six lines, found ' + lines.length);
  for (const l of lines) {
    if (!(l.es || '').trim()) problems.push(at + ': a line has no Spanish');
    if (!(l.ar || '').trim()) problems.push(at + ': a line has no Arabic');
    if (l.a) problems.push(at + ': lines must play from the embed, not from an audio file (' + l.a + ')');
    if (!(l.t >= sc.start) || !(l.e <= sc.end) || !(l.e > l.t)) {
      problems.push(at + ': line ' + JSON.stringify(l.es || '').slice(0, 30) + ' sits outside ' + sc.start + '-' + sc.end);
    }
  }
}

const sh = read('shadowing.js');
// a missing data file must never leave the home button without a handler:
// the screen has to exist even with nothing in it.
if (/if \(!DATA\.length && !SCENES\.length\) return;/.test(sh)) problems.push('shadowing.js must not vanish when its data is missing');
if (!/window\.Shadowing = \{/.test(sh)) problems.push('shadowing.js must always publish window.Shadowing');
if (!/حدّث الصفحة/.test(sh)) problems.push('an empty shadowing screen must offer a way to reload');
if (!/shadowing\.js\?v="\+Date\.now\(\)/.test(read('app.js'))) problems.push('the home card must retry the script instead of swallowing a dead tap');
if (!/window\.SCENES/.test(sh)) problems.push('shadowing.js must read window.SCENES');
if (!/sh-sc-link/.test(sh)) problems.push('the scene panel must fall back to a plain link');
if (!/watch \+ '&t=' \+ line\.t/.test(sh)) problems.push('a line must open the video at its own second when the embed cannot play');
if (!/playerVars:\s*\{[^}]*start: sc\.start[^}]*end: sc\.end/.test(sh)) problems.push('the player must be pinned to the scene range');

const html = read('index.html');
if (html.indexOf('scene-data.js') < 0) problems.push('index.html must load scene-data.js');
else if (html.indexOf('scene-data.js') > html.indexOf('shadowing.js')) problems.push('scene-data.js must load before shadowing.js');

if (problems.length) {
  console.log('SCENE FAIL');
  problems.forEach((p) => console.log(' - ' + p));
  process.exit(1);
}
console.log('scenes OK (' + scenes.length + ' scenes, ' + scenes.reduce((n, s) => n + s.lines.length, 0) + ' lines, embeds only)');
