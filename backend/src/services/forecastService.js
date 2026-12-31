import { getDb } from '../config/database.js';
import { isFirebaseConfigured } from '../config/firebase.js';
import {
  COLLECTIONS,
  deleteDocById,
  findByField,
  getAllDocs,
  getDocById,
  insertDoc,
  updateDocById,
} from '../db/firestoreHelper.js';
import { AppError, parseIntInRange, requireNonEmpty } from '../middleware/validate.js';
import { computeMatchPercent, computeOutdoorWindow, getSeverity } from '../utils/aqiHelpers.js';

export async function listForecasts(userId, { search = '', stationId = '', days = 90 } = {}) {
  const uid = Number(userId);
  let rows = [];

  if (isFirebaseConfigured()) {
    const [fDocs, locs] = await Promise.all([
      findByField(COLLECTIONS.FORECASTS, 'user_id', uid),
      getAllDocs(COLLECTIONS.LOCATIONS),
    ]);
    const locMap = new Map(locs.map((l) => [Number(l.location_id), l]));
    rows = fDocs
      .map((f) => {
        const loc = locMap.get(Number(f.location_id));
        return {
          ...f,
          station_name: loc?.zone_name || 'Lahore',
          sub_label: loc?.sub_label || '',
        };
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at) || Number(b.forecast_id) - Number(a.forecast_id));
  } else {
    const db = getDb();
    rows = db
      .prepare(
        `SELECT f.*, l.zone_name AS station_name, l.sub_label
         FROM forecasts f
         JOIN locations l ON l.location_id = f.location_id
         WHERE f.user_id = ?
         ORDER BY f.created_at DESC, f.forecast_id DESC`
      )
      .all(uid);
  }

  const cutoff = Date.now() - Number(days || 90) * 24 * 3600 * 1000;
  const q = search.trim().toLowerCase();

  return rows
    .map((r) => ({
      ...r,
      is_archived: Boolean(r.is_archived),
      match_pct: computeMatchPercent(r.predicted_aqi, r.actual_aqi),
      predicted_severity: getSeverity(r.predicted_aqi),
      actual_severity: r.actual_aqi != null ? getSeverity(r.actual_aqi) : null,
    }))
    .filter((item) => {
      const withinDays = new Date(item.created_at).getTime() >= cutoff;
      const matchStation = !stationId || stationId === 'all' || String(item.location_id) === String(stationId);
      const matchSearch =
        !q ||
        item.station_name.toLowerCase().includes(q) ||
        (item.notes || '').toLowerCase().includes(q) ||
        (item.model_version || '').toLowerCase().includes(q);
      return withinDays && matchStation && matchSearch;
    });
}

export async function createForecast(userId, payload) {
  const uid = Number(userId);
  const locationId = parseIntInRange(payload.location_id, 'Station', 1, 999999);
  const horizonHours = Number(payload.horizon_hours) === 48 ? 48 : 24;
  const predictedAqi = parseIntInRange(payload.predicted_aqi, 'Predicted AQI', 10, 500);
  const actualAqi =
    payload.actual_aqi !== undefined && payload.actual_aqi !== null && payload.actual_aqi !== ''
      ? parseIntInRange(payload.actual_aqi, 'Actual AQI', 10, 500)
      : null;

  const notes = typeof payload.notes === 'string' ? payload.notes.trim() : '';
  const outdoorWindow =
    typeof payload.outdoor_window === 'string' && payload.outdoor_window.trim()
      ? payload.outdoor_window.trim()
      : computeOutdoorWindow(predictedAqi);
  const targetTs = payload.target_ts || new Date(Date.now() + horizonHours * 3600 * 1000).toISOString();
  const now = new Date().toISOString();

  if (isFirebaseConfigured()) {
    const station = await getDocById(COLLECTIONS.LOCATIONS, locationId);
    if (!station) throw new AppError('Selected station does not exist.', 404);

    const created = await insertDoc(COLLECTIONS.FORECASTS, 'forecast_id', {
      location_id: locationId,
      user_id: uid,
      model_version: 'XGBoost v2.1',
      horizon_hours: horizonHours,
      target_ts: targetTs,
      predicted_aqi: predictedAqi,
      actual_aqi: actualAqi,
      outdoor_window: outdoorWindow,
      notes,
      is_archived: 1,
      created_at: now,
    });
    return {
      ...created,
      station_name: station.zone_name,
      sub_label: station.sub_label,
      is_archived: true,
      match_pct: computeMatchPercent(created.predicted_aqi, created.actual_aqi),
      predicted_severity: getSeverity(created.predicted_aqi),
    };
  }

  const db = getDb();
  const station = db.prepare('SELECT location_id, zone_name FROM locations WHERE location_id = ?').get(locationId);
  if (!station) throw new AppError('Selected station does not exist.', 404);

  const res = db
    .prepare(
      `INSERT INTO forecasts
         (location_id, user_id, model_version, horizon_hours, target_ts, predicted_aqi, actual_aqi, outdoor_window, notes, is_archived, created_at)
       VALUES (?, ?, 'XGBoost v2.1', ?, ?, ?, ?, ?, ?, 1, ?)`
    )
    .run(locationId, uid, horizonHours, targetTs, predictedAqi, actualAqi, outdoorWindow, notes, now);

  const created = db
    .prepare(
      `SELECT f.*, l.zone_name AS station_name, l.sub_label
       FROM forecasts f JOIN locations l ON l.location_id = f.location_id
       WHERE f.forecast_id = ?`
    )
    .get(Number(res.lastInsertRowid));
  return {
    ...created,
    is_archived: Boolean(created.is_archived),
    match_pct: computeMatchPercent(created.predicted_aqi, created.actual_aqi),
    predicted_severity: getSeverity(created.predicted_aqi),
  };
}

export async function updateForecast(userId, forecastId, payload) {
  const uid = Number(userId);
  const id = Number(forecastId);

  if (isFirebaseConfigured()) {
    const existing = await getDocById(COLLECTIONS.FORECASTS, id);
    if (!existing || Number(existing.user_id) !== uid) {
      throw new AppError('Saved forecast not found or access denied.', 404);
    }
    const patch = {
      horizon_hours:
        payload.horizon_hours !== undefined ? (Number(payload.horizon_hours) === 48 ? 48 : 24) : existing.horizon_hours,
      predicted_aqi:
        payload.predicted_aqi !== undefined
          ? parseIntInRange(payload.predicted_aqi, 'Predicted AQI', 10, 500)
          : existing.predicted_aqi,
      actual_aqi:
        payload.actual_aqi !== undefined
          ? payload.actual_aqi === null || payload.actual_aqi === ''
            ? null
            : parseIntInRange(payload.actual_aqi, 'Actual AQI', 10, 500)
          : existing.actual_aqi,
      outdoor_window:
        payload.outdoor_window !== undefined ? requireNonEmpty(payload.outdoor_window, 'Outdoor window') : existing.outdoor_window,
      notes: payload.notes !== undefined ? String(payload.notes).trim() : existing.notes,
    };

    const updated = await updateDocById(COLLECTIONS.FORECASTS, id, patch);
    const station = await getDocById(COLLECTIONS.LOCATIONS, updated.location_id);
    return {
      ...updated,
      station_name: station?.zone_name || 'Lahore',
      sub_label: station?.sub_label || '',
      is_archived: Boolean(updated.is_archived),
      match_pct: computeMatchPercent(updated.predicted_aqi, updated.actual_aqi),
      predicted_severity: getSeverity(updated.predicted_aqi),
    };
  }

  const db = getDb();
  const existing = db.prepare('SELECT * FROM forecasts WHERE forecast_id = ? AND user_id = ?').get(id, uid);
  if (!existing) throw new AppError('Saved forecast not found or access denied.', 404);

  const horizonHours =
    payload.horizon_hours !== undefined ? (Number(payload.horizon_hours) === 48 ? 48 : 24) : existing.horizon_hours;
  const predictedAqi =
    payload.predicted_aqi !== undefined
      ? parseIntInRange(payload.predicted_aqi, 'Predicted AQI', 10, 500)
      : existing.predicted_aqi;
  const actualAqi =
    payload.actual_aqi !== undefined
      ? payload.actual_aqi === null || payload.actual_aqi === ''
        ? null
        : parseIntInRange(payload.actual_aqi, 'Actual AQI', 10, 500)
      : existing.actual_aqi;
  const outdoorWindow =
    payload.outdoor_window !== undefined ? requireNonEmpty(payload.outdoor_window, 'Outdoor window') : existing.outdoor_window;
  const notes = payload.notes !== undefined ? String(payload.notes).trim() : existing.notes;

  db.prepare(
    `UPDATE forecasts SET horizon_hours = ?, predicted_aqi = ?, actual_aqi = ?, outdoor_window = ?, notes = ?
     WHERE forecast_id = ? AND user_id = ?`
  ).run(horizonHours, predictedAqi, actualAqi, outdoorWindow, notes, id, uid);

  const updated = db
    .prepare(
      `SELECT f.*, l.zone_name AS station_name, l.sub_label
       FROM forecasts f JOIN locations l ON l.location_id = f.location_id
       WHERE f.forecast_id = ?`
    )
    .get(id);
  return {
    ...updated,
    is_archived: Boolean(updated.is_archived),
    match_pct: computeMatchPercent(updated.predicted_aqi, updated.actual_aqi),
    predicted_severity: getSeverity(updated.predicted_aqi),
  };
}

export async function deleteForecast(userId, forecastId) {
  const uid = Number(userId);
  const id = Number(forecastId);

  if (isFirebaseConfigured()) {
    const existing = await getDocById(COLLECTIONS.FORECASTS, id);
    if (!existing || Number(existing.user_id) !== uid) {
      throw new AppError('Saved forecast not found or access denied.', 404);
    }
    return deleteDocById(COLLECTIONS.FORECASTS, id);
  }

  const db = getDb();
  const existing = db.prepare('SELECT forecast_id FROM forecasts WHERE forecast_id = ? AND user_id = ?').get(id, uid);
  if (!existing) throw new AppError('Saved forecast not found or access denied.', 404);
  db.prepare('DELETE FROM forecasts WHERE forecast_id = ? AND user_id = ?').run(id, uid);
  return { deletedId: id };
}

export async function getHistoricalReadings({ days = 7, stationId = '', severity = '', search = '', limit = 30 } = {}) {
  const numDays = Math.min(90, Math.max(1, Number(days) || 7));
  const cutoffMs = Date.now() - numDays * 24 * 3600 * 1000;
  let rows = [];

  if (isFirebaseConfigured()) {
    const [readings, locs] = await Promise.all([
      getAllDocs(COLLECTIONS.READINGS),
      getAllDocs(COLLECTIONS.LOCATIONS),
    ]);
    const locMap = new Map(locs.map((l) => [Number(l.location_id), l.zone_name]));
    rows = readings
      .filter((r) => new Date(r.recorded_at).getTime() >= cutoffMs)
      .map((r) => ({ ...r, station_name: locMap.get(Number(r.location_id)) || 'Lahore' }))
      .sort((a, b) => new Date(b.recorded_at) - new Date(a.recorded_at) || Number(b.reading_id) - Number(a.reading_id));
  } else {
    const db = getDb();
    rows = db
      .prepare(
        `SELECT r.*, l.zone_name AS station_name
         FROM air_quality_readings r
         JOIN locations l ON l.location_id = r.location_id
         WHERE r.recorded_at >= ?
         ORDER BY r.recorded_at DESC, r.reading_id DESC`
      )
      .all(new Date(cutoffMs).toISOString());
  }

  const q = search.trim().toLowerCase();
  const sev = severity.trim().toLowerCase();

  const enriched = rows
    .map((r) => ({ ...r, severity: getSeverity(r.aqi) }))
    .filter((item) => {
      const matchStation = !stationId || stationId === 'all' || String(item.location_id) === String(stationId);
      const matchSev = !sev || sev === 'all' || item.severity.toLowerCase() === sev;
      const matchSearch = !q || item.station_name.toLowerCase().includes(q);
      return matchStation && matchSev && matchSearch;
    });

  const targetZones = ['Gulberg III', 'Johar Town', 'DHA Phase 5'];
  const stationsSummary = targetZones.map((zone) => {
    const zoneRows = rows.filter((r) => r.station_name === zone);
    const aqis = zoneRows.map((r) => r.aqi);
    const avg = aqis.length ? Math.round(aqis.reduce((a, b) => a + b, 0) / aqis.length) : 0;
    const peak = aqis.length ? Math.max(...aqis) : 0;
    return {
      zone_name: zone,
      avg_aqi: avg,
      peak_aqi: peak,
      best_window: computeOutdoorWindow(avg),
      count: zoneRows.length,
    };
  });

  const byDay = new Map();
  const ascRows = [...rows].sort((a, b) => new Date(a.recorded_at) - new Date(b.recorded_at));
  for (const r of ascRows) {
    if (!targetZones.includes(r.station_name)) continue;
    const dt = new Date(r.recorded_at);
    const label = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (!byDay.has(label)) byDay.set(label, { date: label, _sort: dt.getTime() });
    const entry = byDay.get(label);
    entry[r.station_name] = Math.max(entry[r.station_name] || 0, r.aqi);
  }

  return {
    days: numDays,
    comparisonSeries: Array.from(byDay.values())
      .sort((a, b) => a._sort - b._sort)
      .map(({ _sort, ...rest }) => rest),
    stationsSummary,
    readings: enriched.slice(0, Number(limit) || 30),
    totalReadings: enriched.length,
  };
}
