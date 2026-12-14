// PDFs and other files a user saved for notes, so they open on every device.
import { put, get } from '@vercel/blob';
import { needUser, blobReady, noStore } from './_auth.js';

export const config = { maxDuration: 60 };
const path = (u, id) => `files/${u}/${id}`;

export async function POST(req) {
  const { u, denied } = needUser(req);
  if (denied) return denied;
  if (!blobReady()) return noStore();
  const q = new URL(req.url).searchParams;
  const id = q.get('id') || '';
  if (!/^[\w-]{4,40}$/.test(id)) return new Response('Bad id', { status: 400 });

  if (q.get('op') === 'get') {
    const r = await get(path(u, id), { access: 'private' });
    if (!r || r.statusCode !== 200) return new Response('Not found', { status: 404 });
    return new Response(r.stream, { headers: { 'content-type': r.blob.contentType || 'application/octet-stream', 'cache-control': 'private, max-age=31536000, immutable' } });
  }
  const body = Buffer.from(await req.arrayBuffer());
  if (!body.length) return new Response('Empty', { status: 400 });
  await put(path(u, id), body, { access: 'private', contentType: req.headers.get('content-type') || 'application/octet-stream', addRandomSuffix: false, allowOverwrite: true });
  return Response.json({ ok: true });
}
