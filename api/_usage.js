// Daily AI limit for "open" accounts (anyone who signed up without the site password),
// so a stranger can't use up the free AI credit. Counts live in memory and are saved
// to Blob only every few points, to stay well inside Blob's free monthly upload count.
import { put, get } from '@vercel/blob';

export const PER_USER = 100;   // points per account per day (chat = 1, study guide / test = 5)
export const ALL_OPEN = 600;   // points per day for all open accounts together
const FLUSH = 10;

const mem = new Map(); // key -> { n, saved }
const day = () => new Date().toISOString().slice(0, 10);

async function load(key) {
  if (mem.has(key)) return mem.get(key);
  let n = 0;
  try {
    const r = await get(key, { access: 'private', useCache: false });
    if (r && r.statusCode === 200) n = JSON.parse(await new Response(r.stream).text()).n || 0;
  } catch {}
  const v = { n, saved: n };
  mem.set(key, v);
  return v;
}

async function bump(key, pts) {
  const v = await load(key);
  v.n += pts;
  if (v.n - v.saved >= FLUSH) {
    v.saved = v.n;
    put(key, JSON.stringify({ n: v.n }), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true }).catch(() => {});
  }
}

// Returns a 429 Response when over the limit, otherwise records the spend and returns null.
export async function spend(user, pts) {
  const d = day();
  for (const k of mem.keys()) if (!k.includes(d)) mem.delete(k);
  const me = `usage/${d}/${user}.json`, all = `usage/${d}/_open.json`;
  const [a, b] = await Promise.all([load(me), load(all)]);
  if (a.n + pts > PER_USER) return new Response('You\'ve hit today\'s AI limit for this account. It resets at midnight (UTC).', { status: 429 });
  if (b.n + pts > ALL_OPEN) return new Response('Ace.dat has hit today\'s AI limit for new accounts. Try again tomorrow.', { status: 429 });
  await Promise.all([bump(me, pts), bump(all, pts)]);
  return null;
}
