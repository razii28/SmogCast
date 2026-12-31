import { getDb } from '../config/database.js';
import { isFirebaseConfigured } from '../config/firebase.js';
import { COLLECTIONS, findByField, getAllDocs, getDocById } from '../db/firestoreHelper.js';
import { forecastCacheLock } from '../os_concurrency/rwLock.js';
import {
  buildForecastSeries,
  buildHealthPrecautions,
  computeOutdoorWindow,
  getSeverity,
  getWeatherHint,
} from '../utils/aqiHelpers.js';
import { listAllLocations } from './locationService.js';

export async function getPublicOverview() {
  const all = await listAllLocations();
  const gulberg = all.find((s) => s.zone_name === 'Gulberg III') || all[0];
  const featuredZones = ['Gulberg III', 'DHA Phase 5', 'Johar Town', 'Model Town'];
  const featured = featuredZones.map((z) => all.find((s) => s.zone_name === z)).filter(Boolean);

  const forecast = await forecastCacheLock.readForecastCache(() =>
    buildForecastSeries(gulberg?.aqi ?? 248, 24)
  );

  return {
    heroStation: gulberg,
    outdoorWindow: computeOutdoorWindow(gulberg?.aqi ?? 248),
    forecast,
    featuredStations: featured,
    totalStations: all.length,
    predictionLabel: 'AI Prediction',
    disclaimer: 'Forecast values are labeled as AI Predictions and never presented as official EPA measurements.',
  };
}

export async function getUserDashboard(userId, { locationId = null, horizon = 24 } = {}) {
  const uid = Number(userId);
  const horizonHours = Number(horizon) === 48 ? 48 : 24;

  let station = null;
  let latestReading = null;
  let prefs = null;
  let stats = null;

  if (isFirebaseConfigured()) {
    const [user, savedList, notifs, forecasts, allReadings, allLocs, prefDoc] = await Promise.all([
      getDocById(COLLECTIONS.USERS, uid),
      findByField(COLLECTIONS.SAVED_LOCATIONS, 'user_id', uid),
      findByField(COLLECTIONS.NOTIFICATIONS, 'user_id', uid),
      findByField(COLLECTIONS.FORECASTS, 'user_id', uid),
      getAllDocs(COLLECTIONS.READINGS),
      getAllDocs(COLLECTIONS.LOCATIONS),
      getDocById(COLLECTIONS.ALERT_PREFERENCES, uid),
    ]);

    let targetId = locationId ? Number(locationId) : user?.primary_location_id || null;
    if (!targetId) {
      const primary = savedList.find((s) => s.is_primary) || savedList[0];
      targetId = primary?.location_id || null;
    }

    station = allLocs.find((l) => Number(l.location_id) === Number(targetId))
      || allLocs.find((l) => l.zone_name === 'Gulberg III')
      || allLocs[0];

    const stationReadings = allReadings
      .filter((r) => Number(r.location_id) === Number(station.location_id))
      .sort((a, b) => new Date(b.recorded_at) - new Date(a.recorded_at) || Number(b.reading_id) - Number(a.reading_id));
    latestReading = stationReadings[0] || null;
    prefs = prefDoc;

    stats = {
      savedStationsCount: savedList.length,
      activeAlertsCount: notifs.length,
      unreadAlertsCount: notifs.filter((n) => !n.is_read).length,
      savedForecastsCount: forecasts.length,
      totalDbReadings: allReadings.length,
      alertThreshold: prefs?.threshold_aqi ?? 150,
      sensitivityProfile: prefs?.sensitivity_profile || 'Sensitive / Asthma',
    };
  } else {
    const db = getDb();
    let targetId = locationId ? Number(locationId) : null;
    if (!targetId) {
      const user = db.prepare('SELECT primary_location_id FROM users WHERE user_id = ?').get(uid);
      targetId = user?.primary_location_id || null;
    }
    if (!targetId) {
      const firstSaved = db
        .prepare('SELECT location_id FROM saved_locations WHERE user_id = ? ORDER BY is_primary DESC LIMIT 1')
        .get(uid);
      targetId = firstSaved?.location_id || null;
    }
    station = targetId
      ? db.prepare('SELECT * FROM locations WHERE location_id = ?').get(targetId)
      : null;
    if (!station) {
      station = db.prepare("SELECT * FROM locations WHERE zone_name = 'Gulberg III'").get()
        || db.prepare('SELECT * FROM locations LIMIT 1').get();
    }
    latestReading = db
      .prepare(
        `SELECT * FROM air_quality_readings WHERE location_id = ? ORDER BY recorded_at DESC, reading_id DESC LIMIT 1`
      )
      .get(station.location_id);
    prefs = db.prepare('SELECT * FROM alert_preferences WHERE user_id = ?').get(uid);
    stats = {
      savedStationsCount: db.prepare('SELECT COUNT(*) AS cnt FROM saved_locations WHERE user_id = ?').get(uid).cnt,
      activeAlertsCount: db.prepare('SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ?').get(uid).cnt,
      unreadAlertsCount: db.prepare('SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0').get(uid).cnt,
      savedForecastsCount: db.prepare('SELECT COUNT(*) AS cnt FROM forecasts WHERE user_id = ?').get(uid).cnt,
      totalDbReadings: db.prepare('SELECT COUNT(*) AS cnt FROM air_quality_readings').get().cnt,
      alertThreshold: prefs?.threshold_aqi ?? 150,
      sensitivityProfile: prefs?.sensitivity_profile || 'Sensitive / Asthma',
    };
  }

  const sensitivityProfile = prefs?.sensitivity_profile || 'Sensitive / Asthma';
  const aqi = latestReading?.aqi ?? 248;
  const pm25 = latestReading?.pm25 ?? 168;
  const pm10 = latestReading?.pm10 ?? 234;
  const temp = latestReading?.temperature ?? 14;
  const humidity = latestReading?.humidity ?? 78;

  const forecast = await forecastCacheLock.readForecastCache(() =>
    buildForecastSeries(aqi, horizonHours)
  );
  const hints = getWeatherHint(temp, humidity);
  const healthPlanner = buildHealthPrecautions(aqi, sensitivityProfile);

  return {
    station: {
      location_id: station.location_id,
      zone_name: station.zone_name,
      sub_label: station.sub_label,
      city: station.city,
      source: station.source,
      status: station.status,
      aqi,
      severity: getSeverity(aqi),
      recorded_at: latestReading?.recorded_at ?? station.last_sync_at,
    },
    horizonHours,
    forecast,
    metrics: {
      pm25: { value: pm25, unit: 'µg/m³', note: hints.pm25Note(pm25) },
      pm10: { value: pm10, unit: 'µg/m³', note: 'Coarse dust' },
      temperature: { value: temp, unit: '°C', note: hints.tempNote },
      humidity: { value: humidity, unit: '%', note: hints.humidityNote },
    },
    healthPlanner,
    stats,
    predictionLabel: 'AI Prediction',
    modelBadge: 'XGBoost · Not official EPA',
  };
}
