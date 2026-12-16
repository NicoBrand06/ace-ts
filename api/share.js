// Shared study guides, flashcards and practice tests.
// POST (signed in): save a copy of what the user chose to share, get back a short id for the link.
// GET ?id=...      : anyone with the link can read that copy (it holds no answers the sharer typed).
import crypto from 'node:crypto';
import { put, get } from '@vercel/blob';
import { needUser, blobReady, noStore } from './_auth.js';

export const config = { maxDuration: 60 };
const path = id => `shares/${id}.json`;
const MAX = 3.5e6;

export async function POST(req) {
  const { u, denied } = needUser(req);
  if (denied) return denied;
  if (!blobReady()) return noStore();
  const text = await req.text();
  if (!text || text.length > MAX) return new Response('Too big to share', { status: 413 });
  let data;
  try { data = JSON.parse(text); } catch { return new Response('Bad data', { status: 400 }); }
  if (!data || typeof data !== 'object' || !data.set) return new Response('Bad data', { status: 400 });
  const id = crypto.randomBytes(8).toString('base64url');
  data.from = u; data.at = Date.now();
  await put(path(id), JSON.stringify(data), { access: 'private', contentType: 'application/json', addRandomSuffix: false });
  return Response.json({ id });
}

export async function GET(req) {
  if (!blobReady()) return noStore();
  const id = new URL(req.url).searchParams.get('id') || '';
  if (!/^[\w-]{6,20}$/.test(id)) return new Response('Bad link', { status: 400 });
  const r = await get(path(id), { access: 'private' }).catch(() => null);
  if (!r || r.statusCode !== 200) return new Response('This share link does not exist anymore.', { status: 404 });
  return new Response(r.stream, { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' } });
}
