// Every API call must carry the site password, so nobody else can spend the AI credits.
export function checkAuth(req) {
  const want = process.env.ACE_PASSWORD;
  if (!want) return new Response('Server is missing ACE_PASSWORD', { status: 500 });
  if (req.headers.get('x-ace-key') !== want) return new Response('Wrong password', { status: 401 });
  return null;
}
