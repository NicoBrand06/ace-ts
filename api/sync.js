// One compressed snapshot of a user's classes, tests and notes.
// GET-like "load" returns it with its ETag; "save" writes it only if nobody else changed it since (If-Match).
import { put, get } from '@vercel/blob';
import { needUser, blobReady, noStore } from './_auth.js';

export const config = { maxDuration: 60 };
const path = u => `data/${u}/snapshot.json.gz`;

export async function POST(req) {
  const { u, denied } = needUser(req);
  if (denied) return denied;
  if (!blobReady()) return noStore();
  const op = new URL(req.url).searchParams.get('op');

  if (op === 'load') {
    const r = await get(path(u), { access: 'private', useCache: false });
    if (!r || r.statusCode !== 200) return new Response(null, { status: 204 });
    return new Response(r.stream, { headers: { 'content-type': 'application/octet-stream', 'x-etag': r.blob.etag, 'cache-control': 'no-store' } });
  }

  if (op === 'save') {
    const body = Buffer.from(await req.arrayBuffer());
    if (!body.length) return new Response('Empty', { status: 400 });
    const etag = req.headers.get('x-etag') || '';
    try {
      const r = await put(path(u), body, {
        access: 'private', contentType: 'application/octet-stream', addRandomSuffix: false,
        ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
      });
      return Response.json({ etag: r.etag });
    } catch (e) {
      if (/precondition|exist|etag/i.test(e.name + ' ' + e.message)) return Response.json({ conflict: true }, { status: 409 });
      console.error('sync save', e);
      return Response.json({ error: e.message }, { status: 500 });
    }
  }
  return new Response('Unknown op', { status: 400 });
}
