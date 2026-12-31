import { getDb } from '../config/database.js';
import { isFirebaseConfigured } from '../config/firebase.js';
import {
  COLLECTIONS,
  deleteDocById,
  findByField,
  getAllDocs,
  getDocById,
  insertDoc,
  setDocWithId,
  updateDocById,
} from '../db/firestoreHelper.js';
import { AppError, parseIntInRange, requireNonEmpty } from '../middleware/validate.js';

const VALID_PROFILES = ['Standard Adult', 'Sensitive / Asthma', 'Outdoor Runner / Cyclist'];
const VALID_SEVERITIES = ['Good', 'Moderate', 'Sensitive', 'Unhealthy', 'Very Unhealthy'];

export async function getAlertPreferences(userId) {
  const uid = Number(userId);
  if (isFirebaseConfigured()) {
    let pref = await getDocById(COLLECTIONS.ALERT_PREFERENCES, uid);
    if (!pref) {
      pref = {
        pref_id: uid,
        user_id: uid,
        threshold_aqi: 150,
        sensitivity_profile: 'Sensitive / Asthma',
        spike_warning_enabled: 1,
        commute_brief_enabled: 1,
        weekly_digest_enabled: 0,
        updated_at: new Date().toISOString(),
      };
      await setDocWithId(COLLECTIONS.ALERT_PREFERENCES, uid, pref);
    }
    return {
      ...pref,
      spike_warning_enabled: Boolean(pref.spike_warning_enabled),
      commute_brief_enabled: Boolean(pref.commute_brief_enabled),
      weekly_digest_enabled: Boolean(pref.weekly_digest_enabled),
    };
  }

  const db = getDb();
  let pref = db.prepare('SELECT * FROM alert_preferences WHERE user_id = ?').get(uid);
  if (!pref) {
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO alert_preferences
         (user_id, threshold_aqi, sensitivity_profile, spike_warning_enabled, commute_brief_enabled, weekly_digest_enabled, updated_at)
       VALUES (?, 150, 'Sensitive / Asthma', 1, 1, 0, ?)`
    ).run(uid, now);
    pref = db.prepare('SELECT * FROM alert_preferences WHERE user_id = ?').get(uid);
  }
  return {
    ...pref,
    spike_warning_enabled: Boolean(pref.spike_warning_enabled),
    commute_brief_enabled: Boolean(pref.commute_brief_enabled),
    weekly_digest_enabled: Boolean(pref.weekly_digest_enabled),
  };
}

export async function updateAlertPreferences(userId, payload) {
  const uid = Number(userId);
  const current = await getAlertPreferences(uid);

  const thresholdAqi =
    payload.threshold_aqi !== undefined
      ? parseIntInRange(payload.threshold_aqi, 'AQI Threshold', 50, 500)
      : current.threshold_aqi;
  const sensitivityProfile =
    payload.sensitivity_profile !== undefined ? String(payload.sensitivity_profile) : current.sensitivity_profile;

  if (!VALID_PROFILES.includes(sensitivityProfile)) {
    throw new AppError('Invalid health sensitivity profile.', 400);
  }

  const spikeWarning =
    payload.spike_warning_enabled !== undefined ? Boolean(payload.spike_warning_enabled) : current.spike_warning_enabled;
  const commuteBrief =
    payload.commute_brief_enabled !== undefined ? Boolean(payload.commute_brief_enabled) : current.commute_brief_enabled;
  const weeklyDigest =
    payload.weekly_digest_enabled !== undefined ? Boolean(payload.weekly_digest_enabled) : current.weekly_digest_enabled;
  const updatedAt = new Date().toISOString();

  if (isFirebaseConfigured()) {
    await updateDocById(COLLECTIONS.ALERT_PREFERENCES, uid, {
      threshold_aqi: thresholdAqi,
      sensitivity_profile: sensitivityProfile,
      spike_warning_enabled: spikeWarning ? 1 : 0,
      commute_brief_enabled: commuteBrief ? 1 : 0,
      weekly_digest_enabled: weeklyDigest ? 1 : 0,
      updated_at: updatedAt,
    });
    return getAlertPreferences(uid);
  }

  const db = getDb();
  db.prepare(
    `UPDATE alert_preferences
     SET threshold_aqi = ?, sensitivity_profile = ?, spike_warning_enabled = ?,
         commute_brief_enabled = ?, weekly_digest_enabled = ?, updated_at = ?
     WHERE user_id = ?`
  ).run(thresholdAqi, sensitivityProfile, spikeWarning ? 1 : 0, commuteBrief ? 1 : 0, weeklyDigest ? 1 : 0, updatedAt, uid);

  return getAlertPreferences(uid);
}

export async function listNotifications(userId, { search = '', severity = '', status = 'all' } = {}) {
  const uid = Number(userId);
  let rows = [];

  if (isFirebaseConfigured()) {
    const [notifs, locs] = await Promise.all([
      findByField(COLLECTIONS.NOTIFICATIONS, 'user_id', uid),
      getAllDocs(COLLECTIONS.LOCATIONS),
    ]);
    const locMap = new Map(locs.map((l) => [Number(l.location_id), l.zone_name]));
    rows = notifs
      .map((n) => ({ ...n, station_name: n.location_id ? locMap.get(Number(n.location_id)) || null : null }))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at) || Number(b.notif_id) - Number(a.notif_id));
  } else {
    const db = getDb();
    rows = db
      .prepare(
        `SELECT n.*, l.zone_name AS station_name
         FROM notifications n
         LEFT JOIN locations l ON l.location_id = n.location_id
         WHERE n.user_id = ?
         ORDER BY n.created_at DESC, n.notif_id DESC`
      )
      .all(uid);
  }

  const q = search.trim().toLowerCase();
  const sev = severity.trim().toLowerCase();
  const st = status.trim().toLowerCase();
  return rows
    .map((r) => ({ ...r, is_read: Boolean(r.is_read) }))
    .filter((item) => {
      const matchSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q) ||
        (item.station_name || '').toLowerCase().includes(q);
      const matchSev = !sev || sev === 'all' || item.severity.toLowerCase() === sev;
      const matchStatus = st === 'all' || (st === 'unread' && !item.is_read) || (st === 'read' && item.is_read);
      return matchSearch && matchSev && matchStatus;
    });
}

export async function createNotification(userId, { locationId = null, title, message, severity = 'Sensitive' }) {
  const uid = Number(userId);
  const cleanTitle = requireNonEmpty(title, 'Alert title');
  const cleanMsg = requireNonEmpty(message, 'Alert message');
  if (!VALID_SEVERITIES.includes(severity)) throw new AppError('Invalid severity tier.', 400);

  const locId = locationId ? Number(locationId) : null;
  const now = new Date().toISOString();

  if (isFirebaseConfigured()) {
    let stationName = null;
    if (locId) {
      const loc = await getDocById(COLLECTIONS.LOCATIONS, locId);
      if (!loc) throw new AppError('Selected station does not exist.', 400);
      stationName = loc.zone_name;
    }
    const created = await insertDoc(COLLECTIONS.NOTIFICATIONS, 'notif_id', {
      user_id: uid,
      location_id: locId,
      title: cleanTitle,
      message: cleanMsg,
      severity,
      is_read: 0,
      created_at: now,
    });
    return { ...created, is_read: false, station_name: stationName };
  }

  const db = getDb();
  if (locId) {
    const loc = db.prepare('SELECT location_id FROM locations WHERE location_id = ?').get(locId);
    if (!loc) throw new AppError('Selected station does not exist.', 400);
  }
  const res = db
    .prepare(
      `INSERT INTO notifications (user_id, location_id, title, message, severity, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?)`
    )
    .run(uid, locId, cleanTitle, cleanMsg, severity, now);
  return db
    .prepare(
      `SELECT n.*, l.zone_name AS station_name
       FROM notifications n LEFT JOIN locations l ON l.location_id = n.location_id
       WHERE n.notif_id = ?`
    )
    .get(Number(res.lastInsertRowid));
}

export async function updateNotification(userId, notifId, payload) {
  const uid = Number(userId);
  const id = Number(notifId);

  if (isFirebaseConfigured()) {
    const existing = await getDocById(COLLECTIONS.NOTIFICATIONS, id);
    if (!existing || Number(existing.user_id) !== uid) {
      throw new AppError('Notification not found or access denied.', 404);
    }
    const nextTitle = payload.title !== undefined ? requireNonEmpty(payload.title, 'Alert title') : existing.title;
    const nextMsg = payload.message !== undefined ? requireNonEmpty(payload.message, 'Alert message') : existing.message;
    const nextSeverity = payload.severity !== undefined ? String(payload.severity) : existing.severity;
    if (!VALID_SEVERITIES.includes(nextSeverity)) throw new AppError('Invalid severity tier.', 400);
    const nextRead = payload.is_read !== undefined ? (payload.is_read ? 1 : 0) : existing.is_read;

    const updated = await updateDocById(COLLECTIONS.NOTIFICATIONS, id, {
      title: nextTitle,
      message: nextMsg,
      severity: nextSeverity,
      is_read: nextRead,
    });
    const loc = updated.location_id ? await getDocById(COLLECTIONS.LOCATIONS, updated.location_id) : null;
    return { ...updated, is_read: Boolean(updated.is_read), station_name: loc?.zone_name || null };
  }

  const db = getDb();
  const existing = db.prepare('SELECT * FROM notifications WHERE notif_id = ? AND user_id = ?').get(id, uid);
  if (!existing) throw new AppError('Notification not found or access denied.', 404);

  const nextTitle = payload.title !== undefined ? requireNonEmpty(payload.title, 'Alert title') : existing.title;
  const nextMsg = payload.message !== undefined ? requireNonEmpty(payload.message, 'Alert message') : existing.message;
  const nextSeverity = payload.severity !== undefined ? String(payload.severity) : existing.severity;
  if (!VALID_SEVERITIES.includes(nextSeverity)) throw new AppError('Invalid severity tier.', 400);
  const nextRead = payload.is_read !== undefined ? (payload.is_read ? 1 : 0) : existing.is_read;

  db.prepare(
    `UPDATE notifications SET title = ?, message = ?, severity = ?, is_read = ? WHERE notif_id = ? AND user_id = ?`
  ).run(nextTitle, nextMsg, nextSeverity, nextRead, id, uid);
  const updated = db
    .prepare(
      `SELECT n.*, l.zone_name AS station_name
       FROM notifications n LEFT JOIN locations l ON l.location_id = n.location_id
       WHERE n.notif_id = ?`
    )
    .get(id);
  return { ...updated, is_read: Boolean(updated.is_read) };
}

export async function markAllNotificationsRead(userId) {
  const uid = Number(userId);
  if (isFirebaseConfigured()) {
    const list = await findByField(COLLECTIONS.NOTIFICATIONS, 'user_id', uid);
    await Promise.all(
      list.filter((n) => !n.is_read).map((n) => updateDocById(COLLECTIONS.NOTIFICATIONS, n.notif_id, { is_read: 1 }))
    );
    return { updated: true };
  }

  const db = getDb();
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(uid);
  return { updated: true };
}

export async function deleteNotification(userId, notifId) {
  const uid = Number(userId);
  const id = Number(notifId);

  if (isFirebaseConfigured()) {
    const existing = await getDocById(COLLECTIONS.NOTIFICATIONS, id);
    if (!existing || Number(existing.user_id) !== uid) {
      throw new AppError('Notification not found or access denied.', 404);
    }
    return deleteDocById(COLLECTIONS.NOTIFICATIONS, id);
  }

  const db = getDb();
  const existing = db.prepare('SELECT notif_id FROM notifications WHERE notif_id = ? AND user_id = ?').get(id, uid);
  if (!existing) throw new AppError('Notification not found or access denied.', 404);
  db.prepare('DELETE FROM notifications WHERE notif_id = ? AND user_id = ?').run(id, uid);
  return { deletedId: id };
}
