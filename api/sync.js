// One compressed snapshot of a user's classes, tests and notes.
// GET-like "load" returns it with its ETag; "save" writes it only if nobody else changed it since (If-Match).
import { put, get, del } from '@vercel/blob';
import { needUser, blobReady, noStore } from './_auth.js';

export const config = { maxDuration: 60 };
const path = u => `data/${u}/snapshot.json.gz`;
// Vercel caps a request at 4.5 MB, so big snapshots arrive in parts and are joined here.
const partPath = (u, id, i) => `sync-parts/${u}/${id}/${i}`;
const PART = 3.5e6;
const okId = id => /^[\w-]{4,40}$/.test(id || '');

export async function POST(req) {
  const { u, denied } = needUser(req);
  if (denied) return denied;
  if (!blobReady()) return noStore();
  const op = new URL(req.url).searchParams.get('op');

  if (op === 'load') {
    // Responses are capped at 4.5 MB too, so a big snapshot is handed out in parts (op=load&i=0..n-1).
    const r = await get(path(u), { access: 'private', useCache: false });
    if (!r || r.statusCode !== 200) return new Response(null, { status: 204 });
    const buf = Buffer.from(await new Response(r.stream).arrayBuffer());
    const n = Math.ceil(buf.length / PART), q = new URL(req.url).searchParams, i = q.get('i');
    const h = { 'content-type': 'application/octet-stream', 'x-etag': r.blob.etag, 'x-parts': String(n), 'x-size': String(buf.length), 'cache-control': 'no-store' };
    if (i == null) return n <= 1 ? new Response(buf, { headers: h }) : new Response(null, { status: 206, headers: h });
    if (!(+i >= 0 && +i < n)) return new Response('Bad part', { status: 400 });
    return new Response(buf.subarray(+i * PART, (+i + 1) * PART), { headers: h });
  }

  if (op === 'part') {
    const q = new URL(req.url).searchParams, id = q.get('id'), i = +q.get('i');
    if (!okId(id) || !(i >= 0 && i < 50)) return new Response('Bad part', { status: 400 });
    const body = Buffer.from(await req.arrayBuffer());
    if (!body.length) return new Response('Empty', { status: 400 });
    await put(partPath(u, id, i), body, { access: 'private', contentType: 'application/octet-stream', addRandomSuffix: false, allowOverwrite: true });
    return Response.json({ ok: true });
  }

  if (op === 'save') {
    const q = new URL(req.url).searchParams, id = q.get('id'), n = +q.get('n') || 0;
    let body, parts = [];
    if (n) {
      if (!okId(id) || n > 50) return new Response('Bad parts', { status: 400 });
      const bufs = [];
      for (let i = 0; i < n; i++) {
        const r = await get(partPath(u, id, i), { access: 'private', useCache: false }).catch(() => null);
        if (!r || r.statusCode !== 200) return new Response('Missing part ' + i, { status: 400 });
        bufs.push(Buffer.from(await new Response(r.stream).arrayBuffer())); parts.push(partPath(u, id, i));
      }
      body = Buffer.concat(bufs);
    } else body = Buffer.from(await req.arrayBuffer());
    if (!body.length) return new Response('Empty', { status: 400 });
    const cleanup = () => parts.length ? del(parts).catch(() => {}) : null;
    const etag = req.headers.get('x-etag') || '';
    try {
      const r = await put(path(u), body, {
        access: 'private', contentType: 'application/octet-stream', addRandomSuffix: false,
        ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
      });
      await cleanup();
      return Response.json({ etag: r.etag });
    } catch (e) {
      await cleanup();
      if (/precondition|exist|etag/i.test(e.name + ' ' + e.message)) return Response.json({ conflict: true }, { status: 409 });
      console.error('sync save', e);
      return Response.json({ error: e.message }, { status: 500 });
    }
  }
  return new Response('Unknown op', { status: 400 });
}
