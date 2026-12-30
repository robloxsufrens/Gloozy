// GET /api/export with header x-admin-key: $ADMIN_KEY -> CSV allowlist for OpenSea stages
const crypto = require('crypto');
const { sb, tierFor, json } = require('./_lib');

module.exports = async (req, res) => {
  const adminKey = process.env.ADMIN_KEY || '';
  const given = req.headers['x-admin-key'] || '';
  const ok = adminKey.length >= 16 && given.length === adminKey.length &&
    crypto.timingSafeEqual(Buffer.from(given), Buffer.from(adminKey));
  if (!ok) return json(res, 401, { error: 'unauthorized' });
  try {
    const { status, data } = await sb(
      'gloozy_early_access?select=id,x_handle,wallet,created_at&order=id.asc&limit=10000'
    );
    if (status >= 400) return json(res, 500, { error: 'export_failed' });
    const lines = ['pass_no,tier,x_handle,wallet,created_at'];
    for (const r of data) lines.push(`${r.id},${tierFor(r.id)},@${r.x_handle},${r.wallet},${r.created_at}`);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="gloozy-early-access.csv"');
    res.end(lines.join('\n'));
  } catch (e) {
    return json(res, 500, { error: 'export_failed' });
  }
};
