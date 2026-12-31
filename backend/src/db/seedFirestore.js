import bcrypt from 'bcryptjs';
import { getFirestoreDb, isFirebaseConfigured } from '../config/firebase.js';
import { COLLECTIONS, commitBatches, setCounter } from './firestoreHelper.js';
import { computeOutdoorWindow } from '../utils/aqiHelpers.js';

const STATIONS = [
  { zone_name: 'Gulberg III', sub_label: 'Lahore · EPA + Open-Meteo', latitude: 31.5096, longitude: 74.3519, source: 'Open-Meteo + Weather', baseAqi: 248, pm25: 168, pm10: 234, temp: 14, humidity: 78, syncMinsAgo: 2 },
  { zone_name: 'DHA Phase 5', sub_label: 'Lahore · LUMS / Sector K', latitude: 31.4697, longitude: 74.4094, source: 'Open-Meteo + Weather', baseAqi: 196, pm25: 124, pm10: 182, temp: 15, humidity: 74, syncMinsAgo: 3 },
  { zone_name: 'Johar Town', sub_label: 'Lahore · Expo Center', latitude: 31.4697, longitude: 74.2728, source: 'Open-Meteo + Weather', baseAqi: 274, pm25: 191, pm10: 262, temp: 13, humidity: 81, syncMinsAgo: 3 },
  { zone_name: 'Model Town', sub_label: 'Lahore · Central Park', latitude: 31.4839, longitude: 74.3168, source: 'Open-Meteo + Weather', baseAqi: 214, pm25: 142, pm10: 205, temp: 14, humidity: 76, syncMinsAgo: 4 },
  { zone_name: 'Kahna Nau', sub_label: 'Lahore · South Corridor', latitude: 31.3688, longitude: 74.3646, source: 'Open-Meteo + EPA', baseAqi: 342, pm25: 268, pm10: 340, temp: 13, humidity: 83, syncMinsAgo: 5 },
  { zone_name: 'Cantt / Mall Road', sub_label: 'Lahore · Heritage Axis', latitude: 31.5497, longitude: 74.3436, source: 'Open-Meteo + EPA', baseAqi: 226, pm25: 154, pm10: 219, temp: 14, humidity: 75, syncMinsAgo: 6 },
  { zone_name: 'Allama Iqbal Town', sub_label: 'Lahore · Moon Market', latitude: 31.5125, longitude: 74.2877, source: 'Open-Meteo + Weather', baseAqi: 258, pm25: 176, pm10: 244, temp: 14, humidity: 79, syncMinsAgo: 7 },
  { zone_name: 'Shadman', sub_label: 'Lahore · Canal Bank', latitude: 31.5403, longitude: 74.3248, source: 'Open-Meteo + Weather', baseAqi: 232, pm25: 159, pm10: 221, temp: 15, humidity: 77, syncMinsAgo: 8 },
  { zone_name: 'Valencia Town', sub_label: 'Lahore · South Ring', latitude: 31.4046, longitude: 74.2529, source: 'Open-Meteo + Weather', baseAqi: 184, pm25: 118, pm10: 169, temp: 16, humidity: 70, syncMinsAgo: 9 },
  { zone_name: 'Liberty Market', sub_label: 'Lahore · Main Boulevard', latitude: 31.5105, longitude: 74.3413, source: 'Open-Meteo + EPA', baseAqi: 263, pm25: 182, pm10: 251, temp: 14, humidity: 78, syncMinsAgo: 4 },
  { zone_name: 'Bahria Town', sub_label: 'Lahore · Sector C', latitude: 31.3679, longitude: 74.1846, source: 'Open-Meteo + Weather', baseAqi: 164, pm25: 102, pm10: 149, temp: 16, humidity: 68, syncMinsAgo: 10 },
  { zone_name: 'Wapda Town', sub_label: 'Lahore · Roundabout', latitude: 31.4281, longitude: 74.2654, source: 'Open-Meteo + Weather', baseAqi: 229, pm25: 156, pm10: 215, temp: 15, humidity: 75, syncMinsAgo: 6 },
];

function isoDaysAgo(days, hour = 9, minute = 0) {
  const dt = new Date();
  dt.setDate(dt.getDate() - days);
  dt.setHours(hour, minute, 0, 0);
  return dt.toISOString();
}

export async function seedFirestore({ silent = false, force = false } = {}) {
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase is not configured. Check DB_DRIVER=firebase and FIREBASE_* in backend/.env.');
  }

  const db = getFirestoreDb();
  if (!force) {
    const existing = await db.collection(COLLECTIONS.LOCATIONS).limit(10).get();
    if (existing.size >= 10) {
      if (!silent) console.log('[Firestore Seed] Collections already seeded with Lahore data.');
      return false;
    }
  }

  const ops = [];
  const locMap = new Map();

  // 1. Locations (12)
  STATIONS.forEach((s, idx) => {
    const id = idx + 1;
    locMap.set(s.zone_name, id);
    ops.push({
      collection: COLLECTIONS.LOCATIONS,
      id,
      data: {
        location_id: id,
        city: 'Lahore',
        zone_name: s.zone_name,
        sub_label: s.sub_label,
        latitude: s.latitude,
        longitude: s.longitude,
        source: s.source,
        status: 'Active',
        last_sync_at: new Date(Date.now() - s.syncMinsAgo * 60 * 1000).toISOString(),
      },
    });
  });

  // 2. Users (6)
  const studentHash = bcrypt.hashSync('Password123!', 10);
  const adminHash = bcrypt.hashSync('Admin123!', 10);
  const seedUsers = [
    [1, 'Ayesha Tariq', 'ayesha.student@lums.edu.pk', studentHash, 'user', 'Gulberg III'],
    [2, 'Amina Tariq', 'amina.tariq@lums.edu.pk', studentHash, 'user', 'Gulberg III'],
    [3, 'Razia Amir', 'razia.amir@smogcast.pk', studentHash, 'user', 'DHA Phase 5'],
    [4, 'Fiza Sohail', 'fiza.sohail@smogcast.pk', studentHash, 'user', 'Johar Town'],
    [5, 'Farheen Sohail', 'farheen.sohail@smogcast.pk', studentHash, 'user', 'Model Town'],
    [6, 'SmogCast Admin', 'admin@smogcast.pk', adminHash, 'admin', 'Gulberg III'],
  ];

  for (const [id, name, email, hash, role, primaryZone] of seedUsers) {
    ops.push({
      collection: COLLECTIONS.USERS,
      id,
      data: {
        user_id: id,
        name,
        email,
        password_hash: hash,
        role,
        primary_location_id: locMap.get(primaryZone),
        created_at: isoDaysAgo(45, 10, 0),
      },
    });
  }

  // 3. Saved Locations (12)
  const savedRows = [
    [1, 'Gulberg III', 'Gulberg III', 1, 20],
    [1, 'DHA Phase 5', 'DHA Phase 5', 0, 18],
    [1, 'Johar Town', 'Johar Town', 0, 15],
    [2, 'Gulberg III', 'Gulberg III', 1, 25],
    [2, 'DHA Phase 5', 'DHA Phase 5', 0, 22],
    [2, 'Johar Town', 'Johar Town', 0, 19],
    [6, 'Gulberg III', 'Gulberg III HQ', 1, 30],
    [6, 'DHA Phase 5', 'LUMS Sector K', 0, 29],
    [6, 'Johar Town', 'Expo Center', 0, 28],
    [6, 'Model Town', 'Model Town Park', 0, 27],
    [6, 'Kahna Nau', 'South Industrial', 0, 26],
    [6, 'Cantt / Mall Road', 'Mall Road Axis', 0, 25],
  ];
  savedRows.forEach(([userId, zone, nickname, isPrimary, daysAgo], idx) => {
    const id = idx + 1;
    ops.push({
      collection: COLLECTIONS.SAVED_LOCATIONS,
      id,
      data: {
        saved_id: id,
        user_id: userId,
        location_id: locMap.get(zone),
        nickname,
        is_primary: isPrimary,
        created_at: isoDaysAgo(daysAgo, 11, 30),
      },
    });
  });

  // 4. Air Quality Readings (147 records over 90 days)
  let readingId = 1;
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
      ops.push({
        collection: COLLECTIONS.READINGS,
        id: readingId,
        data: {
          reading_id: readingId,
          location_id: locId,
          aqi,
          pm25,
          pm10,
          temperature: temp,
          humidity,
          recorded_at: isoDaysAgo(daysAgo, 9, 0),
        },
      });
      readingId += 1;
    });
  }
  // Extra afternoon snapshots
  for (const [zone, aqi, pm25, pm10, temp, humidity, daysAgo, hr, min] of [
    ['Gulberg III', 146, 88, 134, 21, 54, 1, 15, 0],
    ['Gulberg III', 262, 179, 245, 12, 83, 1, 8, 0],
    ['DHA Phase 5', 132, 79, 120, 22, 52, 1, 14, 30],
  ]) {
    ops.push({
      collection: COLLECTIONS.READINGS,
      id: readingId,
      data: {
        reading_id: readingId,
        location_id: locMap.get(zone),
        aqi,
        pm25,
        pm10,
        temperature: temp,
        humidity,
        recorded_at: isoDaysAgo(daysAgo, hr, min),
      },
    });
    readingId += 1;
  }

  // 5. Alert Preferences (6)
  for (const [uid, , email] of seedUsers) {
    ops.push({
      collection: COLLECTIONS.ALERT_PREFERENCES,
      id: uid,
      data: {
        pref_id: uid,
        user_id: uid,
        threshold_aqi: email.includes('admin') ? 200 : 150,
        sensitivity_profile: email.includes('admin') ? 'Standard Adult' : 'Sensitive / Asthma',
        spike_warning_enabled: 1,
        commute_brief_enabled: 1,
        weekly_digest_enabled: email.includes('fiza') ? 1 : 0,
        updated_at: isoDaysAgo(2, 8, 0),
      },
    });
  }

  // 6. Forecasts (12)
  const forecastRows = [
    [1, 'Gulberg III', 24, 1, 242, 248, '13:00–16:00 PKT', 'Evening inversion matched campus commute spike.', 1],
    [1, 'DHA Phase 5', 48, 3, 188, 194, '12:00–16:00 PKT', 'Best afternoon jogging window held steady near LUMS.', 3],
    [1, 'Johar Town', 24, 5, 268, 274, '14:00–15:30 PKT', 'Heavy Expo Center traffic raised evening PM2.5.', 5],
    [1, 'Model Town', 24, 7, 208, 214, '12:30–16:00 PKT', 'Park tree cover kept midday drop slightly cleaner.', 7],
    [1, 'Kahna Nau', 48, 10, 329, 342, '14:00–15:30 PKT', 'South industrial corridor spiked after 19:00 PKT.', 10],
    [1, 'Cantt / Mall Road', 24, 12, 219, 226, '13:00–16:00 PKT', 'Morning mist prolonged haze until 11:30 PKT.', 12],
    [2, 'Gulberg III', 24, 1, 242, 248, '13:00–16:00 PKT', 'Saved before evening library walk.', 1],
    [2, 'DHA Phase 5', 48, 3, 188, 194, '12:00–16:00 PKT', 'Afternoon dispersion window accurate within 3%.', 3],
    [2, 'Johar Town', 24, 5, 268, 274, '14:00–15:30 PKT', 'N95 required during morning bus commute.', 5],
    [2, 'Liberty Market', 24, 8, 255, 263, '13:00–16:00 PKT', 'Weekend congestion kept night AQI elevated.', 8],
    [6, 'Gulberg III', 24, 1, 242, 248, '13:00–16:00 PKT', 'Validation benchmark for XGBoost v2.1.', 1],
    [6, 'Bahria Town', 48, 6, 159, 164, '12:00–16:00 PKT', 'Outskirt reference station verification.', 6],
  ];
  forecastRows.forEach(([uid, zone, horizon, targetDays, pred, actual, window, notes, createdDays], idx) => {
    const id = idx + 1;
    ops.push({
      collection: COLLECTIONS.FORECASTS,
      id,
      data: {
        forecast_id: id,
        location_id: locMap.get(zone),
        user_id: uid,
        model_version: 'XGBoost v2.1',
        horizon_hours: horizon,
        target_ts: isoDaysAgo(targetDays, 9, 0),
        predicted_aqi: pred,
        actual_aqi: actual,
        outdoor_window: window || computeOutdoorWindow(pred),
        notes,
        is_archived: 1,
        created_at: isoDaysAgo(createdDays, 14, 0),
      },
    });
  });

  // 7. Notifications (12)
  const notifRows = [
    [1, 'Gulberg III', 'Smog spike predicted after 19:00 PKT', 'AI forecast shows AQI rising above 300 (Very Unhealthy) tonight due to low wind speed.', 'Very Unhealthy', 0, 0],
    [1, 'Johar Town', 'Unhealthy AQI threshold crossed', 'Johar Town reached 274 US AQI — wear a fitted N95/KN95 mask outdoors.', 'Unhealthy', 0, 1],
    [1, 'DHA Phase 5', 'Morning Campus Commute Brief', 'Cleaner afternoon window between 12:00–16:00 PKT (approx. 112 AQI predicted low).', 'Sensitive', 1, 2],
    [1, 'Model Town', 'Weekly Forecast Accuracy Digest', 'Your saved Lahore forecasts achieved 97.4% average match vs. recorded AQI.', 'Moderate', 1, 4],
    [1, 'Kahna Nau', 'Extreme Haze Advisory', 'Kahna Nau crossed 340 US AQI. Avoid prolonged outdoor exposure in South Lahore.', 'Very Unhealthy', 0, 5],
    [1, 'Gulberg III', 'Midday Dispersion Window Open', 'Gulberg III AQI dipped toward 146 US AQI — best window for quick errands.', 'Sensitive', 1, 1],
    [2, 'Gulberg III', 'Smog spike predicted after 19:00 PKT', 'AI forecast shows AQI rising above 300 (Very Unhealthy) tonight.', 'Very Unhealthy', 0, 0],
    [2, 'DHA Phase 5', 'Sensitive threshold warning', 'DHA Phase 5 crossed your 150 AQI personal alert threshold (196 US AQI).', 'Sensitive', 0, 2],
    [2, 'Johar Town', 'Evening Commute Caution', 'PM2.5 expected above 190 µg/m³ after 18:30 PKT.', 'Unhealthy', 1, 3],
    [6, 'Gulberg III', 'XGBoost v2.1 Retrain Complete', 'RMSE improved to 11.4 AQI (R²: 0.91) on 18-month Lahore history.', 'Good', 0, 0],
    [6, 'Kahna Nau', 'High Ingestion Spike Handled', 'Producer-Consumer ring buffer absorbed burst with 0 dropped packets.', 'Moderate', 1, 1],
    [6, 'Model Town', 'Station Sync Verified', 'Model Town Open-Meteo + Weather feed operational (12,840 records).', 'Good', 1, 2],
  ];
  notifRows.forEach(([uid, zone, title, message, severity, isRead, daysAgo], idx) => {
    const id = idx + 1;
    ops.push({
      collection: COLLECTIONS.NOTIFICATIONS,
      id,
      data: {
        notif_id: id,
        user_id: uid,
        location_id: locMap.get(zone),
        title,
        message,
        severity,
        is_read: isRead,
        created_at: isoDaysAgo(daysAgo, 8, 30),
      },
    });
  });

  // 8. Pipeline Logs (12)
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
  pipelineRows.forEach(([eventType, q, readers, model, rmse, mae, r2, status, details, daysAgo], idx) => {
    const id = idx + 1;
    ops.push({
      collection: COLLECTIONS.PIPELINE_LOGS,
      id,
      data: {
        log_id: id,
        event_type: eventType,
        queue_depth: q,
        active_readers: readers,
        model_name: model,
        rmse,
        mae,
        r2_score: r2,
        status,
        details,
        created_at: isoDaysAgo(daysAgo, 9, 15),
      },
    });
  });

  await commitBatches(ops);

  // Save sequential ID counters so future inserts never collide
  await Promise.all([
    setCounter(COLLECTIONS.LOCATIONS, STATIONS.length),
    setCounter(COLLECTIONS.USERS, seedUsers.length),
    setCounter(COLLECTIONS.SAVED_LOCATIONS, savedRows.length),
    setCounter(COLLECTIONS.READINGS, readingId - 1),
    setCounter(COLLECTIONS.ALERT_PREFERENCES, seedUsers.length),
    setCounter(COLLECTIONS.FORECASTS, forecastRows.length),
    setCounter(COLLECTIONS.NOTIFICATIONS, notifRows.length),
    setCounter(COLLECTIONS.PIPELINE_LOGS, pipelineRows.length),
  ]);

  if (!silent) {
    console.log(
      `[Firestore Seed] Successfully seeded 8 Cloud Firestore collections (${ops.length} documents).`
    );
  }
  return true;
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('seedFirestore.js');
if (isDirectRun) {
  seedFirestore({ silent: false }).catch((err) => {
    console.error('[Firestore Seed Error]', err.message);
    process.exit(1);
  });
}
