// Ace.dat on its own site: stands in for the Claude-hosted features.
// sample -> /api/ask (Claude via the server), db -> IndexedDB in this browser, synced to the user's
// Ace.dat account (Vercel Blob) so it follows them to every device, assets -> IndexedDB + account files.
window.ACE_SITE = true;
(() => {
  const ls = {
    get: k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
    set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} },
  };
  let session = (() => { try { return JSON.parse(ls.get('ace_session') || 'null'); } catch { return null; } })();
  let localOnly = false; // true only while the server has no cloud store set up yet
  const escH = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const onReady = fn => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn();

  // ---------- sign in / create account ----------
  let gate = null;
  function signIn(msg) {
    if (gate) return gate;
    gate = new Promise(resolve => onReady(async () => {
      // No cloud store yet? Keep working in this browser like before.
      if (!session) {
        try { const probe = await fetch('/api/account', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); if (probe.status === 503) { localOnly = true; gate = null; return resolve(); } } catch {}
      }
      const o = document.createElement('div');
      o.className = 'overlay acctGate';
      let mode = ls.get('ace_known') ? 'in' : 'up';
      o.innerHTML = `<form class="card" style="max-width:420px;width:100%">
<h3 style="margin:0 0 4px">Ace<span style="color:var(--logo,#ff6a3d)">.ly</span></h3>
<div class="seg fcseg" style="margin:10px 0 12px"><button type="button" data-m="in">Sign in</button><button type="button" data-m="up">Create account</button></div>
<p class="small" id="acMsg" style="min-height:1em"></p>
<div id="acNameBox" class="hidden"><label for="acN">Your first name</label><input id="acN" autocomplete="given-name" maxlength="30" placeholder="So Ace.dat can say hi"><div style="height:8px"></div></div>
<label for="acU">Username</label><input id="acU" autocomplete="username" autocapitalize="none" spellcheck="false" required>
<div style="height:8px"></div><label for="acP">Password</label><input id="acP" type="password" required>
<div class="row" style="justify-content:flex-end;margin-top:14px"><button class="pri sm" id="acGo">Sign in</button></div>
<p class="muted small" style="margin:10px 0 0">Your classes, tests and notes save to your account, so they're on every device you sign in on.</p></form>`;
      document.body.appendChild(o);
      const $ = s => o.querySelector(s);
      const say = (t, bad) => { $('#acMsg').textContent = t || ''; $('#acMsg').className = 'small ' + (bad ? 'err' : 'muted'); };
      const setMode = m => {
        mode = m;
        o.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === m));
        $('#acGo').textContent = m === 'up' ? 'Create account' : 'Sign in';
        $('#acNameBox').classList.toggle('hidden', m !== 'up');
        $('#acP').autocomplete = m === 'up' ? 'new-password' : 'current-password';
      };
      o.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { setMode(b.dataset.m); say(''); });
      setMode(mode); say(msg || (mode === 'up' ? 'Pick any username and password. It can be simple.' : ''));
      $('#acU').focus();
      o.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault(); $('#acGo').disabled = true; say('One sec…');
        try {
          const r = await fetch('/api/account', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: mode === 'up' ? 'signup' : 'login', username: $('#acU').value, password: $('#acP').value, code: ls.get('ace_pw') || '' }) });
          const j = await r.json().catch(() => ({}));
          if (r.status === 503) { localOnly = true; o.remove(); gate = null; return resolve(); }
          if (!r.ok) { say(j.error || 'Something went wrong (' + r.status + ').', true); return; }
          if (mode === 'up' && $('#acN').value.trim()) ls.set('ace_new_name', $('#acN').value.trim());
          session = { user: j.user, token: j.token }; ls.set('ace_session', JSON.stringify(session)); ls.set('ace_known', '1');
          o.remove(); gate = null; resolve();
        } catch (err) { say('Couldn\'t reach the server. Check your internet and try again.', true); }
        finally { $('#acGo').disabled = false; }
      });
    }));
    return gate;
  }

  // Old site-password prompt, used only while cloud saving isn't set up.
  let pwGate = null;
  function askPassword(msg) {
    if (pwGate) return pwGate;
    pwGate = new Promise(resolve => {
      const o = document.createElement('div');
      o.className = 'overlay';
      o.innerHTML = `<form class="card" style="max-width:420px;width:100%"><h3>Ace.dat password</h3>
<p class="muted small" id="pwMsg"></p><label for="pwIn">Password</label><input id="pwIn" type="password" autocomplete="current-password" required>
<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="pri sm">Unlock</button></div></form>`;
      document.body.appendChild(o);
      o.querySelector('#pwMsg').textContent = msg || 'Enter the password you set for this site.';
      const inp = o.querySelector('#pwIn'); inp.focus();
      o.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault();
        const r = await fetch('/api/check', { method: 'POST', headers: { 'x-ace-key': inp.value } });
        if (r.ok) { ls.set('ace_pw', inp.value); o.remove(); pwGate = null; resolve(); }
        else o.querySelector('#pwMsg').textContent = r.status === 401 ? 'That password is wrong.' : 'The server is not set up yet (' + (await r.text()) + ').';
      });
    });
    return pwGate;
  }

  // raw: send bytes instead of JSON ({ type, etag })
  async function api(path, body, raw) {
    for (let i = 0; i < 5; i++) {
      if (!session && !localOnly) await signIn();
      const h = localOnly ? { 'x-ace-key': ls.get('ace_pw') } : { 'x-ace-session': session.token };
      let b = body;
      if (raw) { h['content-type'] = raw.type || 'application/octet-stream'; if (raw.etag != null) h['x-etag'] = raw.etag; if (raw.have) h['x-have'] = raw.have; }
      else { h['content-type'] = 'application/json'; b = JSON.stringify(body); }
      const r = await fetch(path, { method: 'POST', headers: h, body: b });
      if (r.status === 401 && !r.headers.get('x-canvas-error')) {
        if (localOnly) { await askPassword(ls.get('ace_pw') ? 'That password is wrong.' : null); continue; }
        session = null; ls.set('ace_session', ''); await signIn('Please sign in again.'); continue;
      }
      return r;
    }
    throw new Error('Not signed in');
  }
  window.aceApi = api;
  // ---------- sharing (study guides, flashcards, practice tests) ----------
  window.aceShare = {
    create: async data => { const r = await api('/api/share', data); if (!r.ok) throw new Error((await r.text()) || 'Could not make a link'); return (await r.json()).id; },
    get: async id => { const r = await fetch('/api/share?id=' + encodeURIComponent(id)); if (!r.ok) throw new Error((await r.text()) || 'Could not open that link'); return r.json(); },
  };

  // ---------- sample (ask Claude) ----------
  const toB64 = blob => new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1]); fr.onerror = no; fr.readAsDataURL(blob); });
  async function sample(input, opts = {}) {
    const images = opts.images ? await Promise.all(opts.images.map(toB64)) : [];
    const r = await api('/api/ask', { input, modelTier: opts.modelTier || 'default', images });
    if (r.ok) ready.then(() => bumpStats(st => { st.ai = (st.ai || 0) + 1; })).catch(() => {});
    if (!r.ok) { const m = await r.text(); throw { code: r.status === 429 && !m ? 'rate_limited' : 'error', message: m || ('Server error ' + r.status) }; }
    const rd = r.body.getReader(); const dec = new TextDecoder(); let text = '';
    for (;;) { const { done, value } = await rd.read(); if (done) break; const delta = dec.decode(value, { stream: true }); text += delta; opts.onText && opts.onText({ text, delta }); }
    const ei = text.indexOf('[[ACE_ERROR]]');
    if (ei >= 0) throw { code: 'error', message: 'Claude could not answer: ' + text.slice(ei + 13).trim() };
    if (!text) throw { code: 'error', message: 'Claude returned nothing. Check the AI setup on Vercel.' };
    return { text, truncated: false };
  }
  sample.limits = async () => ({ images: true });
  sample.json = async (input, opts) => { const r = await sample(input, opts); return JSON.parse(r.text.slice(r.text.indexOf('{'), r.text.lastIndexOf('}') + 1)); };

  // ---------- local store (IndexedDB) ----------
  let dbp = null;
  const idb = () => dbp || (dbp = new Promise((ok, no) => {
    const r = indexedDB.open('ace-ts', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('docs');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  }));
  const tx = async (mode, fn) => { const d = await idb(); return new Promise((ok, no) => { const t = d.transaction('docs', mode); const st = t.objectStore('docs'); let out; Promise.resolve(fn(st)).then(v => out = v); t.oncomplete = () => ok(out); t.onerror = () => no(t.error); }); };
  const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const isDoc = k => !String(k).startsWith('blob/') && !String(k).startsWith('meta/');
  const allEntries = () => tx('readonly', async st => { const [k, v] = await Promise.all([req(st.getAllKeys()), req(st.getAll())]); return k.map((key, i) => [key, v[i]]); });
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}

  // ---------- sync with the account ----------
  // mt[key] = when this browser last changed that doc (a delete is a change with no doc). Newer side wins per doc.
  let mt = {}, etag = ls.get('ace_etag'), dirty = ls.get('ace_dirty') === '1', pushT = null, lastPush = 0, pushing = null, lastPull = 0, offline = false;
  const PART = 3.5e6; let lastSize = 0, lastErr = '', remoteSize = -1, seenBuild = '';
  const PUSH_EVERY = 120000; // at most one upload every 2 minutes (big files only go up when they change, so each upload is small) while editing (free plan: 2,000 uploads a month)
  const saveMeta = () => tx('readwrite', st => req(st.put(mt, 'meta/mt')));
  const gz = async str => new Uint8Array(await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  async function sendBuf(op, buf, extra) { // op=save / op=bigput, in parts when too big
    if (buf.length <= PART) return api(`/api/sync?op=${op}${extra.q || ''}`, buf, extra.raw || {});
    const pid = Date.now().toString(36) + Math.random().toString(36).slice(2, 7), n = Math.ceil(buf.length / PART);
    for (let i = 0; i < n; i++) {
      const pr = await api(`/api/sync?op=part&id=${pid}&i=${i}`, buf.subarray(i * PART, (i + 1) * PART), {});
      if (!pr.ok) throw new Error('Sync part failed: ' + (await pr.text()));
    }
    return api(`/api/sync?op=${op}${extra.q || ''}&pid=${pid}&n=${n}`, new Uint8Array(0), extra.raw || {});
  }
  async function getBuf(url, r) { // r = first response; 206 means "ask for the parts"
    if (r.status !== 206) return new Uint8Array(await r.arrayBuffer());
    const n = +r.headers.get('x-parts'), bufs = [];
    for (let i = 0; i < n; i++) {
      const pr = await api(url + '&i=' + i, undefined, {});
      if (!pr.ok) throw new Error('Download part failed: ' + (await pr.text()));
      if (r.headers.get('x-etag') && pr.headers.get('x-etag') !== r.headers.get('x-etag')) throw new Error('changed mid-download');
      bufs.push(new Uint8Array(await pr.arrayBuffer()));
    }
    const buf = new Uint8Array(bufs.reduce((a, b) => a + b.length, 0)); let o = 0;
    for (const b of bufs) { buf.set(b, o); o += b.length; }
    return buf;
  }
  // Big docs (long lecture files etc.) live in their own file and only travel when they change.
  const BIG = 40000;
  let bigMeta = null; // key -> id of the copy already in the account
  const loadBig = async () => bigMeta || (bigMeta = (await tx('readonly', st => req(st.get('meta/big')))) || {});
  const saveBig = () => tx('readwrite', st => req(st.put(bigMeta, 'meta/big')));
  const hk = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const gunz = async buf => new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  function setDirty(v) { dirty = v; ls.set('ace_dirty', v ? '1' : ''); status(); }
  let gen = 0;
  function mark(key) { mt[key] = Date.now(); gen++; saveMeta(); setDirty(true); schedule(); }
  function schedule(soon) {
    if (localOnly || !session) return;
    if (soon) { clearTimeout(pushT); pushT = null; push(); return; }
    if (pushT) return;
    pushT = setTimeout(() => { pushT = null; push(); }, Math.max(20000, PUSH_EVERY * Math.max(1, Math.ceil(lastSize / PART)) - (Date.now() - lastPush)));
  }
  async function merge(remote) {
    const rmt = remote.mt || {}, rdocs = remote.docs || {};
    const local = new Set((await allEntries()).map(([k]) => k).filter(isDoc));
    await loadBig();
    const need = Object.keys(rdocs).filter(k => rdocs[k] && rdocs[k].__big && ((rmt[k] || 1) > (mt[k] || 0) || (!mt[k] && !local.has(k))));
    for (const k of need) { // fetch only the big docs that are newer than ours
      const id = rdocs[k].__big, url = '/api/sync?op=bigget&id=' + id;
      const r = await api(url, undefined, {});
      if (!r.ok) throw new Error('Download failed: ' + (await r.text()));
      rdocs[k] = JSON.parse(await gunz(await getBuf(url, r))); bigMeta[k] = id;
    }
    const skip = new Set(Object.keys(rdocs).filter(k => rdocs[k] && rdocs[k].__big)); // not newer: keep ours
    if (need.length) await saveBig();
    let changed = false;
    await tx('readwrite', st => {
      for (const k of new Set([...Object.keys(rdocs), ...Object.keys(rmt)])) {
        if (skip.has(k)) continue;
        const rt = rmt[k] || 1, lt = mt[k] || 0;
        if (rt > lt || (!lt && !local.has(k))) {
          if (k in rdocs) st.put(rdocs[k], k); else if (local.has(k)) st.delete(k); else continue;
          mt[k] = rt; changed = true;
        }
      }
    });
    await saveMeta();
    return changed;
  }
  async function pull(force) {
    const r = await api('/api/sync?op=load', undefined, { have: force ? '' : (etag || '') });
    lastPull = Date.now();
    const build = r.headers.get('x-build');
    if (build) { if (!seenBuild) seenBuild = build; else if (build !== seenBuild) showReload('A new version of Ace.dat is out'); }
    if (r.status === 204) { remoteSize = 0; return false; }
    if (!r.ok) throw new Error((await r.text()) || 'Sync failed');
    if (r.headers.get('x-same')) return false; // nothing new: no download
    const buf = await getBuf('/api/sync?op=load', r);
    remoteSize = buf.length;
    const changed = await merge(JSON.parse(await gunz(buf)));
    etag = r.headers.get('x-etag') || ''; ls.set('ace_etag', etag);
    return changed;
  }
  function push() {
    if (pushing || localOnly || !session) return pushing;
    pushing = (async () => {
      try {
        for (let i = 0; i < 3; i++) {
          const g0 = gen;
          const docs = {};
          await loadBig();
          for (const [k, v] of await allEntries()) {
            if (!isDoc(k)) continue;
            const js = JSON.stringify(v);
            if (js.length < BIG) { docs[k] = v; continue; }
            const id = hk(k) + '-' + (mt[k] || 0).toString(36);
            if (bigMeta[k] !== id) { // changed since it was last uploaded
              const br = await sendBuf('bigput', await gz(js), { q: `&id=${id}` + (bigMeta[k] ? '&old=' + bigMeta[k] : '') });
              if (!br.ok) throw new Error('Upload failed: ' + (await br.text()));
              bigMeta[k] = id; await saveBig();
            }
            docs[k] = { __big: id };
          }
          const data = await gz(JSON.stringify({ v: 2, docs, mt }));
          const r = await sendBuf('save', data, { raw: { etag } });
          lastSize = data.length;
          if (r.status === 409) { await pull(true); continue; } // our copy of the version tag is stale: fetch it fresh
          if (!r.ok) throw new Error((await r.text()) || ('HTTP ' + r.status));
          etag = (await r.json()).etag || ''; ls.set('ace_etag', etag); lastPush = Date.now(); offline = false; lastErr = ''; ls.set('ace_synced', String(lastPush));
          setDirty(gen !== g0);
          if (dirty) schedule();
          return true;
        }
        throw new Error('version check kept failing (409) after 3 tries');
      } catch (e) { console.error('sync', e); offline = true; lastErr = String(e.message || e).slice(0, 160); status(); clearTimeout(pushT); pushT = setTimeout(() => { pushT = null; push(); }, 60000); }
      finally { pushing = null; }
      return false;
    })();
    return pushing;
  }
  function status() {
    const n = document.querySelector('#saveNote'); if (!n) return;
    n.style.color = '';
    if (localOnly) { n.textContent = 'Saved in this browser'; return; }
    if (!session) return;
    n.textContent = offline ? 'Not synced · saved here' : dirty ? 'Saved · syncing soon' : 'Synced to your account';
    n.dataset.tip = `Signed in as ${session.user}. Changes save in this browser instantly and sync to your account every few minutes (and when you leave), so they're on every device you sign in on.` + (offline ? ' The last sync failed (' + (lastErr || 'no connection') + '); it will retry. Other devices won\'t see new changes until it works.' : '');
    const last = +ls.get('ace_synced') || 0;
    if (offline) n.style.color = '#ffb37a';
    const a = document.querySelector('#acSync'); if (a) a.textContent = n.textContent + (last ? ' · last synced ' + new Date(last).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '') + (offline && lastErr ? ' · ' + lastErr : '') + ' · account: ' + session.user + (remoteSize > 0 ? ' (' + (remoteSize / 1e6).toFixed(1) + ' MB)' : '');
  }
  window.aceStatus = status;
  async function clearLocal() { await tx('readwrite', st => req(st.clear())); mt = {}; bigMeta = null; etag = ''; ls.set('ace_etag', ''); setDirty(false); }

  const ready = (async () => {
    if (!session) await signIn();
    if (localOnly) return;
    mt = (await tx('readonly', st => req(st.get('meta/mt')))) || {};
    const owner = ls.get('ace_owner');
    if (owner !== session.user) {
      if (owner) await clearLocal(); // leftovers from another account
      else { // first sign-in in this browser: everything already here moves into the account
        const now = Date.now(); let n = 0;
        for (const [k] of await allEntries()) if (isDoc(k)) { if (!mt[k]) mt[k] = now; n++; }
        await saveMeta(); if (n) setDirty(true);
      }
      ls.set('ace_owner', session.user);
    }
    try { await pull(); } catch (e) { console.error(e); offline = true; lastErr = 'download: ' + String(e.message || e).slice(0, 140); }
    await bumpStats(st => { const d = new Date(); const day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); st.days = st.days || []; if (st.days.includes(day)) return false; st.days.push(day); return true; });
    if (dirty) schedule(true);
  })();
  // Usage numbers for the stats page live in the user's own synced data, so they cost no extra uploads.
  const STATS = 'data/users/local/lists/stats/me';
  async function bumpStats(fn) {
    if (localOnly || !session) return;
    const st = (await tx('readonly', s2 => req(s2.get(STATS)))) || {};
    if (fn(st) === false) return;
    await tx('readwrite', s2 => req(s2.put(st, STATS))); mark(STATS);
  }

  const db = {
    collection: path => ({
      get: async () => { await ready; return tx('readonly', async st => {
        const range = IDBKeyRange.bound(path + '/', path + '/￿');
        const [keys, vals] = await Promise.all([req(st.getAllKeys(range)), req(st.getAll(range))]);
        return { docs: keys.map((k, i) => ({ id: k.slice(path.length + 1), exists: true, data: () => vals[i] })), metadata: { fromCache: false } };
      }); },
      doc: id => ({
        set: async data => { await ready; await tx('readwrite', st => req(st.put(JSON.parse(JSON.stringify(data)), path + '/' + id))); mark(path + '/' + id); },
        delete: async () => { await ready; await tx('readwrite', st => req(st.delete(path + '/' + id))); mark(path + '/' + id); },
      }),
    }),
  };

  // leaving the page: upload now
  document.addEventListener('visibilitychange', async () => {
    if (localOnly || !session) return;
    if (document.visibilityState === 'hidden') { if (dirty) schedule(true); return; }
    if (Date.now() - lastPull > 60000 && !dirty) {
      try { if (await pull()) showReload(); } catch (e) { offline = true; lastErr = 'download: ' + String(e.message || e).slice(0, 140); status(); }
    }
  });
  window.addEventListener('beforeunload', e => { if (dirty && !localOnly && session) { schedule(true); e.preventDefault(); e.returnValue = ''; } });
  function showReload(msg) {
    if (document.querySelector('#aceReload')) return;
    const d = document.createElement('div'); d.id = 'aceReload';
    d.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:90;background:#16181d;color:#fff;padding:10px 14px;border-radius:999px;font:600 14px var(--sans,system-ui);box-shadow:0 8px 30px rgba(0,0,0,.3);display:flex;gap:10px;align-items:center';
    d.innerHTML = (msg || 'Updated from another device') + ' <button class="sm pri" style="min-height:0;padding:4px 12px">Reload</button>';
    d.querySelector('button').onclick = () => location.reload();
    document.body.appendChild(d);
  }

  // ---------- backup / restore / account (bottom of Settings) ----------
  async function backup() {
    const all = (await allEntries()).filter(([k]) => isDoc(k));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'ace-ts', v: 1, docs: all })], { type: 'application/json' }));
    a.download = 'ace-ts-backup-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
  }
  async function restore(file) {
    const o = JSON.parse(await file.text());
    if (o.app !== 'ace-ts') throw new Error('Not an Ace.dat backup');
    await ready;
    await tx('readwrite', st => Promise.all(o.docs.map(([k, v]) => req(st.put(v, k)))));
    const now = Date.now(); for (const [k] of o.docs) mt[k] = now; await saveMeta(); setDirty(true);
    if (!localOnly) await push();
    location.reload();
  }
  async function signOut() {
    if (dirty) { const ok = await push(); if (!ok && !confirm('Some changes haven\'t synced yet and will be lost on this device. Sign out anyway?')) return; }
    await clearLocal(); ['ace_session', 'ace_owner', 'ace_etag', 'ace_dirty'].forEach(k => ls.set(k, '')); location.reload();
  }
  // ---------- feedback ----------
  function feedbackBox() {
    const o = document.createElement('div'); o.className = 'overlay';
    o.innerHTML = `<form class="card" style="max-width:460px;width:100%"><h3 style="margin-top:0">Send feedback</h3>
<label>How useful is Ace.dat for your studying?</label><div class="fbStars" role="radiogroup">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-r="${n}" aria-label="${n} out of 5">★</button>`).join('')}</div>
<div style="height:8px"></div><label for="fbT">What's working, what's annoying, what's missing?</label><textarea id="fbT" rows="4"></textarea>
<div style="height:8px"></div><label for="fbI">Has it changed how you do on tests? <span class="muted small">(optional)</span></label><input id="fbI" placeholder="e.g. went from a B- to an A- on my midterm">
<p class="small" id="fbMsg"></p><div class="row" style="justify-content:flex-end;gap:8px"><button type="button" class="sm ghost" id="fbX">Cancel</button><button class="sm pri">Send</button></div></form>`;
    document.body.appendChild(o);
    let rating = 0; const q = x => o.querySelector(x);
    o.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { rating = +b.dataset.r; o.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', +x.dataset.r <= rating)); });
    q('#fbX').onclick = () => o.remove();
    o.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      if (!rating && !q('#fbT').value.trim()) { q('#fbMsg').textContent = 'Pick a rating or write something first.'; return; }
      const id = 'f' + Date.now().toString(36);
      await ready;
      const k = 'data/users/local/lists/feedback/' + id;
      await tx('readwrite', st => req(st.put({ rating: rating || null, text: q('#fbT').value.trim(), impact: q('#fbI').value.trim(), at: Date.now(), page: location.hash || '' }, k)));
      if (!localOnly && session) { mark(k); schedule(true); }
      o.querySelector('form').innerHTML = '<h3 style="margin-top:0">Thank you! 🙌</h3><p class="muted">Your feedback was sent.</p>';
      setTimeout(() => o.remove(), 1600);
    };
  }
  onReady(() => {
    const hdr = document.querySelector('#hdrR'); if (!hdr) return;
    const b = document.createElement('button'); b.className = 'sm fbBtn'; b.textContent = 'Feedback'; b.dataset.tip = 'Tell us what to fix or add. It goes straight to the person building Ace.dat.';
    b.style.cssText = 'background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.25);flex:none;width:auto';
    const set = hdr.querySelector('#setOpen'); hdr.insertBefore(b, set || null); b.onclick = feedbackBox;
    const css = document.createElement('style');
    css.textContent = '.fbStars{display:flex;gap:4px;margin-top:4px}.fbStars button{font-size:26px;line-height:1;border:0;background:none;color:var(--line,#ccc);cursor:pointer;padding:2px;min-height:0}.fbStars button.on{color:#f5b400}';
    document.head.appendChild(css);
  });

  onReady(async () => {
    const panel = document.querySelector('#setPanel');
    if (!panel) return;
    const box = document.createElement('div');
    box.className = 'setAcct';
    box.innerHTML = `<h4 style="margin:18px 0 6px">Your account</h4><p class="muted small" id="acWho" style="margin:0 0 8px"></p>
<div class="row" style="gap:8px;margin:0"><button class="sm" id="acSyncNow">Sync now</button><button class="sm ghost" id="acOut">Sign out</button></div>
<h4 style="margin:18px 0 6px">Backup file</h4><p class="muted small" style="margin:0 0 8px">Optional. <b>Back up</b> downloads a file with all your classes, tests, notes and progress. <b>Restore</b> loads one back in. Your account already keeps everything, so you only need this for an extra copy.</p>
<div class="row" style="gap:8px;margin:0"><button class="sm" id="bkB">Back up</button><button class="sm" id="bkR">Restore</button><input type="file" id="bkF" accept=".json" hidden></div>`;
    panel.appendChild(box);
    const q = s => box.querySelector(s);
    q('#bkB').onclick = backup;
    q('#bkR').onclick = () => q('#bkF').click();
    q('#bkF').onchange = e => e.target.files[0] && restore(e.target.files[0]).catch(err => alert(err.message));
    await ready;
    if (localOnly) { q('#acWho').textContent = 'Cloud saving isn\'t set up on this site yet, so everything stays in this browser.'; q('#acSyncNow').hidden = true; q('#acOut').hidden = true; }
    else { q('#acWho').innerHTML = `Signed in as <b>${escH(session.user)}</b> · <span id="acSync"></span>`; status(); }
    q('#acSyncNow').onclick = async () => {
      const b = q('#acSyncNow'); b.disabled = true; b.textContent = 'Syncing…';
      let ok = false;
      try {
        const ch = await pull(); offline = false; lastErr = '';
        if (pushing) await Promise.race([pushing, new Promise(r => setTimeout(r, 90000))]);
        pushing = null; setDirty(true);
        ok = await push(); if (ch) showReload();
      } catch (e) { offline = true; lastErr = 'download: ' + String(e.message || e).slice(0, 140); }
      b.disabled = false; b.textContent = ok ? 'Synced ✓' : 'Sync failed, see below'; setTimeout(() => { b.textContent = 'Sync now'; }, 4000); status();
    };
    q('#acOut').onclick = signOut;
  });

  // ---------- assets (PDFs for notes): this browser + the account ----------
  const assets = {
    upload: async blob => {
      const id = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      await tx('readwrite', st => req(st.put(blob, 'blob/' + id)));
      // Files up to 4 MB also go to the account (bigger ones, like long recordings, stay on this device).
      if (!localOnly && session && blob.size <= 4e6) api('/api/files?id=' + id, blob, { type: blob.type || 'application/octet-stream' }).catch(e => console.error(e));
      return { id, url: URL.createObjectURL(blob), sizeBytes: blob.size, contentType: blob.type };
    },
    blob: async id => {
      const have = await tx('readonly', st => req(st.get('blob/' + id)));
      if (have || localOnly || !session) return have;
      const r = await api('/api/files?op=get&id=' + encodeURIComponent(id), undefined, {});
      if (!r.ok) return null;
      const b = await r.blob();
      await tx('readwrite', st => req(st.put(b, 'blob/' + id)));
      return b;
    },
    delete: id => tx('readwrite', st => req(st.delete('blob/' + id))),
    local: async id => !!(await tx('readonly', st => req(st.getKey('blob/' + id)))), // already on this device (no download)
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
<div><label for="cvTok" style="display:flex;align-items:center;gap:8px">Canvas access token <span class="tip cvTip"><button type="button" aria-label="How to get a Canvas token" aria-describedby="cvTipB" style="width:22px;min-height:22px;font-size:12px">i</button><span class="bubble" role="tooltip" id="cvTipB" style="left:0;right:auto;transform:none;width:min(300px,80vw);font-weight:500"><b>How to get one:</b> in Canvas, click <b>Account</b> (your picture, top left) → <b>Settings</b> → scroll to <b>Approved Integrations</b> → <b>+ New Access Token</b>. Give it any name, click <b>Generate Token</b>, then copy and paste it here.<br><br><b>Heads up:</b> most schools turn this off for students, so you may not see the button. If not, download your files from Canvas and drop them in above instead.</span></span></label><input id="cvTok" type="password" placeholder="Paste once, it stays in this browser"></div>
</div>
<p class="muted small">Many schools turn tokens off for students (tap ⓘ for how to check). Your token stays in this browser and only goes to your Canvas.</p>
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
