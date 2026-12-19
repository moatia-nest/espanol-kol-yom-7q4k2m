// Verb table gate: shape, spelling, and agreement with the ten cards already live.
const fs = require('fs');
const path = require('path');
const root = path.dirname(__dirname);
const problems = [];

const sandbox = {};
new Function('window', fs.readFileSync(path.join(root, 'verbtable-data.js'), 'utf8'))(sandbox);
const VT = sandbox.VT || [];
const PERSONS = ['yo', 'tú', 'él', 'nosotros', 'vosotros', 'ellos'];
const OK = /^[a-záéíóúñü]+$/;

if (VT.length !== 100) problems.push(`verbs: expected 100, found ${VT.length}`);
const seen = new Set();
for (const v of VT) {
  if (seen.has(v.inf)) problems.push(`duplicate verb: ${v.inf}`);
  seen.add(v.inf);
  if (!v.ar || !v.ar.trim()) problems.push(`${v.inf}: no Arabic gloss`);
  for (const t of ['p', 'i', 'f']) {
    const row = v[t];
    if (!row) { problems.push(`${v.inf}: missing tense ${t}`); continue; }
    for (const p of PERSONS) {
      const f = row[p];
      if (!f) problems.push(`${v.inf} ${t} ${p}: empty`);
      else if (!OK.test(f)) problems.push(`${v.inf} ${t} ${p}: not a single word: ${f}`);
    }
    const forms = PERSONS.map(p => row[p]);
    if (new Set(forms).size !== forms.length && v.inf !== 'ser' && v.inf !== 'ir') {
      problems.push(`${v.inf} ${t}: repeated form across persons`);
    }
  }
}

// the ten verbs already in the app must keep the same present forms
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const m = app.match(/CJ=\[(.*?)\];/s);
if (!m) problems.push('app.js: CJ array not found');
else {
  const cards = [...m[1].matchAll(/inf:"([^"]+)",pron:"([^"]+)",form:"([^"]+)"/g)];
  const byVerb = {};
  for (const c of cards) {
    byVerb[c[1]] = byVerb[c[1]] || {};
    byVerb[c[1]][c[2]] = c[3];
  }
  for (const inf of Object.keys(byVerb)) {
    const row = VT.find(v => v.inf === inf);
    if (!row) { problems.push(`existing verb missing from the table: ${inf}`); continue; }
    for (const p of PERSONS) {
      if (byVerb[inf][p] && row.p[p] !== byVerb[inf][p]) {
        problems.push(`${inf} ${p}: table says ${row.p[p]}, app card says ${byVerb[inf][p]}`);
      }
    }
  }
}

if (problems.length) {
  console.log(`verbs FAIL (${problems.length})`);
  problems.slice(0, 20).forEach(p => console.log('  -', p));
  process.exit(1);
}
console.log(`verbs OK (${VT.length} verbs, 18 forms each)`);
