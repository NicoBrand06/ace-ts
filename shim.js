// Ace.TS on its own site: stands in for the Claude-hosted features.
// sample -> /api/ask (Claude via the server), db -> IndexedDB in this browser, user -> one local user.
window.ACE_SITE = true;
(() => {
  const pw = () => { try { return localStorage.getItem('ace_pw') || ''; } catch { return ''; } };

  // ---------- password gate ----------
  let gate = null;
  function askPassword(msg) {
    if (gate) return gate;
    gate = new Promise(resolve => {
      const o = document.createElement('div');
      o.className = 'overlay';
      o.innerHTML = `<form class="card" style="max-width:420px;width:100%"><h3>Ace.TS password</h3>
<p class="muted small" id="pwMsg"></p><label for="pwIn">Password</label><input id="pwIn" type="password" autocomplete="current-password" required>
<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="pri sm">Unlock</button></div></form>`;
      document.body.appendChild(o);
      o.querySelector('#pwMsg').textContent = msg || 'Enter the password you set for this site.';
      const inp = o.querySelector('#pwIn'); inp.focus();
      o.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault();
        const r = await fetch('/api/check', { method: 'POST', headers: { 'x-ace-key': inp.value } });
        if (r.ok) { try { localStorage.setItem('ace_pw', inp.value); } catch {} o.remove(); gate = null; resolve(); }
        else o.querySelector('#pwMsg').textContent = r.status === 401 ? 'That password is wrong.' : 'The server is not set up yet (' + (await r.text()) + ').';
      });
    });
    return gate;
  }
  async function api(path, body) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-ace-key': pw() }, body: JSON.stringify(body) });
      if (r.status === 401 && !r.headers.get('x-canvas-error')) { await askPassword(pw() ? 'That password is wrong.' : null); continue; }
      return r;
    }
    throw new Error('Not unlocked');
  }
  window.aceApi = api;

  // ---------- sample (ask Claude) ----------
  const toB64 = blob => new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1]); fr.onerror = no; fr.readAsDataURL(blob); });
  async function sample(input, opts = {}) {
    const images = opts.images ? await Promise.all(opts.images.map(toB64)) : [];
    const r = await api('/api/ask', { input, modelTier: opts.modelTier || 'default', images });
    if (!r.ok) { const m = await r.text(); throw { code: r.status === 429 ? 'rate_limited' : 'error', message: m || ('Server error ' + r.status) }; }
    const rd = r.body.getReader(); const dec = new TextDecoder(); let text = '';
    for (;;) { const { done, value } = await rd.read(); if (done) break; const delta = dec.decode(value, { stream: true }); text += delta; opts.onText && opts.onText({ text, delta }); }
    const ei = text.indexOf('[[ACE_ERROR]]');
    if (ei >= 0) throw { code: 'error', message: 'Claude could not answer: ' + text.slice(ei + 13).trim() };
    if (!text) throw { code: 'error', message: 'Claude returned nothing. Check the AI setup on Vercel.' };
    return { text, truncated: false };
  }
  sample.limits = async () => ({ images: true });
  sample.json = async (input, opts) => { const r = await sample(input, opts); return JSON.parse(r.text.slice(r.text.indexOf('{'), r.text.lastIndexOf('}') + 1)); };

  // ---------- db (IndexedDB) ----------
  let dbp = null;
  const idb = () => dbp || (dbp = new Promise((ok, no) => {
    const r = indexedDB.open('ace-ts', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('docs');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  }));
  const tx = async (mode, fn) => { const d = await idb(); return new Promise((ok, no) => { const t = d.transaction('docs', mode); const st = t.objectStore('docs'); let out; Promise.resolve(fn(st)).then(v => out = v); t.oncomplete = () => ok(out); t.onerror = () => no(t.error); }); };
  const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const db = {
    collection: path => ({
      get: () => tx('readonly', async st => {
        const range = IDBKeyRange.bound(path + '/', path + '/￿');
        const [keys, vals] = await Promise.all([req(st.getAllKeys(range)), req(st.getAll(range))]);
        return { docs: keys.map((k, i) => ({ id: k.slice(path.length + 1), exists: true, data: () => vals[i] })), metadata: { fromCache: false } };
      }),
      doc: id => ({
        set: data => tx('readwrite', st => req(st.put(JSON.parse(JSON.stringify(data)), path + '/' + id))),
        delete: () => tx('readwrite', st => req(st.delete(path + '/' + id))),
      }),
    }),
  };
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}

  // ---------- backup / restore ----------
  async function backup() {
    const all = await tx('readonly', async st => { const [k, v] = await Promise.all([req(st.getAllKeys()), req(st.getAll())]); return k.map((key, i) => [key, v[i]]).filter(([key]) => !String(key).startsWith('blob/')); });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'ace-ts', v: 1, docs: all })], { type: 'application/json' }));
    a.download = 'ace-ts-backup-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
  }
  async function restore(file) {
    const o = JSON.parse(await file.text());
    if (o.app !== 'ace-ts') throw new Error('Not an Ace.TS backup');
    await tx('readwrite', st => Promise.all(o.docs.map(([k, v]) => req(st.put(v, k)))));
    location.reload();
  }
  window.addEventListener('DOMContentLoaded', () => {
    const n = document.querySelector('#hdrR') || document.querySelector('header.top .brand');
    if (!n) return;
    const row = document.createElement('div');
    row.className = 'row'; row.style.gap = '8px'; row.style.margin = '0'; row.style.maxWidth = 'none';
    row.innerHTML = '<button class="sm" id="bkB" data-tip="Downloads a file with all your classes, tests, notes and progress. Keep it safe, or use it to move to another browser or computer. (Marked-up PDFs aren\'t included.)" style="background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.25)">Back up</button><button class="sm" id="bkR" data-tip="Loads a backup file you saved earlier. It adds everything from the file back into this browser, then reloads the page." style="background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.25)">Restore</button><input type="file" id="bkF" accept=".json" hidden>';
    n.appendChild(row);
    row.querySelector('#bkB').onclick = backup;
    row.querySelector('#bkR').onclick = () => row.querySelector('#bkF').click();
    row.querySelector('#bkF').onchange = e => e.target.files[0] && restore(e.target.files[0]).catch(err => alert(err.message));
  });

  // ---------- assets (PDFs for notes, kept in this browser) ----------
  const assets = {
    upload: async blob => { const id = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); await tx('readwrite', st => req(st.put(blob, 'blob/' + id))); return { id, url: URL.createObjectURL(blob), sizeBytes: blob.size, contentType: blob.type }; },
    blob: id => tx('readonly', st => req(st.get('blob/' + id))),
    delete: id => tx('readwrite', st => req(st.delete('blob/' + id))),
  };
  // ---------- dictation (the browser's own speech recognition, where it exists) ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const dictation = SR ? (() => {
    let r = null, keep = false; const fin = [], st = [];
    const emit = (a, v) => a.forEach(f => { try { f(v); } catch (e) { console.error(e); } });
    return {
      onFinal: f => fin.push(f),
      onState: f => st.push(f),
      start: async () => {
        if (r) return;
        r = new SR(); r.continuous = true; r.interimResults = false; r.lang = navigator.language || 'en-US'; keep = true;
        r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) emit(fin, { text: e.results[i][0].transcript }); };
        r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') keep = false; };
        r.onend = () => { if (keep) { try { r.start(); return; } catch {} } r = null; emit(st, { state: 'idle' }); };
        r.start(); emit(st, { state: 'listening' });
      },
      stop: async () => { keep = false; if (r) r.stop(); },
    };
  })() : null;

  const ns = { sample, db, assets, user: { id: async () => 'local' }, ...(dictation ? { dictation } : {}) };
  window.claude = { use: async name => ns[name] || null };

  // ---------- Canvas import (real API, the student's own token) ----------
  window.aceCanvasPanel = (slot, app) => {
    const ls = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
    const el = document.createElement('details');
    el.className = 'card'; el.style.marginTop = '18px';
    el.innerHTML = `<summary class="ui" style="cursor:pointer"><h3 style="display:inline">Import from Canvas</h3> <span class="muted small">pull slides and files straight from a course</span></summary>
<div class="grid2" style="margin-top:12px">
<div><label for="cvBase">Your Canvas address</label><input id="cvBase" placeholder="https://yourschool.instructure.com"></div>
<div><label for="cvTok">Canvas access token</label><input id="cvTok" type="password" placeholder="Paste once, it stays in this browser"></div>
</div>
<p class="muted small">Make a token in Canvas: <b>Account</b> → <b>Settings</b> → <b>+ New access token</b>. It's kept only in this browser and only sent to your Canvas through this site's server.</p>
<div class="row"><button class="sm pri" id="cvLoad">Load my courses</button><select id="cvCourse" class="hidden" style="flex:1 1 240px;width:auto"></select></div>
<div class="status" id="cvStat" aria-live="polite"></div>
<div id="cvItems"></div>`;
    slot.appendChild(el);
    const $ = s => el.querySelector(s);
    $('#cvBase').value = ls('ace_cv_base'); $('#cvTok').value = ls('ace_cv_tok');
    const stat = (t, bad) => { $('#cvStat').textContent = t; $('#cvStat').classList.toggle('err', !!bad); };
    const conf = () => { const base = $('#cvBase').value.trim().replace(/\/+$/, ''); const token = $('#cvTok').value.trim(); try { localStorage.setItem('ace_cv_base', base); localStorage.setItem('ace_cv_tok', token); } catch {} return { base, token }; };
    async function cv(path) {
      const out = [];
      for (let p = 1; p < 30; p++) {
        const r = await api('/api/canvas', { ...conf(), path: path + (path.includes('?') ? '&' : '?') + 'per_page=100&page=' + p });
        if (!r.ok) throw new Error(await r.text());
        const j = await r.json();
        if (!Array.isArray(j)) return j;
        out.push(...j);
        if (r.headers.get('x-canvas-next') !== '1') break;
      }
      return out;
    }
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let items = [], cid = null;
    $('#cvLoad').onclick = async () => {
      stat('Loading courses…');
      try {
        const cs = (await cv('courses?enrollment_state=active')).filter(c => c.name);
        if (!cs.length) return stat('No active courses found for this token.', true);
        $('#cvCourse').innerHTML = '<option value="">Pick a course…</option>' + cs.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
        $('#cvCourse').classList.remove('hidden'); stat('');
      } catch (e) { stat(e.message, true); }
    };
    $('#cvCourse').onchange = async () => {
      cid = $('#cvCourse').value; $('#cvItems').innerHTML = ''; if (!cid) return;
      stat('Finding files…');
      let mods = [], files = [];
      try { mods = await cv(`courses/${cid}/modules?include[]=items`); } catch {}
      try { files = await cv(`courses/${cid}/files`); } catch {}
      items = []; const seen = new Set();
      for (const m of mods) for (const x of m.items || []) {
        if (x.type === 'File') { seen.add(x.content_id); items.push({ g: m.name, k: 'file', id: x.content_id, n: x.title }); }
        else if (x.type === 'Page') items.push({ g: m.name, k: 'page', u: x.page_url, n: x.title });
      }
      for (const f of files) if (!seen.has(f.id)) items.push({ g: 'Other course files', k: 'file', id: f.id, n: f.display_name });
      if (!items.length) return stat('Nothing in this course is visible to you through Canvas.', true);
      stat('');
      const gs = [...new Set(items.map(x => x.g))];
      $('#cvItems').innerHTML = `<div class="row" style="margin:10px 0"><button class="sm" id="cvAll">Select all</button><button class="sm" id="cvNone">Select none</button><button class="sm pri" id="cvGo">Import selected</button></div>` +
        gs.map((g, gi) => `<div class="kh"><label><input type="checkbox" data-gi="${gi}"> ${esc(g)}</label></div>` + items.map((x, i) => x.g === g ? `<label class="inc"><input type="checkbox" data-i="${i}" data-g="${gi}"><span class="nm">${esc(x.n)}</span>${x.k === 'page' ? '<span class="muted small">page</span>' : ''}</label>` : '').join('')).join('');
      $('#cvAll').onclick = () => el.querySelectorAll('#cvItems input').forEach(c => c.checked = true);
      $('#cvNone').onclick = () => el.querySelectorAll('#cvItems input').forEach(c => c.checked = false);
      el.querySelectorAll('input[data-gi]').forEach(c => c.onchange = () => el.querySelectorAll(`input[data-g="${c.dataset.gi}"]`).forEach(b => b.checked = c.checked));
      $('#cvGo').onclick = importSel;
    };
    async function importSel() {
      const sel = [...el.querySelectorAll('input[data-i]:checked')].map(b => items[+b.dataset.i]);
      if (!sel.length) return stat('Tick something first.', true);
      let k = 0;
      for (const x of sel) {
        k++; stat(`Importing ${k} of ${sel.length}: ${x.n}`);
        try {
          if (x.k === 'file') {
            const f = await cv(`courses/${cid}/files/${x.id}`);
            const r = await api('/api/canvas', { ...conf(), download: f.url });
            if (!r.ok) throw new Error(await r.text());
            const blob = await r.blob();
            await app.addFiles([new File([blob], f.display_name || x.n, { type: f['content-type'] || blob.type })]);
          } else {
            const p = await cv(`courses/${cid}/pages/${x.u}`);
            const t = new DOMParser().parseFromString(p.body || '', 'text/html').body.textContent;
            await app.addText(p.title || x.n, t);
          }
        } catch (e) { stat(`Could not import ${x.n}: ${e.message}`, true); await new Promise(r => setTimeout(r, 1500)); }
      }
      stat(`Imported ${sel.length} item${sel.length === 1 ? '' : 's'}.`);
    }
  };
})();
