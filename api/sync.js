// A user's classes, tests and notes: one small compressed snapshot, plus big docs (like long lecture
// files) stored on their own so they only travel when they change.
// "load" returns the snapshot only if it changed since the copy the browser already has (x-have).
// "save" writes it only if nobody else changed it since (If-Match).
// Vercel caps request and response bodies at 4.5 MB, so anything bigger moves in parts.
import { put, get, del } from '@vercel/blob';
import { needUser, blobReady, noStore } from './_auth.js';

export const config = { maxDuration: 60 };
const PART = 3.5e6;
const path = u => `data/${u}/snapshot.json.gz`;
const bigPath = (u, id) => `data/${u}/big/${id}.gz`;
const partPath = (u, id, i) => `sync-parts/${u}/${id}/${i}`;
const okId = id => /^[\w-]{4,60}$/.test(id || '');
const bin = { 'content-type': 'application/octet-stream', 'cache-control': 'no-store', 'x-build': (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7) };

// the request body, or (with &pid=&n=) the parts uploaded before with op=part
async function readBody(u, q, req) {
  const pid = q.get('pid'), n = +q.get('n') || 0, parts = [];
  if (!n) return { body: Buffer.from(await req.arrayBuffer()), parts };
  if (!okId(pid) || n > 50) return { err: 'Bad parts' };
  const bufs = [];
  for (let i = 0; i < n; i++) {
    const r = await get(partPath(u, pid, i), { access: 'private', useCache: false }).catch(() => null);
    if (!r || r.statusCode !== 200) return { err: 'Missing part ' + i };
    bufs.push(Buffer.from(await new Response(r.stream).arrayBuffer())); parts.push(partPath(u, pid, i));
  }
  return { body: Buffer.concat(bufs), parts };
}
// hand out a blob whole, or one 3.5 MB slice of it (&i=)
function sendSliced(buf, q, h) {
  const n = Math.ceil(buf.length / PART), i = q.get('i');
  h = { ...bin, ...h, 'x-parts': String(n), 'x-size': String(buf.length) };
  if (i == null) return n <= 1 ? new Response(buf, { headers: h }) : new Response(null, { status: 206, headers: h });
  if (!(+i >= 0 && +i < n)) return new Response('Bad part', { status: 400 });
  return new Response(buf.subarray(+i * PART, (+i + 1) * PART), { headers: h });
}

export async function POST(req) {
  try { return await handle(req); }
  catch (e) { console.error('sync', e); return new Response('Account storage unavailable (' + (e.name || '') + ': ' + String(e.message || e).slice(0, 120) + '). Your data is still saved on this device.', { status: 503 }); }
}
async function handle(req) {
  const { u, denied } = needUser(req);
  if (denied) return denied;
  if (!blobReady()) return noStore();
  const q = new URL(req.url).searchParams, op = q.get('op');

  if (op === 'load') {
    const have = req.headers.get('x-have') || '';
    const r = await get(path(u), { access: 'private', useCache: false, ...(have && q.get('i') == null ? { ifNoneMatch: have } : {}) });
    if (r && r.statusCode === 304) return new Response(null, { headers: { ...bin, 'x-same': '1', 'x-etag': have } });
    if (!r || r.statusCode !== 200) return new Response(null, { status: 204 });
    const buf = Buffer.from(await new Response(r.stream).arrayBuffer());
    return sendSliced(buf, q, { 'x-etag': r.blob.etag });
  }

  if (op === 'bigget') {
    const id = q.get('id');
    if (!okId(id)) return new Response('Bad id', { status: 400 });
    const r = await get(bigPath(u, id), { access: 'private' });
    if (!r || r.statusCode !== 200) return new Response('Not found', { status: 404 });
    return sendSliced(Buffer.from(await new Response(r.stream).arrayBuffer()), q, {});
  }

  if (op === 'part') {
    const id = q.get('id'), i = +q.get('i');
    if (!okId(id) || !(i >= 0 && i < 50)) return new Response('Bad part', { status: 400 });
    const body = Buffer.from(await req.arrayBuffer());
    if (!body.length) return new Response('Empty', { status: 400 });
    await put(partPath(u, id, i), body, { access: 'private', contentType: 'application/octet-stream', addRandomSuffix: false, allowOverwrite: true });
    return Response.json({ ok: true });
  }

  if (op === 'bigput') {
    const id = q.get('id'), old = q.get('old');
    if (!okId(id)) return new Response('Bad id', { status: 400 });
    const { body, parts, err } = await readBody(u, q, req);
    if (err) return new Response(err, { status: 400 });
    if (!body.length) return new Response('Empty', { status: 400 });
    await put(bigPath(u, id), body, { access: 'private', contentType: 'application/octet-stream', addRandomSuffix: false, allowOverwrite: true });
    const gone = [...parts]; if (okId(old) && old !== id) gone.push(bigPath(u, old));
    if (gone.length) await del(gone).catch(() => {});
    return Response.json({ ok: true });
  }

  if (op === 'save') {
    const { body, parts, err } = await readBody(u, q, req);
    if (err) return new Response(err, { status: 400 });
    if (!body.length) return new Response('Empty', { status: 400 });
    const cleanup = () => parts.length ? del(parts).catch(() => {}) : null;
    const etag = req.headers.get('x-etag') || '';
    const save = tag => put(path(u), body, {
      access: 'private', contentType: 'application/octet-stream', addRandomSuffix: false,
      ...(tag ? { allowOverwrite: true, ifMatch: tag } : { allowOverwrite: false }),
    });
    const conflict = e => /precondition failed|already exists/i.test(String(e && e.message));
    try {
      let r;
      try { r = await save(etag); }
      catch (e) {
        if (!conflict(e) || !etag) throw e;
        // Same version written in a different form ("abc" vs W/"abc")? Then it isn't a real conflict.
        const cur = await get(path(u), { access: 'private', useCache: false }).catch(() => null);
        const norm = t => String(t || '').replace(/^W\//, '').replace(/"/g, '');
        if (cur && cur.stream) cur.stream.cancel().catch(() => {});
        if (!cur || !cur.blob.etag || norm(cur.blob.etag) !== norm(etag)) throw e;
        r = await save(cur.blob.etag);
      }
      await cleanup();
      return Response.json({ etag: r.etag });
    } catch (e) {
      await cleanup();
      if (conflict(e)) return Response.json({ conflict: true }, { status: 409 });
      console.error('sync save', e);
      return new Response('Save failed: ' + String(e.message || e).slice(0, 150), { status: 500 });
    }
  }
  return new Response('Unknown op', { status: 400 });
}
