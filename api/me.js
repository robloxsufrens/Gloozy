// GET /api/me -> who am I + my pass (if registered)
const { getSession, findByXId, publicRow, json, configured } = require('./_lib');

module.exports = async (req, res) => {
  if (!configured()) return json(res, 200, { configured: false, user: null, registration: null });
  try {
    const session = getSession(req);
    if (!session) return json(res, 200, { configured: true, user: null, registration: null });
    const row = await findByXId(session.x_id);
    return json(res, 200, {
      configured: true,
      user: { x_handle: session.x_handle },
      registration: publicRow(row),
    });
  } catch (e) {
    return json(res, 500, { error: 'me_failed' });
  }
};
