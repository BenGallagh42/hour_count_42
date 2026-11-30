// Loaded only by the Playwright server. No production code or real 42 credentials
// are involved; requests still traverse the real login, callback and session code.
const upstreamFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.origin !== 'https://api.intra.42.fr') return upstreamFetch(input, init);
  if (url.pathname === '/oauth/token') {
    const params = new URLSearchParams(String(init?.body));
    if (params.get('grant_type') === 'authorization_code' && params.get('code') === 'fixture-expiring-code') {
      return Response.json({ access_token: 'fixture-expiring-token', token_type: 'bearer', expires_in: 20,
        refresh_token: 'fixture-refresh-token', scope: 'public', created_at: Math.floor(Date.now() / 1000) - 7180 });
    }
    if (params.get('grant_type') === 'refresh_token' && params.get('refresh_token') === 'fixture-refresh-token') {
      return Response.json({ access_token: 'fixture-renewed-token', token_type: 'bearer', expires_in: 7200,
        refresh_token: 'fixture-rotated-refresh-token', scope: 'public', created_at: Math.floor(Date.now() / 1000) });
    }
    return Response.json({ error: 'invalid_grant' }, { status: 400 });
  }
  const authorization = new Headers(init?.headers).get('authorization');
  if (url.pathname === '/v2/me' && ['Bearer fixture-expiring-token', 'Bearer fixture-renewed-token'].includes(authorization)) {
    return Response.json({ id: 42, login: 'oauth-fixture-user' });
  }
  if (url.pathname === '/v2/users/42/locations' && authorization === 'Bearer fixture-renewed-token') {
    return Response.json([]);
  }
  return Response.json({ error: 'unauthorized' }, { status: 401 });
};
