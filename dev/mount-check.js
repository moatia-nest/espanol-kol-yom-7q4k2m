// Mount check: loads index.html + app.js in a real DOM and proves the app draws.
// Runs before any deploy step. Fails loudly if the bundle throws or the first
// screen is empty.
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('/tmp/mcheck/node_modules/jsdom');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', (e) => errors.push('jsdomError: ' + (e && e.message)));
vc.on('error', (m) => errors.push('console.error: ' + m));

const dom = new JSDOM(html, {
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  url: 'https://example.test/index.html',
  resources: undefined,
  virtualConsole: vc,
  beforeParse(win) {
    win.matchMedia = win.matchMedia || function () { return { matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }; };
    win.fetch = win.fetch || function () { return Promise.reject(new Error('offline')); };
    if (!win.indexedDB) win.indexedDB = { open() { return { onerror: null, onsuccess: null, onupgradeneeded: null, error: new Error('no idb') }; } };
  },
});

const wantListen = process.argv.includes('--expect-listen');
const wantSayIt = process.argv.includes('--expect-sayit');
if (wantListen && wantSayIt) {
  console.log('MOUNT PROBLEM: pass one --expect-* flag per run; the checks share one screen and step on each other');
  process.exit(1);
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const win = dom.window;
  const doc = win.document;
  await wait(200);
  // Eval the local scripts in the order index.html loads them, up to the app
  // bundle: the home screen depends on what comes before it, and a file the page
  // asks for but the repo does not have is a blank screen in production.
  const order = [...html.matchAll(/<script[^>]+src="\.\/([^"]+)"/g)].map((m) => m[1].replace(/\?.*$/, ''));
  const upto = order.indexOf('app.js');
  if (upto < 0) errors.push('index.html never loads app.js');
  for (const name of order.slice(0, upto < 0 ? order.length : upto + 1)) {
    const file = path.join(root, name);
    if (!fs.existsSync(file)) {
      errors.push('index.html loads ' + name + ' but it is not in the repo');
      continue;
    }
    try {
      win.eval(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      errors.push(name + ' threw on load: ' + (e && e.message));
    }
  }
  await wait(1200);
  const problems = [];
  if (errors.length) problems.push(...errors.slice(0, 4));
  const tabs = doc.querySelectorAll('.sp-tab');
  if (tabs.length !== 6) problems.push(`tabs: expected 6, found ${tabs.length}`);
  const chips = [...doc.querySelectorAll('button')].filter((b) => /^(A1|A2|B1|B2|C1|C2)/.test(b.textContent.trim()));
  // open levels are chips; the locked ones are one compact row that opens
  if (chips.length < 2) problems.push(`level chips: expected the open levels, found ${chips.length}`);
  const more = doc.querySelector('.lv-more');
  if (!more) problems.push('locked levels: no compact row to open them');
  else {
    more.click();
    await wait(120);
    const rows = doc.querySelectorAll('.lv-locked-row');
    if (rows.length < 4) problems.push(`locked levels: expected 4 rows after opening, found ${rows.length}`);
  }
  const cards = doc.querySelectorAll('.hp-card');
  if (cards.length < 2) problems.push(`home cards: expected at least 2, found ${cards.length}`);
  const bodyText = doc.body.textContent || '';
  if (bodyText.trim().length < 200) problems.push('home screen drew almost no text, the app did not mount');
  // the goal card must be readable arithmetic: its columns have to add up to the
  // number in the ring, or the same defect the labels just fixed comes back.
  const ar2n = (t) => Number(String(t).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[^0-9]/g, ''));
  const colNums = [...doc.querySelectorAll('.hp-col-n')].map((n) => ar2n(n.textContent));
  const ringB = doc.querySelector('.hp-ring-txt b');
  const ringTotal = ringB ? ar2n(String(ringB.textContent).split('من').pop()) : null;
  if (!colNums.length) problems.push('goal card: no columns under the ring');
  else if (ringTotal === null) problems.push('goal card: no ring total to check against');
  else if (colNums.reduce((a, b) => a + b, 0) !== ringTotal) {
    problems.push(`goal card: columns add to ${colNums.reduce((a, b) => a + b, 0)} but the ring says ${ringTotal} (${colNums.join(' + ')})`);
  }
  if (wantListen) {
    const card = [...cards].find((c) => c.textContent.includes('استماع'));
    if (!card) problems.push('listening card: not on the home screen');
    else {
      card.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
      await wait(600);
      const t = doc.body.textContent || '';
      if (!/سؤال\s*١\s*من\s*٣٠/.test(t)) problems.push('listening screen: question counter missing');
      const opts = doc.querySelectorAll('.cv-opt');
      if (opts.length !== 3) problems.push(`listening screen: expected 3 answers, found ${opts.length}`);
      if (!doc.querySelector('.cv-bubble .cv-bubble-ar')) problems.push('listening screen: the Arabic question is missing');
    }
  }
  if (wantSayIt) {
    const card = [...doc.querySelectorAll('.hp-card')].find((c) => c.textContent.includes('اتكلم بنفسك'));
    if (!card) problems.push('say-it card: not on the home screen');
    else {
      card.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
      await wait(600);
      const picks = [...doc.querySelectorAll('.cv-opt')];
      if (picks.length !== 12) problems.push(`say-it picker: expected 12 conversations, found ${picks.length}`);
      if (picks.length) {
        picks[0].dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
        await wait(600);
        const t = doc.body.textContent || '';
        if (!/جملة\s*١\s*من\s*٦/.test(t)) problems.push('say-it walk: step counter missing');
        const marks = [...doc.querySelectorAll('.cv-opt')].map((b) => b.textContent.trim());
        if (!marks.includes('قلتها زي كوريا') || !marks.includes('محتاج أعيد')) problems.push('say-it walk: the two self-mark buttons are missing');
        if (!doc.querySelector('.cv-bubble-ar')) problems.push('say-it walk: the Arabic intent is missing');
      }
    }
  }
  if (problems.length) {
    console.log('MOUNT PROBLEM: ' + problems.join(' | '));
    process.exit(1);
  }
  console.log(`mount OK (tabs ${tabs.length}, level chips ${chips.length} + locked row, home cards ${cards.length}${wantListen ? ', listening screen draws' : ''}${wantSayIt ? ', say-it screen draws' : ''})`);
})();
