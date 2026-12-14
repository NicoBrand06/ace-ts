// Create an account or sign in. Passwords are stored only as salted scrypt hashes.
import crypto from 'node:crypto';
import { put, get } from '@vercel/blob';
import { signSession, blobReady, noStore } from './_auth.js';

const hash = (pw, salt) => crypto.scryptSync(String(pw), salt, 32).toString('hex');
const userPath = u => `users/${u}.json`;

async function readUser(u) {
  const r = await get(userPath(u), { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200) return null;
  return JSON.parse(await new Response(r.stream).text());
}

export async function POST(req) {
  if (!process.env.ACE_PASSWORD) return new Response('Server is missing ACE_PASSWORD', { status: 500 });
  if (!blobReady()) return noStore();
  let b = {};
  try { b = await req.json(); } catch {}
  const u = String(b.username || '').trim().toLowerCase();
  const pw = String(b.password || '');
  if (!/^[a-z0-9_.-]{2,30}$/.test(u)) return Response.json({ error: 'Usernames are 2-30 letters, numbers, dots, dashes or underscores.' }, { status: 400 });
  if (!pw) return Response.json({ error: 'Pick a password.' }, { status: 400 });

  if (b.action === 'signup') {
    // A new account needs the site password once, so strangers can't spend the AI credits.
    if (String(b.code || '') !== process.env.ACE_PASSWORD) return Response.json({ error: 'The site password is wrong. Ask whoever runs this Ace.TS for it.', needCode: true }, { status: 403 });
    if (await readUser(u)) return Response.json({ error: 'That username is taken.' }, { status: 409 });
    const salt = crypto.randomBytes(16).toString('hex');
    try {
      await put(userPath(u), JSON.stringify({ u, salt, hash: hash(pw, salt), created: Date.now() }), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: false });
    } catch (e) {
      if (/exist/i.test(e.message)) return Response.json({ error: 'That username is taken.' }, { status: 409 });
      throw e;
    }
    return Response.json({ user: u, token: signSession(u), created: true });
  }

  const rec = await readUser(u);
  if (!rec || !crypto.timingSafeEqual(Buffer.from(hash(pw, rec.salt), 'hex'), Buffer.from(rec.hash, 'hex'))) return Response.json({ error: 'Wrong username or password.' }, { status: 401 });
  return Response.json({ user: u, token: signSession(u) });
}
