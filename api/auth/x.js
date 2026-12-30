// GET /api/auth/x -> redirect to X OAuth 2.0 (PKCE)
const crypto = require('crypto');
const { b64url, sign, setCookie, OAUTH_COOKIE, sessionSecret, configured } = require('../_lib');

module.exports = (req, res) => {
  if (!configured()) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ error: 'early_access_not_configured' }));
  }
  const origin = process.env.SITE_ORIGIN || `https://${req.headers.host}`;
  const redirectUri = `${origin}/api/auth/callback`;
  const state = b64url(crypto.randomBytes(24));
  const verifier = b64url(crypto.randomBytes(48));
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());

  // Verifier + state live in a short-lived signed HttpOnly cookie, never in JS.
  setCookie(res, OAUTH_COOKIE, sign({ state, verifier, exp: Date.now() + 10 * 60 * 1000 }, sessionSecret()), 600);

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: process.env.X_CLIENT_ID,
    redirect_uri: redirectUri,
    scope: 'tweet.read users.read',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });
  res.statusCode = 302;
  res.setHeader('Location', `https://x.com/i/oauth2/authorize?${params}`);
  res.end();
};
