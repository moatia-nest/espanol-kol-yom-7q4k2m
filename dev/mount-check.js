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
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const win = dom.window;
  const doc = win.document;
  await wait(200);
  try {
    win.eval(fs.readFileSync(path.join(root, 'app.js'), 'utf8'));
  } catch (e) {
    errors.push('app.js threw on load: ' + (e && e.message));
  }
  await wait(1200);
  const problems = [];
  if (errors.length) problems.push(...errors.slice(0, 4));
  const tabs = doc.querySelectorAll('.sp-tab');
  if (tabs.length !== 5) problems.push(`tabs: expected 5, found ${tabs.length}`);
  const chips = [...doc.querySelectorAll('button')].filter((b) => /^(A1|A2|B1|B2|C1|C2)/.test(b.textContent.trim()));
  if (chips.length < 6) problems.push(`level chips: expected 6, found ${chips.length}`);
  const cards = doc.querySelectorAll('.hp-card');
  if (cards.length < 2) problems.push(`home cards: expected at least 2, found ${cards.length}`);
  const bodyText = doc.body.textContent || '';
  if (bodyText.trim().length < 200) problems.push('home screen drew almost no text, the app did not mount');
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
  if (problems.length) {
    console.log('MOUNT PROBLEM: ' + problems.join(' | '));
    process.exit(1);
  }
  console.log(`mount OK (tabs ${tabs.length}, level chips ${chips.length}, home cards ${cards.length}${wantListen ? ', listening screen draws' : ''})`);
})();
