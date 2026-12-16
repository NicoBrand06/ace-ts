// Who may use the API: someone signed in to an Ace.dat account (session token),
// or, for older browsers that still use it, the site password itself.
import crypto from 'node:crypto';

const secret = () => process.env.ACE_SECRET || crypto.createHash('sha256').update('ace-ts-session|' + (process.env.ACE_PASSWORD || '')).digest();
const b64u = b => Buffer.from(b).toString('base64url');

// open = an account made without the site password: it gets a daily AI limit.
export function signSession(user, open) {
  const body = b64u(JSON.stringify({ u: user, exp: Date.now() + 365 * 864e5, ...(open ? { o: 1 } : {}) }));
  const sig = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return body + '.' + sig;
}

export function sessionUser(req) { const s = sessionInfo(req); return s ? s.u : null; }

export function sessionInfo(req) {
  const tok = req.headers.get('x-ace-session') || '';
  const [body, sig] = tok.split('.');
  if (!body || !sig) return null;
  const want = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
  try {
    const { u, exp, o } = JSON.parse(Buffer.from(body, 'base64url').toString());
    return exp > Date.now() && /^[a-z0-9_.-]{2,30}$/.test(u) ? { u, open: !!o } : null;
  } catch { return null; }
}

export function checkAuth(req) {
  const want = process.env.ACE_PASSWORD;
  if (!want) return new Response('Server is missing ACE_PASSWORD', { status: 500 });
  if (sessionUser(req)) return null;
  if (req.headers.get('x-ace-key') === want) return null;
  return new Response('Please sign in', { status: 401 });
}

export function needUser(req) {
  const u = sessionUser(req);
  return u ? { u } : { denied: new Response('Please sign in', { status: 401 }) };
}

export const blobReady = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
export const noStore = () => Response.json({ error: 'Cloud saving isn\'t set up yet: create a Blob store in Vercel and connect it to this project.' }, { status: 503 });
