import bcrypt from 'bcryptjs';
import { getDb } from '../config/database.js';
import { computeOutdoorWindow } from '../utils/aqiHelpers.js';

const STATIONS = [
  {
    zone_name: 'Gulberg III',
    sub_label: 'Lahore · EPA + Open-Meteo',
    latitude: 31.5096,
    longitude: 74.3519,
    source: 'Open-Meteo + Weather',
    baseAqi: 248,
    pm25: 168,
    pm10: 234,
    temp: 14,
    humidity: 78,
    syncMinsAgo: 2,
  },
  {
    zone_name: 'DHA Phase 5',
    sub_label: 'Lahore · LUMS / Sector K',
    latitude: 31.4697,
    longitude: 74.4094,
    source: 'Open-Meteo + Weather',
    baseAqi: 196,
    pm25: 124,
    pm10: 182,
    temp: 15,
    humidity: 74,
    syncMinsAgo: 3,
  },
  {
    zone_name: 'Johar Town',
    sub_label: 'Lahore · Expo Center',
    latitude: 31.4697,
    longitude: 74.2728,
    source: 'Open-Meteo + Weather',
    baseAqi: 274,
    pm25: 191,
    pm10: 262,
    temp: 13,
    humidity: 81,
    syncMinsAgo: 3,
  },
  {
    zone_name: 'Model Town',
    sub_label: 'Lahore · Central Park',
    latitude: 31.4839,
    longitude: 74.3168,
    source: 'Open-Meteo + Weather',
    baseAqi: 214,
    pm25: 142,
    pm10: 205,
    temp: 14,
    humidity: 76,
    syncMinsAgo: 4,
  },
  {
    zone_name: 'Kahna Nau',
    sub_label: 'Lahore · South Corridor',
    latitude: 31.3688,
    longitude: 74.3646,
    source: 'Open-Meteo + EPA',
    baseAqi: 342,
    pm25: 268,
    pm10: 340,
    temp: 13,
    humidity: 83,
    syncMinsAgo: 5,
  },
  {
    zone_name: 'Cantt / Mall Road',
    sub_label: 'Lahore · Heritage Axis',
    latitude: 31.5497,
    longitude: 74.3436,
    source: 'Open-Meteo + EPA',
    baseAqi: 226,
    pm25: 154,
    pm10: 219,
    temp: 14,
    humidity: 75,
    syncMinsAgo: 6,
  },
  {
    zone_name: 'Allama Iqbal Town',
    sub_label: 'Lahore · Moon Market',
    latitude: 31.5125,
    longitude: 74.2877,
    source: 'Open-Meteo + Weather',
    baseAqi: 258,
    pm25: 176,
    pm10: 244,
    temp: 14,
    humidity: 79,
    syncMinsAgo: 7,
  },
  {
    zone_name: 'Shadman',
    sub_label: 'Lahore · Canal Bank',
    latitude: 31.5403,
    longitude: 74.3248,
    source: 'Open-Meteo + Weather',
    baseAqi: 232,
    pm25: 159,
    pm10: 221,
    temp: 15,
    humidity: 77,
    syncMinsAgo: 8,
  },
  {
    zone_name: 'Valencia Town',
    sub_label: 'Lahore · South Ring',
    latitude: 31.4046,
    longitude: 74.2529,
    source: 'Open-Meteo + Weather',
    baseAqi: 184,
    pm25: 118,
    pm10: 169,
    temp: 16,
    humidity: 70,
    syncMinsAgo: 9,
  },
  {
    zone_name: 'Liberty Market',
    sub_label: 'Lahore · Main Boulevard',
    latitude: 31.5105,
    longitude: 74.3413,
    source: 'Open-Meteo + EPA',
    baseAqi: 263,
    pm25: 182,
    pm10: 251,
    temp: 14,
    humidity: 78,
    syncMinsAgo: 4,
  },
  {
    zone_name: 'Bahria Town',
    sub_label: 'Lahore · Sector C',
    latitude: 31.3679,
    longitude: 74.1846,
    source: 'Open-Meteo + Weather',
    baseAqi: 164,
    pm25: 102,
    pm10: 149,
    temp: 16,
    humidity: 68,
    syncMinsAgo: 10,
  },
  {
    zone_name: 'Wapda Town',
    sub_label: 'Lahore · Roundabout',
    latitude: 31.4281,
    longitude: 74.2654,
    source: 'Open-Meteo + Weather',
    baseAqi: 229,
    pm25: 156,
    pm10: 215,
    temp: 15,
    humidity: 75,
    syncMinsAgo: 6,
  },
];

function isoDaysAgo(days, hour = 9, minute = 0) {
  const dt = new Date();
  dt.setDate(dt.getDate() - days);
  dt.setHours(hour, minute, 0, 0);
  return dt.toISOString();
}

export function seedDatabase({ silent = false } = {}) {
  const db = getDb();

  const existingLocations = db.prepare('SELECT COUNT(*) AS cnt FROM locations').get().cnt;
  if (existingLocations >= 10) {
    if (!silent) console.log('[Seed] Database already seeded with realistic Lahore data.');
    return false;
  }

  db.exec('BEGIN TRANSACTION;');
  try {
    // 1. Seed 12 Lahore Monitoring Stations
    const insertLocation = db.prepare(`
      INSERT OR IGNORE INTO locations
        (city, zone_name, sub_label, latitude, longitude, source, status, last_sync_at)
      VALUES ('Lahore', ?, ?, ?, ?, ?, 'Active', ?)
    `);

    for (const s of STATIONS) {
      const syncTs = new Date(Date.now() - s.syncMinsAgo * 60 * 1000).toISOString();
      insertLocation.run(s.zone_name, s.sub_label, s.latitude, s.longitude, s.source, syncTs);
    }

    const locationRows = db.prepare('SELECT location_id, zone_name FROM locations').all();
    const locMap = new Map(locationRows.map((r) => [r.zone_name, r.location_id]));

    // 2. Seed Users (Admin + Standard Student/Resident Accounts)
    const studentHash = bcrypt.hashSync('Password123!', 10);
    const adminHash = bcrypt.hashSync('Admin123!', 10);

    const insertUser = db.prepare(`
      INSERT OR IGNORE INTO users (name, email, password_hash, role, primary_location_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const seedUsers = [
      ['Ayesha Tariq', 'ayesha.student@lums.edu.pk', studentHash, 'user', 'Gulberg III'],
      ['Amina Tariq', 'amina.tariq@lums.edu.pk', studentHash, 'user', 'Gulberg III'],
      ['Razia Amir', 'razia.amir@smogcast.pk', studentHash, 'user', 'DHA Phase 5'],
      ['Fiza Sohail', 'fiza.sohail@smogcast.pk', studentHash, 'user', 'Johar Town'],
      ['Farheen Sohail', 'farheen.sohail@smogcast.pk', studentHash, 'user', 'Model Town'],
      ['SmogCast Admin', 'admin@smogcast.pk', adminHash, 'admin', 'Gulberg III'],
    ];

    for (const [name, email, hash, role, primaryZone] of seedUsers) {
      insertUser.run(name, email, hash, role, locMap.get(primaryZone), isoDaysAgo(45, 10, 0));
    }

    const ayesha = db.prepare('SELECT user_id FROM users WHERE email = ?').get('ayesha.student@lums.edu.pk');
    const amina = db.prepare('SELECT user_id FROM users WHERE email = ?').get('amina.tariq@lums.edu.pk');
    const admin = db.prepare('SELECT user_id FROM users WHERE email = ?').get('admin@smogcast.pk');

    // 3. Seed Saved Locations (12 records across users)
    const insertSaved = db.prepare(`
      INSERT OR IGNORE INTO saved_locations (user_id, location_id, nickname, is_primary, created_at)
      VALUES (?, ?, ?, ?, ?)
    `);

    const savedData = [
      [ayesha.user_id, 'Gulberg III', 'Gulberg III', 1, 20],
      [ayesha.user_id, 'DHA Phase 5', 'DHA Phase 5', 0, 18],
      [ayesha.user_id, 'Johar Town', 'Johar Town', 0, 15],
      [amina.user_id, 'Gulberg III', 'Gulberg III', 1, 25],
      [amina.user_id, 'DHA Phase 5', 'DHA Phase 5', 0, 22],
      [amina.user_id, 'Johar Town', 'Johar Town', 0, 19],
      [admin.user_id, 'Gulberg III', 'Gulberg III HQ', 1, 30],
      [admin.user_id, 'DHA Phase 5', 'LUMS Sector K', 0, 29],
      [admin.user_id, 'Johar Town', 'Expo Center', 0, 28],
      [admin.user_id, 'Model Town', 'Model Town Park', 0, 27],
      [admin.user_id, 'Kahna Nau', 'South Industrial', 0, 26],
      [admin.user_id, 'Cantt / Mall Road', 'Mall Road Axis', 0, 25],
    ];

    for (const [uid, zone, nickname, isPrimary, daysAgo] of savedData) {
      insertSaved.run(uid, locMap.get(zone), nickname, isPrimary, isoDaysAgo(daysAgo, 11, 30));
    }

    // 4. Seed Air Quality Readings (120+ realistic historical records over 90 days)
    const insertReading = db.prepare(`
      INSERT INTO air_quality_readings (location_id, aqi, pm25, pm10, temperature, humidity, recorded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const trendDays = [0, 1, 2, 3, 4, 5, 6, 12, 20, 30, 50, 75];
    for (const s of STATIONS) {
      const locId = locMap.get(s.zone_name);
      trendDays.forEach((daysAgo, idx) => {
        const wave = Math.sin(idx * 0.9 + s.latitude * 10) * 32;
        const aqi = daysAgo === 0 ? s.baseAqi : Math.max(85, Math.min(395, Math.round(s.baseAqi + wave - daysAgo * 0.35)));
        const pm25 = daysAgo === 0 ? s.pm25 : Number(Math.max(40, aqi * 0.67).toFixed(1));
        const pm10 = daysAgo === 0 ? s.pm10 : Number(Math.max(70, aqi * 0.95).toFixed(1));
        const temp = daysAgo === 0 ? s.temp : Math.round(s.temp + (daysAgo > 30 ? 4 : daysAgo % 3));
        const humidity = daysAgo === 0 ? s.humidity : Math.max(48, Math.min(89, s.humidity - (daysAgo > 30 ? 10 : (idx % 5) * 2)));
        insertReading.run(locId, aqi, pm25, pm10, temp, humidity, isoDaysAgo(daysAgo, 9, 0));
      });
    }

    // Add afternoon cleaner snapshot for Gulberg III & DHA Phase 5 matching Figma table
    insertReading.run(locMap.get('Gulberg III'), 146, 88, 134, 21, 54, isoDaysAgo(1, 15, 0));
    insertReading.run(locMap.get('Gulberg III'), 262, 179, 245, 12, 83, isoDaysAgo(1, 8, 0));
    insertReading.run(locMap.get('DHA Phase 5'), 132, 79, 120, 22, 52, isoDaysAgo(1, 14, 30));

    // 5. Seed Alert Preferences for every seeded user
    const insertPref = db.prepare(`
      INSERT OR IGNORE INTO alert_preferences
        (user_id, threshold_aqi, sensitivity_profile, spike_warning_enabled, commute_brief_enabled, weekly_digest_enabled, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const allUsers = db.prepare('SELECT user_id, email FROM users').all();
    for (const u of allUsers) {
      const profile = u.email.includes('admin') ? 'Standard Adult' : 'Sensitive / Asthma';
      const threshold = u.email.includes('admin') ? 200 : 150;
      insertPref.run(u.user_id, threshold, profile, 1, 1, u.email.includes('fiza') ? 1 : 0, isoDaysAgo(2, 8, 0));
    }

    // 6. Seed Saved Forecasts (12+ records across users matching Figure 6)
    const insertForecast = db.prepare(`
      INSERT INTO forecasts
        (location_id, user_id, model_version, horizon_hours, target_ts, predicted_aqi, actual_aqi, outdoor_window, notes, is_archived, created_at)
      VALUES (?, ?, 'XGBoost v2.1', ?, ?, ?, ?, ?, ?, 1, ?)
    `);

    const forecastRows = [
      [ayesha.user_id, 'Gulberg III', 24, 1, 242, 248, '13:00–16:00 PKT', 'Evening inversion matched campus commute spike.', 1],
      [ayesha.user_id, 'DHA Phase 5', 48, 3, 188, 194, '12:00–16:00 PKT', 'Best afternoon jogging window held steady near LUMS.', 3],
      [ayesha.user_id, 'Johar Town', 24, 5, 268, 274, '14:00–15:30 PKT', 'Heavy Expo Center traffic raised evening PM2.5.', 5],
      [ayesha.user_id, 'Model Town', 24, 7, 208, 214, '12:30–16:00 PKT', 'Park tree cover kept midday drop slightly cleaner.', 7],
      [ayesha.user_id, 'Kahna Nau', 48, 10, 329, 342, '14:00–15:30 PKT', 'South industrial corridor spiked after 19:00 PKT.', 10],
      [ayesha.user_id, 'Cantt / Mall Road', 24, 12, 219, 226, '13:00–16:00 PKT', 'Morning mist prolonged haze until 11:30 PKT.', 12],
      [amina.user_id, 'Gulberg III', 24, 1, 242, 248, '13:00–16:00 PKT', 'Saved before evening library walk.', 1],
      [amina.user_id, 'DHA Phase 5', 48, 3, 188, 194, '12:00–16:00 PKT', 'Afternoon dispersion window accurate within 3%.', 3],
      [amina.user_id, 'Johar Town', 24, 5, 268, 274, '14:00–15:30 PKT', 'N95 required during morning bus commute.', 5],
      [amina.user_id, 'Liberty Market', 24, 8, 255, 263, '13:00–16:00 PKT', 'Weekend congestion kept night AQI elevated.', 8],
      [admin.user_id, 'Gulberg III', 24, 1, 242, 248, '13:00–16:00 PKT', 'Validation benchmark for XGBoost v2.1.', 1],
      [admin.user_id, 'Bahria Town', 48, 6, 159, 164, '12:00–16:00 PKT', 'Outskirt reference station verification.', 6],
    ];

    for (const [uid, zone, horizon, targetDays, pred, actual, window, notes, createdDays] of forecastRows) {
      insertForecast.run(
        locMap.get(zone),
        uid,
        horizon,
        isoDaysAgo(targetDays, 9, 0),
        pred,
        actual,
        window || computeOutdoorWindow(pred),
        notes,
        isoDaysAgo(createdDays, 14, 0)
      );
    }

    // 7. Seed Notifications (12+ realistic alerts)
    const insertNotif = db.prepare(`
      INSERT INTO notifications (user_id, location_id, title, message, severity, is_read, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const notifRows = [
      [ayesha.user_id, 'Gulberg III', 'Smog spike predicted after 19:00 PKT', 'AI forecast shows AQI rising above 300 (Very Unhealthy) tonight due to low wind speed.', 'Very Unhealthy', 0, 0],
      [ayesha.user_id, 'Johar Town', 'Unhealthy AQI threshold crossed', 'Johar Town reached 274 US AQI — wear a fitted N95/KN95 mask outdoors.', 'Unhealthy', 0, 1],
      [ayesha.user_id, 'DHA Phase 5', 'Morning Campus Commute Brief', 'Cleaner afternoon window between 12:00–16:00 PKT (approx. 112 AQI predicted low).', 'Sensitive', 1, 2],
      [ayesha.user_id, 'Model Town', 'Weekly Forecast Accuracy Digest', 'Your saved Lahore forecasts achieved 97.4% average match vs. recorded AQI.', 'Moderate', 1, 4],
      [ayesha.user_id, 'Kahna Nau', 'Extreme Haze Advisory', 'Kahna Nau crossed 340 US AQI. Avoid prolonged outdoor exposure in South Lahore.', 'Very Unhealthy', 0, 5],
      [ayesha.user_id, 'Gulberg III', 'Midday Dispersion Window Open', 'Gulberg III AQI dipped toward 146 US AQI — best window for quick errands.', 'Sensitive', 1, 1],
      [amina.user_id, 'Gulberg III', 'Smog spike predicted after 19:00 PKT', 'AI forecast shows AQI rising above 300 (Very Unhealthy) tonight.', 'Very Unhealthy', 0, 0],
      [amina.user_id, 'DHA Phase 5', 'Sensitive threshold warning', 'DHA Phase 5 crossed your 150 AQI personal alert threshold (196 US AQI).', 'Sensitive', 0, 2],
      [amina.user_id, 'Johar Town', 'Evening Commute Caution', 'PM2.5 expected above 190 µg/m³ after 18:30 PKT.', 'Unhealthy', 1, 3],
      [admin.user_id, 'Gulberg III', 'XGBoost v2.1 Retrain Complete', 'RMSE improved to 11.4 AQI (R²: 0.91) on 18-month Lahore history.', 'Good', 0, 0],
      [admin.user_id, 'Kahna Nau', 'High Ingestion Spike Handled', 'Producer-Consumer ring buffer absorbed burst with 0 dropped packets.', 'Moderate', 1, 1],
      [admin.user_id, 'Model Town', 'Station Sync Verified', 'Model Town Open-Meteo + Weather feed operational (12,840 records).', 'Good', 1, 2],
    ];

    for (const [uid, zone, title, msg, severity, isRead, daysAgo] of notifRows) {
      insertNotif.run(uid, locMap.get(zone), title, msg, severity, isRead, isoDaysAgo(daysAgo, 8, 30));
    }

    // 8. Seed Pipeline Logs (12 records for Admin OS Telemetry & ML history)
    const insertLog = db.prepare(`
      INSERT INTO pipeline_logs
        (event_type, queue_depth, active_readers, model_name, rmse, mae, r2_score, status, details, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const pipelineRows = [
      ['MODEL_EVAL', 42, 184, 'XGBoost Regressor', 11.4, 8.2, 0.91, 'Healthy', 'Active 24–48h model evaluated on 18-month Lahore seasonal history.', 0],
      ['MODEL_FALLBACK', 38, 162, 'Random Forest Regressor', 14.1, 10.6, 0.86, 'Healthy', 'Fallback ensemble verified and ready for automatic failover.', 0],
      ['PRODUCER_BATCH', 42, 184, 'XGBoost Regressor', 11.4, 8.2, 0.91, 'Healthy', 'Ingested 12 Lahore stations into 256-slot bounded buffer (0 dropped).', 1],
      ['RWLOCK_WRITE', 29, 148, 'XGBoost Regressor', 11.5, 8.3, 0.91, 'Healthy', 'Exclusive write lock refreshed forecast cache cleanly in 62ms.', 1],
      ['PRODUCER_BATCH', 64, 210, 'XGBoost Regressor', 11.6, 8.4, 0.90, 'Healthy', 'Evening rush burst buffered cleanly with Mutex + Semaphores.', 2],
      ['RWLOCK_WRITE', 51, 195, 'XGBoost Regressor', 11.6, 8.4, 0.90, 'Healthy', 'Concurrent dashboard readers resumed under READ_SHARED lock.', 3],
      ['STATION_SYNC', 35, 134, 'XGBoost Regressor', 11.7, 8.5, 0.90, 'Healthy', 'All 12 Open-Meteo & EPA Lahore feeds synced successfully.', 4],
      ['MODEL_EVAL', 28, 121, 'XGBoost Regressor', 11.8, 8.5, 0.90, 'Healthy', 'Weekly rolling cross-validation completed.', 5],
      ['PRODUCER_BATCH', 78, 176, 'XGBoost Regressor', 11.9, 8.6, 0.89, 'Healthy', 'High smog spike telemetry queued (0 overflows).', 6],
      ['RWLOCK_WRITE', 31, 140, 'Random Forest Regressor', 14.2, 10.8, 0.85, 'Healthy', 'Fallback cache warm-up completed.', 8],
      ['STATION_SYNC', 24, 118, 'XGBoost Regressor', 12.1, 8.8, 0.89, 'Healthy', 'Re-synced Kahna Nau & Cantt / Mall Road endpoints.', 10],
      ['MODEL_EVAL', 40, 154, 'XGBoost Regressor', 12.3, 9.0, 0.88, 'Healthy', 'Baseline seasonal model trained on 13,140 hourly rows/station.', 14],
    ];

    for (const [type, q, readers, model, rmse, mae, r2, status, details, daysAgo] of pipelineRows) {
      insertLog.run(type, q, readers, model, rmse, mae, r2, status, details, isoDaysAgo(daysAgo, 9, 15));
    }

    db.exec('COMMIT;');
    if (!silent) console.log('[Seed] Successfully seeded 8 normalized tables with realistic Lahore data.');
    return true;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

// Allow direct execution via `npm run seed`
const isDirectRun = process.argv[1] && process.argv[1].endsWith('seed.js');
if (isDirectRun) {
  seedDatabase();
}
