import { streamText } from 'ai';
import { checkAuth, sessionInfo } from './_auth.js';
import { spend } from './_usage.js';

export const config = { maxDuration: 300 };

const TIERS = { quick: 'claude-haiku-5.5', default: 'claude-sonnet-5.5', complex: 'claude-sonnet-5.5' };

async function pickModel(tier) {
  const id = TIERS[tier] || TIERS.default;
  if (process.env.ANTHROPIC_API_KEY) {
    const { anthropic } = await import('@ai-sdk/anthropic');
    return anthropic(id.replace(/\.(\d)$/, '-$1')); // claude-sonnet-5.5 -> claude-sonnet-5-5
  }
  return 'anthropic/' + id; // Vercel AI Gateway (OIDC auth on Vercel)
}

export async function POST(req) {
  const denied = checkAuth(req);
  if (denied) return denied;
  let body;
  try { body = await req.json(); } catch { return new Response('Bad JSON', { status: 400 }); }
  const { input, modelTier, images = [] } = body;
  const who = sessionInfo(req);
  if (who?.open) { const no = await spend(who.u, modelTier === 'quick' ? 1 : 5); if (no) return no; }
  let messages = typeof input === 'string' ? [{ role: 'user', content: input }] : input;
  if (!Array.isArray(messages) || !messages.length) return new Response('No input', { status: 400 });
  messages = messages.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content) }));
  if (images.length) {
    const last = messages[messages.length - 1];
    last.content = [
      ...images.map(d => ({ type: 'file', mediaType: 'image/jpeg', data: d })),
      { type: 'text', text: last.content },
    ];
  }
  const result = streamText({ model: await pickModel(modelTier), messages, maxOutputTokens: 32000, onError: () => {} });
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      try {
        for await (const part of result.fullStream) {
          if (part.type === 'text-delta') ctrl.enqueue(enc.encode(part.text ?? part.delta ?? ''));
          else if (part.type === 'error') throw part.error;
        }
      } catch (e) {
        console.error('ask failed', e);
        ctrl.enqueue(enc.encode('\n[[ACE_ERROR]] ' + (e?.message || String(e))));
      }
      ctrl.close();
    },
  });
  return new Response(stream, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}
