// GET /api/stats -> public counters (real DB count, never invented)
const { countRegistrations, json, configured, CAP, GTD_SPOTS } = require('./_lib');

module.exports = async (req, res) => {
  if (!configured()) return json(res, 200, { configured: false, registered: null, cap: CAP, gtd_spots: GTD_SPOTS, open: false });
  try {
    const registered = await countRegistrations();
    return json(res, 200, { configured: true, registered, cap: CAP, gtd_spots: GTD_SPOTS, open: registered < CAP });
  } catch (e) {
    return json(res, 500, { error: 'stats_failed' });
  }
};
