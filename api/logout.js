const { clearCookie, SESSION_COOKIE, json } = require('./_lib');
module.exports = (req, res) => { clearCookie(res, SESSION_COOKIE); return json(res, 200, { ok: true }); };
