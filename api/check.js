import { checkAuth } from './_auth.js';
export function POST(req) { return checkAuth(req) || Response.json({ ok: true }); }
