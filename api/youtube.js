// Fetch a YouTube video's captions so Claude can turn them into notes.
// Best effort: YouTube sometimes refuses server requests; the page then asks the student to paste the transcript.
import { checkAuth } from './_auth.js';

export const config = { maxDuration: 30 };

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const fmt = s => { s = Math.floor(s); const m = Math.floor(s / 60); return `${m}:${String(s % 60).padStart(2, '0')}`; };
const decode = t => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/<[^>]+>/g, '');

async function tracksFromPlayer(id) {
  // The Android client's player response usually includes caption tracks that can be fetched without extra tokens.
  const r = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'user-agent': 'com.google.android.youtube/20.10.38 (Linux; U; Android 14) gzip' },
    body: JSON.stringify({ context: { client: { clientName: 'ANDROID', clientVersion: '20.10.38', androidSdkVersion: 34, hl: 'en' } }, videoId: id }),
  });
  if (!r.ok) return null;
  const j = await r.json();
  return { title: j?.videoDetails?.title || '', tracks: j?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [] };
}
async function tracksFromPage(id) {
  const r = await fetch(`https://www.youtube.com/watch?v=${id}&hl=en`, { headers: { 'user-agent': UA, 'accept-language': 'en' } });
  if (!r.ok) return null;
  const html = await r.text();
  const m = html.match(/"captionTracks":(\[.*?\])/);
  const t = html.match(/<title>(.*?) - YouTube<\/title>/);
  return { title: t ? decode(t[1]) : '', tracks: m ? JSON.parse(m[1]) : [] };
}
async function readTrack(url) {
  const r = await fetch(url.replace(/&fmt=[^&]*/, '') + '&fmt=json3', { headers: { 'user-agent': UA } });
  if (!r.ok) return '';
  const body = await r.text();
  if (!body.trim()) return '';
  try {
    const j = JSON.parse(body);
    return (j.events || []).filter(e => e.segs).map(e => `[${fmt((e.tStartMs || 0) / 1000)}] ${e.segs.map(s => s.utf8).join('').replace(/\n/g, ' ').trim()}`).filter(l => l.length > 8).join('\n');
  } catch {
    return [...body.matchAll(/<(?:text|p) (?:start|t)="([\d.]+)"[^>]*>([\s\S]*?)<\/(?:text|p)>/g)].map(([, st, tx]) => `[${fmt(st.includes('.') ? +st : +st / 1000)}] ${decode(tx).trim()}`).join('\n');
  }
}

export async function POST(req) {
  const denied = checkAuth(req);
  if (denied) return denied;
  let id = '';
  try { ({ id } = await req.json()); } catch {}
  if (!/^[\w-]{11}$/.test(id || '')) return Response.json({ error: 'That doesn\'t look like a YouTube link.' }, { status: 400 });
  let title = '';
  for (const get of [tracksFromPlayer, tracksFromPage]) {
    try {
      const info = await get(id);
      if (!info) continue;
      title = title || info.title;
      const tracks = info.tracks;
      if (!tracks.length) continue;
      const pick = tracks.find(t => /^en/.test(t.languageCode) && t.kind !== 'asr') || tracks.find(t => /^en/.test(t.languageCode)) || tracks[0];
      const text = await readTrack(pick.baseUrl);
      if (text) return Response.json({ title, text: text.slice(0, 200000) });
    } catch (e) { console.error('youtube', e); }
  }
  return Response.json({ error: 'YouTube didn\'t share captions for that video.', title }, { status: 404 });
}
