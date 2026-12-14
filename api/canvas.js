import { checkAuth } from './_auth.js';

export const config = { maxDuration: 120 };

// Proxy for the Canvas REST API, using the student's own access token.
// body: { base: "https://school.instructure.com", token, path: "courses?..." } -> JSON
// body: { base, token, download: "<file url from Canvas>" } -> file bytes (streamed)
export async function POST(req) {
  const denied = checkAuth(req);
  if (denied) return denied;
  const { base, token, path, download } = await req.json().catch(() => ({}));
  let origin;
  try { origin = new URL(base).origin; } catch { return new Response('Enter your Canvas address, like https://school.instructure.com', { status: 400 }); }
  if (!origin.startsWith('https://')) return new Response('Canvas address must start with https://', { status: 400 });
  if (!token) return new Response('Missing Canvas token', { status: 400 });
  const headers = { Authorization: 'Bearer ' + token };
  if (download) {
    const u = new URL(download);
    if (u.origin !== origin) return new Response('File is not on your Canvas', { status: 400 });
    const r = await fetch(u, { headers, redirect: 'follow' });
    if (!r.ok) return new Response('Canvas file error ' + r.status, { status: 502 });
    return new Response(r.body, { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } });
  }
  if (typeof path !== 'string' || path.includes('..')) return new Response('Bad path', { status: 400 });
  const r = await fetch(origin + '/api/v1/' + path.replace(/^\/+/, ''), { headers: { ...headers, Accept: 'application/json' } });
  const text = (await r.text()).replace(/^while\(1\);/, '');
  if (!r.ok) {
    const msg = r.status === 401 ? 'Canvas rejected the token. Make a new one in Canvas: Account > Settings > New access token.' : 'Canvas error ' + r.status;
    return new Response(msg, { status: r.status === 401 ? 401 : 502, headers: { 'x-canvas-error': '1' } });
  }
  return new Response(text, { headers: { 'content-type': 'application/json', 'x-canvas-next': /rel="next"/.test(r.headers.get('link') || '') ? '1' : '0' } });
}
