import { getPublicOverview, getUserDashboard } from '../services/dashboardService.js';

export async function publicOverview(req, res, next) {
  try {
    const data = await getPublicOverview();
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
}

export async function dashboard(req, res, next) {
  try {
    const data = await getUserDashboard(req.user.user_id, {
      locationId: req.query.locationId || null,
      horizon: req.query.horizon || 24,
    });
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
}
