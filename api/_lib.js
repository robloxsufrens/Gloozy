// Shared helpers for the GLOOZY early-access API (Vercel serverless functions).
// No dependencies: Node 18+ global fetch + crypto only.
const crypto = require('crypto');

const CAP = parseInt(process.env.EARLY_ACCESS_CAP || '300', 10); // total passes
const GTD_SPOTS = parseInt(process.env.EARLY_ACCESS_GTD_SPOTS || '200', 10); // pass 1..200 = GTD, rest = FCFS waitlist
const SESSION_COOKIE = 'gloozy_session';
const OAUTH_COOKIE = 'gloozy_oauth';

function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function sign(payload, secret) {
  const body = b64url(JSON.stringify(payload));
  const sig = b64url(crypto.createHmac('sha256', secret).update(body).digest());
  return body + '.' + sig;
}

function verify(token, secret) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expected = b64url(crypto.createHmac('sha256', secret).update(body).digest());
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    if (payload.exp && Date.now() > payload.exp) return null;
    return payload;
  } catch { return null; }
}

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function setCookie(res, name, value, maxAgeSec) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  const cookie = `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure}`;
  const prev = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', prev ? [].concat(prev, cookie) : cookie);
}

function clearCookie(res, name) { setCookie(res, name, '', 0); }

function sessionSecret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET missing or too short (min 32 chars)');
  return s;
}

function getSession(req) {
  return verify(parseCookies(req)[SESSION_COOKIE], sessionSecret());
}

function isValidWallet(w) {
  return typeof w === 'string' && /^0x[0-9a-fA-F]{40}$/.test(w.trim());
}

function tierFor(passNo) {
  return passNo <= GTD_SPOTS ? 'GTD' : 'FCFS';
}

// ---- Supabase (PostgREST) with the service-role key, server-side only ----
function supabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not configured');
  return { url, key };
}

async function sb(path, options = {}) {
  const { url, key } = supabaseConfig();
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data, headers: res.headers };
}

async function countRegistrations() {
  const { status, headers } = await sb('gloozy_early_access?select=id', {
    method: 'HEAD',
    headers: { Prefer: 'count=exact', Range: '0-0' },
  });
  if (status >= 400) throw new Error('count failed: ' + status);
  const range = headers.get('content-range') || '0/0';
  return parseInt(range.split('/')[1] || '0', 10);
}

async function findByXId(xId) {
  const { status, data } = await sb(
    `gloozy_early_access?x_id=eq.${encodeURIComponent(xId)}&select=id,x_id,x_handle,wallet,created_at`
  );
  if (status >= 400) throw new Error('lookup failed: ' + status);
  return Array.isArray(data) && data.length ? data[0] : null;
}

async function insertRegistration({ xId, xHandle, wallet }) {
  const { status, data } = await sb('gloozy_early_access', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ x_id: xId, x_handle: xHandle, wallet: wallet.toLowerCase() }),
  });
  if (status === 409) {
    // Unique violation: same X account or same wallet already registered.
    const existing = await findByXId(xId);
    return { conflict: true, existing };
  }
  if (status >= 400) throw new Error('insert failed: ' + status + ' ' + JSON.stringify(data));
  return { conflict: false, row: data[0] };
}

function publicRow(row) {
  if (!row) return null;
  return {
    pass_no: row.id,
    tier: tierFor(row.id),
    x_handle: row.x_handle,
    wallet: row.wallet,
    created_at: row.created_at,
  };
}

function json(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}

function configured() {
  return Boolean(
    process.env.X_CLIENT_ID &&
    process.env.SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
    process.env.SESSION_SECRET
  );
}

module.exports = {
  CAP, GTD_SPOTS, SESSION_COOKIE, OAUTH_COOKIE,
  b64url, sign, verify, parseCookies, setCookie, clearCookie,
  sessionSecret, getSession, isValidWallet, tierFor,
  countRegistrations, findByXId, insertRegistration, publicRow,
  json, configured, sb,
};
