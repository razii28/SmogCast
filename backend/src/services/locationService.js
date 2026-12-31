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
import { AppError, requireNonEmpty } from '../middleware/validate.js';
import {
  computeOutdoorWindow,
  computePredictedLowPeak,
  formatRelativeSync,
  getSeverity,
} from '../utils/aqiHelpers.js';

function buildLatestReadingsMap(readings) {
  const map = new Map();
  for (const r of readings) {
    const locId = Number(r.location_id);
    const prev = map.get(locId);
    if (
      !prev ||
      new Date(r.recorded_at) > new Date(prev.recorded_at) ||
      (r.recorded_at === prev.recorded_at && Number(r.reading_id) > Number(prev.reading_id))
    ) {
      map.set(locId, r);
    }
  }
  return map;
}

export async function listAllLocations({ search = '', severity = '' } = {}) {
  let rows = [];
  let latestMap = new Map();

  if (isFirebaseConfigured()) {
    const [locs, readings] = await Promise.all([
      getAllDocs(COLLECTIONS.LOCATIONS),
      getAllDocs(COLLECTIONS.READINGS),
    ]);
    rows = locs.sort((a, b) => Number(a.location_id) - Number(b.location_id));
    latestMap = buildLatestReadingsMap(readings);
  } else {
    const db = getDb();
    rows = db.prepare('SELECT * FROM locations ORDER BY location_id ASC').all();
    const readings = db.prepare('SELECT * FROM air_quality_readings').all();
    latestMap = buildLatestReadingsMap(readings);
  }

  const enriched = rows.map((loc) => {
    const reading = latestMap.get(Number(loc.location_id));
    const aqi = reading?.aqi ?? 180;
    const { peak, low } = computePredictedLowPeak(aqi);
    return {
      location_id: loc.location_id,
      city: loc.city,
      zone_name: loc.zone_name,
      sub_label: loc.sub_label,
      latitude: loc.latitude,
      longitude: loc.longitude,
      source: loc.source,
      status: loc.status,
      last_sync_at: loc.last_sync_at,
      last_sync_label: formatRelativeSync(loc.last_sync_at),
      aqi,
      pm25: reading?.pm25 ?? 120,
      pm10: reading?.pm10 ?? 170,
      temperature: reading?.temperature ?? 15,
      humidity: reading?.humidity ?? 72,
      recorded_at: reading?.recorded_at ?? loc.last_sync_at,
      severity: getSeverity(aqi),
      peak_24h: peak,
      low_24h: low,
      safe_window: computeOutdoorWindow(aqi).replace(' PKT', ''),
    };
  });

  const q = search.trim().toLowerCase();
  const sev = severity.trim().toLowerCase();
  return enriched.filter((item) => {
    const matchSearch =
      !q ||
      item.zone_name.toLowerCase().includes(q) ||
      item.city.toLowerCase().includes(q) ||
      item.sub_label.toLowerCase().includes(q);
    const matchSev = !sev || sev === 'all' || item.severity.toLowerCase() === sev;
    return matchSearch && matchSev;
  });
}

export async function listSavedLocations(userId, { search = '', severity = '', filter = 'all' } = {}) {
  const uid = Number(userId);
  let joined = [];

  if (isFirebaseConfigured()) {
    const [savedDocs, locs, readings] = await Promise.all([
      findByField(COLLECTIONS.SAVED_LOCATIONS, 'user_id', uid),
      getAllDocs(COLLECTIONS.LOCATIONS),
      getAllDocs(COLLECTIONS.READINGS),
    ]);
    const locMap = new Map(locs.map((l) => [Number(l.location_id), l]));
    const latestMap = buildLatestReadingsMap(readings);

    joined = savedDocs
      .map((sl) => {
        const loc = locMap.get(Number(sl.location_id));
        if (!loc) return null;
        return {
          ...sl,
          city: loc.city,
          zone_name: loc.zone_name,
          sub_label: loc.sub_label,
          latitude: loc.latitude,
          longitude: loc.longitude,
          source: loc.source,
          status: loc.status,
          last_sync_at: loc.last_sync_at,
          _reading: latestMap.get(Number(sl.location_id)),
        };
      })
      .filter(Boolean)
      .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || Number(a.saved_id) - Number(b.saved_id));
  } else {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT sl.saved_id, sl.user_id, sl.location_id, sl.nickname, sl.is_primary, sl.created_at,
                l.city, l.zone_name, l.sub_label, l.latitude, l.longitude, l.source, l.status, l.last_sync_at
         FROM saved_locations sl
         JOIN locations l ON l.location_id = sl.location_id
         WHERE sl.user_id = ?
         ORDER BY sl.is_primary DESC, sl.saved_id ASC`
      )
      .all(uid);
    const readings = db.prepare('SELECT * FROM air_quality_readings').all();
    const latestMap = buildLatestReadingsMap(readings);
    joined = rows.map((r) => ({ ...r, _reading: latestMap.get(Number(r.location_id)) }));
  }

  const enriched = joined.map(({ _reading: reading, ...row }) => {
    const aqi = reading?.aqi ?? 200;
    const { peak, low } = computePredictedLowPeak(aqi);
    return {
      ...row,
      is_primary: Boolean(row.is_primary),
      aqi,
      pm25: reading?.pm25 ?? 128,
      pm10: reading?.pm10 ?? 186,
      temperature: reading?.temperature ?? 14,
      humidity: reading?.humidity ?? 75,
      recorded_at: reading?.recorded_at ?? row.last_sync_at,
      severity: getSeverity(aqi),
      peak_24h: peak,
      low_24h: low,
      safe_window: computeOutdoorWindow(aqi).replace(' PKT', '').replace('–', '-').slice(0, 5) + 'h',
      safe_window_full: computeOutdoorWindow(aqi),
    };
  });

  const q = search.trim().toLowerCase();
  const sev = severity.trim().toLowerCase();
  const f = filter.trim().toLowerCase();
  return enriched.filter((item) => {
    const matchSearch =
      !q ||
      item.nickname.toLowerCase().includes(q) ||
      item.zone_name.toLowerCase().includes(q) ||
      item.city.toLowerCase().includes(q) ||
      item.sub_label.toLowerCase().includes(q);
    const matchSev = !sev || sev === 'all' || item.severity.toLowerCase() === sev;
    const matchFilter =
      f === 'all' || (f === 'primary' && item.is_primary) || (f === 'high_risk' && item.aqi >= 200);
    return matchSearch && matchSev && matchFilter;
  });
}

export async function addSavedLocation(userId, { locationId, nickname, isPrimary = false }) {
  const uid = Number(userId);
  const locId = Number(locationId);

  if (isFirebaseConfigured()) {
    const location = await getDocById(COLLECTIONS.LOCATIONS, locId);
    if (!location) throw new AppError('Monitoring station not found.', 404);

    const existingList = await findByField(COLLECTIONS.SAVED_LOCATIONS, 'user_id', uid);
    if (existingList.some((s) => Number(s.location_id) === locId)) {
      throw new AppError(`${location.zone_name} is already pinned to your saved locations.`, 409);
    }

    const cleanNick = nickname && nickname.trim() ? nickname.trim() : location.zone_name;
    const shouldBePrimary = Boolean(isPrimary) || existingList.length === 0;

    if (shouldBePrimary) {
      await Promise.all(
        existingList.map((s) => updateDocById(COLLECTIONS.SAVED_LOCATIONS, s.saved_id, { is_primary: 0 }))
      );
      await updateDocById(COLLECTIONS.USERS, uid, { primary_location_id: locId });
    }

    const created = await insertDoc(COLLECTIONS.SAVED_LOCATIONS, 'saved_id', {
      user_id: uid,
      location_id: locId,
      nickname: cleanNick,
      is_primary: shouldBePrimary ? 1 : 0,
      created_at: new Date().toISOString(),
    });
    const list = await listSavedLocations(uid);
    return list.find((item) => item.saved_id === created.saved_id);
  }

  // SQLite path
  const db = getDb();
  const location = db.prepare('SELECT * FROM locations WHERE location_id = ?').get(locId);
  if (!location) throw new AppError('Monitoring station not found.', 404);

  const dup = db
    .prepare('SELECT saved_id FROM saved_locations WHERE user_id = ? AND location_id = ?')
    .get(uid, locId);
  if (dup) throw new AppError(`${location.zone_name} is already pinned to your saved locations.`, 409);

  const cleanNick = nickname && nickname.trim() ? nickname.trim() : location.zone_name;
  const count = db.prepare('SELECT COUNT(*) AS cnt FROM saved_locations WHERE user_id = ?').get(uid).cnt;
  const shouldBePrimary = Boolean(isPrimary) || count === 0;

  db.exec('BEGIN TRANSACTION;');
  try {
    if (shouldBePrimary) {
      db.prepare('UPDATE saved_locations SET is_primary = 0 WHERE user_id = ?').run(uid);
      db.prepare('UPDATE users SET primary_location_id = ? WHERE user_id = ?').run(locId, uid);
    }
    const res = db
      .prepare(
        `INSERT INTO saved_locations (user_id, location_id, nickname, is_primary, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(uid, locId, cleanNick, shouldBePrimary ? 1 : 0, new Date().toISOString());
    db.exec('COMMIT;');
    const list = await listSavedLocations(uid);
    return list.find((item) => item.saved_id === Number(res.lastInsertRowid));
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export async function updateSavedLocation(userId, savedId, { nickname, isPrimary }) {
  const uid = Number(userId);
  const id = Number(savedId);

  if (isFirebaseConfigured()) {
    const existing = await getDocById(COLLECTIONS.SAVED_LOCATIONS, id);
    if (!existing || Number(existing.user_id) !== uid) {
      throw new AppError('Saved location not found or access denied.', 404);
    }

    const nextNick = nickname !== undefined ? requireNonEmpty(nickname, 'Station nickname') : existing.nickname;
    const nextPrimary = isPrimary !== undefined ? (isPrimary ? 1 : 0) : existing.is_primary;

    if (nextPrimary === 1) {
      const allSaved = await findByField(COLLECTIONS.SAVED_LOCATIONS, 'user_id', uid);
      await Promise.all(
        allSaved
          .filter((s) => Number(s.saved_id) !== id)
          .map((s) => updateDocById(COLLECTIONS.SAVED_LOCATIONS, s.saved_id, { is_primary: 0 }))
      );
      await updateDocById(COLLECTIONS.USERS, uid, { primary_location_id: existing.location_id });
    }
    await updateDocById(COLLECTIONS.SAVED_LOCATIONS, id, { nickname: nextNick, is_primary: nextPrimary });
    const list = await listSavedLocations(uid);
    return list.find((item) => item.saved_id === id);
  }

  // SQLite path
  const db = getDb();
  const existing = db.prepare('SELECT * FROM saved_locations WHERE saved_id = ? AND user_id = ?').get(id, uid);
  if (!existing) throw new AppError('Saved location not found or access denied.', 404);

  const nextNick = nickname !== undefined ? requireNonEmpty(nickname, 'Station nickname') : existing.nickname;
  const nextPrimary = isPrimary !== undefined ? (isPrimary ? 1 : 0) : existing.is_primary;

  db.exec('BEGIN TRANSACTION;');
  try {
    if (nextPrimary === 1) {
      db.prepare('UPDATE saved_locations SET is_primary = 0 WHERE user_id = ?').run(uid);
      db.prepare('UPDATE users SET primary_location_id = ? WHERE user_id = ?').run(existing.location_id, uid);
    }
    db.prepare('UPDATE saved_locations SET nickname = ?, is_primary = ? WHERE saved_id = ? AND user_id = ?').run(
      nextNick,
      nextPrimary,
      id,
      uid
    );
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  const list = await listSavedLocations(uid);
  return list.find((item) => item.saved_id === id);
}

export async function deleteSavedLocation(userId, savedId) {
  const uid = Number(userId);
  const id = Number(savedId);

  if (isFirebaseConfigured()) {
    const existing = await getDocById(COLLECTIONS.SAVED_LOCATIONS, id);
    if (!existing || Number(existing.user_id) !== uid) {
      throw new AppError('Saved location not found or access denied.', 404);
    }
    await deleteDocById(COLLECTIONS.SAVED_LOCATIONS, id);

    if (existing.is_primary) {
      const remaining = (await findByField(COLLECTIONS.SAVED_LOCATIONS, 'user_id', uid)).sort(
        (a, b) => Number(a.saved_id) - Number(b.saved_id)
      );
      if (remaining.length > 0) {
        await updateDocById(COLLECTIONS.SAVED_LOCATIONS, remaining[0].saved_id, { is_primary: 1 });
        await updateDocById(COLLECTIONS.USERS, uid, { primary_location_id: remaining[0].location_id });
      } else {
        await updateDocById(COLLECTIONS.USERS, uid, { primary_location_id: null });
      }
    }
    return { deletedId: id };
  }

  // SQLite path
  const db = getDb();
  const existing = db.prepare('SELECT * FROM saved_locations WHERE saved_id = ? AND user_id = ?').get(id, uid);
  if (!existing) throw new AppError('Saved location not found or access denied.', 404);

  db.exec('BEGIN TRANSACTION;');
  try {
    db.prepare('DELETE FROM saved_locations WHERE saved_id = ? AND user_id = ?').run(id, uid);
    if (existing.is_primary) {
      const replacement = db
        .prepare('SELECT saved_id, location_id FROM saved_locations WHERE user_id = ? ORDER BY saved_id ASC LIMIT 1')
        .get(uid);
      if (replacement) {
        db.prepare('UPDATE saved_locations SET is_primary = 1 WHERE saved_id = ?').run(replacement.saved_id);
        db.prepare('UPDATE users SET primary_location_id = ? WHERE user_id = ?').run(replacement.location_id, uid);
      } else {
        db.prepare('UPDATE users SET primary_location_id = NULL WHERE user_id = ?').run(uid);
      }
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return { deletedId: id };
}
