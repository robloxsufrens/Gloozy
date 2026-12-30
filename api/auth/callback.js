// GET /api/auth/callback?code=...&state=... -> exchange code, read X profile, set session
const {
  parseCookies, verify, sign, setCookie, clearCookie,
  OAUTH_COOKIE, SESSION_COOKIE, sessionSecret,
} = require('../_lib');

module.exports = async (req, res) => {
  const fail = (reason) => {
    res.statusCode = 302;
    res.setHeader('Location', `/early-access/?error=${encodeURIComponent(reason)}`);
    res.end();
  };
  try {
    const url = new URL(req.url, `https://${req.headers.host}`);
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    const oauth = verify(parseCookies(req)[OAUTH_COOKIE], sessionSecret());
    clearCookie(res, OAUTH_COOKIE);
    if (!code || !oauth || oauth.state !== state) return fail('oauth_state_mismatch');

    const origin = process.env.SITE_ORIGIN || `https://${req.headers.host}`;
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: `${origin}/api/auth/callback`,
      code_verifier: oauth.verifier,
      client_id: process.env.X_CLIENT_ID,
    });
    const headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
    if (process.env.X_CLIENT_SECRET) {
      // Confidential client (Web App): HTTP Basic client_id:client_secret
      headers.Authorization = 'Basic ' + Buffer.from(
        `${process.env.X_CLIENT_ID}:${process.env.X_CLIENT_SECRET}`
      ).toString('base64');
    }
    const tokenRes = await fetch('https://api.x.com/2/oauth2/token', { method: 'POST', headers, body });
    const token = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !token.access_token) return fail('x_token_exchange_failed');

    const meRes = await fetch('https://api.x.com/2/users/me?user.fields=profile_image_url', {
      headers: { Authorization: `Bearer ${token.access_token}` },
    });
    const me = await meRes.json().catch(() => ({}));
    if (!meRes.ok || !me.data || !me.data.id) return fail('x_profile_failed');

    // Session holds identity only. The X access token is discarded, never stored.
    setCookie(res, SESSION_COOKIE, sign({
      x_id: me.data.id,
      x_handle: me.data.username,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    }, sessionSecret()), 7 * 24 * 60 * 60);

    res.statusCode = 302;
    res.setHeader('Location', '/early-access/');
    res.end();
  } catch (e) {
    return fail('oauth_failed');
  }
};
