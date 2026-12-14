import { sessionInfo } from './_auth.js';
// Usage numbers for the site owner: who signed up, who keeps coming back, what they do, and their feedback.
// Built from each user's synced snapshot, so tracking costs no extra uploads. Needs the site password.
import { list, get } from '@vercel/blob';
import { gunzipSync } from 'node:zlib';
import { blobReady, noStore } from './_auth.js';

export const config = { maxDuration: 60 };
const DAY = 864e5;

async function all(prefix) {
  const out = []; let cursor;
  do { const r = await list({ prefix, cursor, limit: 1000 }); out.push(...r.blobs); cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
  return out;
}
const isoWeek = d => { const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return t.getUTCFullYear() + '-W' + String(Math.ceil(((t - y) / DAY + 1) / 7)).padStart(2, '0'); };

export async function POST(req) {
  const who = sessionInfo(req);
  const okKey = process.env.ACE_PASSWORD && req.headers.get('x-ace-key') === process.env.ACE_PASSWORD;
  if (!okKey && !(who && !who.open)) return new Response('Wrong password', { status: 401 });
  if (!blobReady()) return noStore();
  const [users, snaps] = await Promise.all([all('users/'), all('data/')]);
  const snapOf = new Map(snaps.map(b => [b.pathname.split('/')[1], b]));
  const now = Date.now(), rows = [], feedback = [], weeks = {};
  for (const ub of users) {
    const u = ub.pathname.slice(6, -5);
    const row = { user: u, joined: ub.uploadedAt, lastSync: null, activeDays: 0, days: [], classes: 0, guides: 0, topicsLearned: 0, testsTaken: 0, avgScore: null, firstScore: null, lastScore: null, flashcardDecks: 0, notes: 0, noteCards: 0, aiCalls: 0 };
    const sb = snapOf.get(u);
    if (sb) {
      row.lastSync = sb.uploadedAt;
      try {
        const r = await get(sb.pathname, { access: 'private' });
        const snap = JSON.parse(gunzipSync(Buffer.from(await new Response(r.stream).arrayBuffer())).toString());
        const docs = Object.entries(snap.docs || {});
        const of = kind => docs.filter(([k]) => k.includes('/lists/' + kind + '/')).map(([, v]) => v);
        row.classes = of('classes').length;
        const sets = of('sets');
        row.guides = sets.filter(s => s.guide || s.quick).length;
        row.topicsLearned = sets.reduce((n, s) => { const st = s.gState || {}; const known = new Set(st.known || []); return n + ((s.guide?.groups) || []).filter(g => (g.concepts || []).length && g.concepts.every(c => known.has(c.id))).length; }, 0);
        row.flashcardDecks = sets.filter(s => (s.cards || []).length).length;
        const tests = of('tests').filter(t => t.done && (t.questions || []).length).sort((a, b) => (a.created || 0) - (b.created || 0));
        const pct = t => { const a = Object.values(t.answers || {}); return Math.round(100 * a.reduce((s, x) => s + (x.correct ? 1 : x.partial ? .5 : 0), 0) / t.questions.length); };
        row.testsTaken = tests.length;
        if (tests.length) { const ps = tests.map(pct); row.avgScore = Math.round(ps.reduce((a, b) => a + b, 0) / ps.length); row.firstScore = ps[0]; row.lastScore = ps[ps.length - 1]; }
        const notes = of('notes'); row.notes = notes.length; row.noteCards = notes.reduce((n, x) => n + (x.cards || []).length, 0);
        const st = of('stats')[0] || {}; row.days = (st.days || []).slice(-120); row.activeDays = (st.days || []).length; row.aiCalls = st.ai || 0;
        for (const d of row.days) (weeks[isoWeek(new Date(d))] ||= new Set()).add(u);
        for (const f of of('feedback')) feedback.push({ user: u, ...f });
      } catch (e) { row.error = e.message; }
    }
    rows.push(row);
  }
  const activeSince = ms => rows.filter(r => r.days.some(d => now - new Date(d + 'T12:00:00Z') <= ms)).length;
  const returning = rows.filter(r => new Set(r.days.map(d => isoWeek(new Date(d)))).size >= 2).length;
  const improved = rows.filter(r => r.testsTaken >= 2 && r.lastScore > r.firstScore).length;
  const withTwo = rows.filter(r => r.testsTaken >= 2).length;
  return Response.json({
    summary: {
      users: rows.length, activeToday: activeSince(DAY), weeklyActive: activeSince(7 * DAY), monthlyActive: activeSince(30 * DAY),
      returningUsers: returning, returningRate: rows.length ? Math.round(100 * returning / rows.length) : 0,
      testsTaken: rows.reduce((n, r) => n + r.testsTaken, 0), guides: rows.reduce((n, r) => n + r.guides, 0), topicsLearned: rows.reduce((n, r) => n + r.topicsLearned, 0),
      noteCards: rows.reduce((n, r) => n + r.noteCards, 0), improvedScores: improved, usersWith2Tests: withTwo,
      avgRating: feedback.filter(f => f.rating).length ? +(feedback.filter(f => f.rating).reduce((a, f) => a + f.rating, 0) / feedback.filter(f => f.rating).length).toFixed(1) : null,
    },
    weekly: Object.entries(weeks).sort().map(([w, s]) => ({ week: w, activeUsers: s.size })),
    users: rows.sort((a, b) => b.activeDays - a.activeDays).map(({ days, ...r }) => r),
    feedback: feedback.sort((a, b) => (b.at || 0) - (a.at || 0)),
  });
}
