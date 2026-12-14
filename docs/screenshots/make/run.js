const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const reply = require('./mock.js');
const ROOT = process.argv[2], OUT = process.argv[3];
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, {'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/html'}); r.end(fs.readFileSync(f)); }).listen(8765);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, colorScheme: 'light' });
  const pg = await ctx.newPage();
  pg.on('pageerror', e => console.log('ERR', e.message));
  await pg.route('**/api/**', async rt => { const u = rt.request().url();
    if (u.includes('/api/ask')) { const body = JSON.parse(rt.request().postData()); return rt.fulfill({ status: 200, contentType: 'text/plain', body: reply(body.input) }); }
    return rt.fulfill({ status: 200, body: 'ok' }); });
  await pg.goto('http://localhost:8765/');
  await pg.evaluate(async () => {
    localStorage.setItem('ace_pw', 'x');
    const d = await new Promise(ok => { const r = indexedDB.open('ace-ts', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs'); r.onsuccess = () => ok(r.result); });
    const P = 'data/users/local/lists/'; const now = Date.now(); const day = 864e5;
    const dt = n => { const x = new Date(now + n * day); return x.toISOString().slice(0, 10); };
    const docs = {
      'classes/c1': { name: 'ECON 101: Microeconomics', term: 'Spring 2027', info: 'Prof. Rivera. Two midterms and a cumulative final, mostly multiple choice with a few graph questions.', color: 0, created: now - 9 * day, updated: now },
      'classes/c2': { name: 'BIO 210: Cell Biology', term: 'Spring 2027', info: '', color: 2, emoji: '🧬', created: now - 8 * day, updated: now - day },
      'classes/c3': { name: 'PSYCH 100', term: 'Spring 2027', info: '', color: 1, created: now - 7 * day, updated: now - 3 * day },
      'mats/m0': { classId: 'c1', name: 'ECON 101 Syllabus.pdf', kind: 'syllabus', text: 'Syllabus. Midterm 1 covers chapters 1-7.', part: 0, added: now - 9 * day, folder: '' },
      'mats/m1': { classId: 'c1', name: 'Lecture 3 - Supply and Demand.pdf', kind: 'material', text: 'Supply and demand... law of demand... shifts...', part: 0, added: now - 8 * day, folder: 'Lectures' },
      'mats/m2': { classId: 'c1', name: 'Lecture 4 - Elasticity.pdf', kind: 'material', text: 'Elasticity midpoint method...', part: 0, added: now - 7 * day, folder: 'Lectures' },
      'mats/m3': { classId: 'c1', name: 'Chapter 7 - Consumer and Producer Surplus.pdf', kind: 'material', text: 'Consumer surplus...', part: 0, added: now - 6 * day, folder: 'Readings' },
      'mats/m4': { classId: 'c1', name: 'Fall 2025 Midterm 1.pdf', kind: 'example', text: 'Old exam questions...', part: 0, added: now - 5 * day, folder: '' },
      'mats/b1': { classId: 'c2', name: 'Lecture 1.pdf', kind: 'material', text: 'cells', part: 0, added: now - 5 * day },
      'sets/s1': { classId: 'c1', name: 'Midterm 1', type: 'Midterm', date: dt(5), info: 'Chapters 1-7, 40 multiple choice, 75 minutes', include: ['m1', 'm2', 'm3', 'm4'], created: now - 8 * day, updated: now, guide: null, gState: { closed: [], known: [] } },
      'sets/s2': { classId: 'c1', name: 'Midterm 2', type: 'Midterm', date: dt(33), info: 'Chapters 8-13', include: [], created: now - 8 * day, updated: now, guide: null, gState: { closed: [], known: [] } },
      'sets/s3': { classId: 'c1', name: 'Final Exam', type: 'Final', date: dt(70), info: 'Cumulative', include: [], created: now - 8 * day, updated: now, guide: null, gState: { closed: [], known: [] } },
      'sets/s4': { classId: 'c2', name: 'Quiz 2', type: 'Quiz', date: dt(2), info: '', include: [], created: now - 8 * day, updated: now, guide: null, gState: { closed: [], known: [] } },
    };
    await new Promise(ok => { const t = d.transaction('docs', 'readwrite'); for (const [k, v] of Object.entries(docs)) t.objectStore('docs').put(v, P + k); t.oncomplete = ok; });
  });
  await pg.reload(); await pg.waitForTimeout(2500);
  const shot = async (n, sc) => { if (sc) await pg.evaluate(()=>{const m=document.querySelector('main')||document.querySelector('#setView');window.scrollTo(0,m.getBoundingClientRect().top+scrollY-16)}); await pg.waitForTimeout(700); await pg.screenshot({ path: path.join(OUT, n + '.png') }); console.log('shot', n); };
  await shot('01-home');
  await pg.click('.ccard[data-c="c1"]'); await pg.waitForTimeout(500);
  await shot('02-class');
  await pg.click('#cTestList [data-open="s1"]'); await pg.waitForTimeout(500);
  await pg.click('#sTabs button[data-tab="guide"]');
  await pg.click('#genGuide'); await pg.waitForTimeout(2500);
  await pg.evaluate(() => { const ds = document.querySelectorAll('#groups details'); ds[0] && (ds[0].open = true); });
  await shot('03-study-guide', 1);
  await pg.click('#gView button[data-v="map"]'); await pg.waitForTimeout(1200);
  await pg.click('#mFit').catch(() => {});
  await shot('04-mind-map', 1);
  await pg.click('#gView button[data-v="list"]');
  await pg.click('#sTabs button[data-tab="tests"]');
  await pg.selectOption('#tCount', '5');
  await pg.click('#genTest'); await pg.waitForTimeout(2500);
  await pg.locator('.opt', { hasNotText: 'shifts right' }).first().click(); await pg.waitForTimeout(600);
  await shot('05-test-explanations', 1);
  await pg.click('text=Give me an easy way to remember it'); await pg.waitForTimeout(1500);
  await pg.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await shot('06-ask-about-question');
  await pg.click('#quit').catch(()=>{});
  await pg.click('#sTabs button[data-tab="cards"]'); await pg.click('#fcGen'); await pg.waitForTimeout(2500);
  await shot('07-flashcards', 1);
  await pg.click('text=Give me an easy way to remember it'); await pg.waitForTimeout(1500);
  await pg.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await shot('06-ask-about-question');
  await pg.click('#quit').catch(()=>{});
  await pg.click('#sTabs button[data-tab="cards"]'); await pg.click('#fcGen'); await pg.waitForTimeout(2500);
  await shot('07-flashcards', 1);
  await b.close(); srv.close();
})();
