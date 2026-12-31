import {
  createForecast,
  deleteForecast,
  getHistoricalReadings,
  listForecasts,
  updateForecast,
} from '../services/forecastService.js';

export async function getForecasts(req, res, next) {
  try {
    const forecasts = await listForecasts(req.user.user_id, {
      search: req.query.search || '',
      stationId: req.query.stationId || 'all',
      days: req.query.days || 90,
    });
    res.json({ success: true, forecasts });
  } catch (err) {
    next(err);
  }
}

export async function addForecast(req, res, next) {
  try {
    const forecast = await createForecast(req.user.user_id, req.body || {});
    res.status(201).json({
      success: true,
      message: 'Forecast snapshot archived successfully.',
      forecast,
    });
  } catch (err) {
    next(err);
  }
}

export async function editForecast(req, res, next) {
  try {
    const forecast = await updateForecast(req.user.user_id, req.params.id, req.body || {});
    res.json({
      success: true,
      message: 'Forecast note updated.',
      forecast,
    });
  } catch (err) {
    next(err);
  }
}

export async function removeForecast(req, res, next) {
  try {
    const result = await deleteForecast(req.user.user_id, req.params.id);
    res.json({
      success: true,
      message: 'Archived forecast deleted.',
      ...result,
    });
  } catch (err) {
    next(err);
  }
}

export async function getReadingsHistory(req, res, next) {
  try {
    const data = await getHistoricalReadings({
      days: req.query.days || 7,
      stationId: req.query.stationId || 'all',
      severity: req.query.severity || 'all',
      search: req.query.search || '',
      limit: req.query.limit || 25,
    });
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
}
