// POST /api/register { wallet } -> claim a pass. 1 X account = 1 pass, 1 wallet = 1 pass.
const {
  getSession, isValidWallet, countRegistrations, insertRegistration,
  findByXId, publicRow, json, configured, CAP,
} = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });
  if (!configured()) return json(res, 503, { error: 'early_access_not_configured' });
  try {
    const session = getSession(req);
    if (!session) return json(res, 401, { error: 'sign_in_with_x_first' });

    let body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
    const wallet = (body && body.wallet || '').trim();
    if (!isValidWallet(wallet)) return json(res, 400, { error: 'invalid_wallet' });

    const existing = await findByXId(session.x_id);
    if (existing) return json(res, 200, { registration: publicRow(existing), already: true });

    const count = await countRegistrations();
    if (count >= CAP) return json(res, 409, { error: 'registration_full', cap: CAP, registered: count });

    const result = await insertRegistration({ xId: session.x_id, xHandle: session.x_handle, wallet });
    if (result.conflict) {
      if (result.existing) return json(res, 200, { registration: publicRow(result.existing), already: true });
      return json(res, 409, { error: 'wallet_already_registered' });
    }
    // Race guard: if a burst pushed us past the cap, the pass number still decides the tier honestly.
    return json(res, 201, { registration: publicRow(result.row), already: false });
  } catch (e) {
    return json(res, 500, { error: 'register_failed' });
  }
};
