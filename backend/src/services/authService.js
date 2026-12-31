import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getDb } from '../config/database.js';
import { env } from '../config/env.js';
import { isFirebaseConfigured } from '../config/firebase.js';
import {
  COLLECTIONS,
  findByField,
  findOneByField,
  getAllDocs,
  getDocById,
  insertDoc,
  setDocWithId,
  updateDocById,
} from '../db/firestoreHelper.js';
import { AppError, isValidEmail, requireNonEmpty } from '../middleware/validate.js';

function signToken(user) {
  return jwt.sign({ sub: user.user_id, role: user.role, email: user.email }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

async function hydrateUserProfile(userId) {
  if (isFirebaseConfigured()) {
    const uid = Number(userId);
    const userDoc = await getDocById(COLLECTIONS.USERS, uid);
    if (!userDoc) return null;

    const [locDoc, savedList, forecastList, notifList] = await Promise.all([
      userDoc.primary_location_id ? getDocById(COLLECTIONS.LOCATIONS, userDoc.primary_location_id) : null,
      findByField(COLLECTIONS.SAVED_LOCATIONS, 'user_id', uid),
      findByField(COLLECTIONS.FORECASTS, 'user_id', uid),
      findByField(COLLECTIONS.NOTIFICATIONS, 'user_id', uid),
    ]);

    const { password_hash, ...safe } = userDoc;
    return {
      ...safe,
      primary_station_name: locDoc?.zone_name || null,
      primary_station_label: locDoc?.sub_label || null,
      saved_locations_count: savedList.length,
      saved_forecasts_count: forecastList.filter((f) => f.is_archived).length,
      unread_notifications_count: notifList.filter((n) => !n.is_read).length,
    };
  }

  const db = getDb();
  const user = db
    .prepare(
      `SELECT u.user_id, u.name, u.email, u.role, u.primary_location_id, u.created_at,
              l.zone_name AS primary_station_name, l.sub_label AS primary_station_label,
              (SELECT COUNT(*) FROM saved_locations sl WHERE sl.user_id = u.user_id) AS saved_locations_count,
              (SELECT COUNT(*) FROM forecasts f WHERE f.user_id = u.user_id AND f.is_archived = 1) AS saved_forecasts_count,
              (SELECT COUNT(*) FROM notifications n WHERE n.user_id = u.user_id AND n.is_read = 0) AS unread_notifications_count
       FROM users u
       LEFT JOIN locations l ON l.location_id = u.primary_location_id
       WHERE u.user_id = ?`
    )
    .get(userId);
  return user || null;
}

export async function registerUser({ name, email, password, primaryLocationId, optInAlerts = true }) {
  const cleanName = requireNonEmpty(name, 'Full name');
  const cleanEmail = requireNonEmpty(email, 'Email address').toLowerCase();

  if (!isValidEmail(cleanEmail)) {
    throw new AppError('Please enter a valid email address.', 400);
  }
  if (typeof password !== 'string' || password.length < 8) {
    throw new AppError('Password must be at least 8 characters long.', 400);
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const now = new Date().toISOString();

  if (isFirebaseConfigured()) {
    const existing = await findOneByField(COLLECTIONS.USERS, 'email', cleanEmail);
    if (existing) throw new AppError('An account with this email already exists.', 409);

    let locId = primaryLocationId ? Number(primaryLocationId) : null;
    let station = null;
    if (locId) {
      station = await getDocById(COLLECTIONS.LOCATIONS, locId);
      if (!station) throw new AppError('Selected primary station does not exist.', 400);
    } else {
      const locs = await getAllDocs(COLLECTIONS.LOCATIONS);
      station = locs.find((l) => l.zone_name === 'Gulberg III') || locs[0] || null;
      locId = station?.location_id ?? null;
    }

    const createdUser = await insertDoc(COLLECTIONS.USERS, 'user_id', {
      name: cleanName,
      email: cleanEmail,
      password_hash: passwordHash,
      role: 'user',
      primary_location_id: locId,
      created_at: now,
    });
    const userId = createdUser.user_id;

    if (locId) {
      await insertDoc(COLLECTIONS.SAVED_LOCATIONS, 'saved_id', {
        user_id: userId,
        location_id: locId,
        nickname: station?.zone_name || 'Primary Station',
        is_primary: 1,
        created_at: now,
      });
    }

    await setDocWithId(COLLECTIONS.ALERT_PREFERENCES, userId, {
      pref_id: userId,
      user_id: userId,
      threshold_aqi: optInAlerts ? 200 : 250,
      sensitivity_profile: 'Sensitive / Asthma',
      spike_warning_enabled: optInAlerts ? 1 : 0,
      commute_brief_enabled: 1,
      weekly_digest_enabled: 0,
      updated_at: now,
    });

    if (optInAlerts && locId) {
      await insertDoc(COLLECTIONS.NOTIFICATIONS, 'notif_id', {
        user_id: userId,
        location_id: locId,
        title: 'Welcome to SmogCast Lahore',
        message: `Smog alerts are enabled for ${station?.zone_name || 'your primary station'} when AI forecasts exceed 200 AQI.`,
        severity: 'Good',
        is_read: 0,
        created_at: now,
      });
    }

    const user = await hydrateUserProfile(userId);
    return { token: signToken(user), user };
  }

  // SQLite path
  const db = getDb();
  const existing = db.prepare('SELECT user_id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) throw new AppError('An account with this email already exists.', 409);

  let locId = primaryLocationId ? Number(primaryLocationId) : null;
  if (locId) {
    const loc = db.prepare('SELECT location_id FROM locations WHERE location_id = ?').get(locId);
    if (!loc) throw new AppError('Selected primary station does not exist.', 400);
  } else {
    const defaultLoc =
      db.prepare("SELECT location_id FROM locations WHERE zone_name = 'Gulberg III'").get() ||
      db.prepare('SELECT location_id FROM locations LIMIT 1').get();
    locId = defaultLoc?.location_id ?? null;
  }

  db.exec('BEGIN TRANSACTION;');
  let userId;
  try {
    const result = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, role, primary_location_id, created_at)
         VALUES (?, ?, ?, 'user', ?, ?)`
      )
      .run(cleanName, cleanEmail, passwordHash, locId, now);
    userId = Number(result.lastInsertRowid);

    if (locId) {
      const station = db.prepare('SELECT zone_name FROM locations WHERE location_id = ?').get(locId);
      db.prepare(
        `INSERT OR IGNORE INTO saved_locations (user_id, location_id, nickname, is_primary, created_at)
         VALUES (?, ?, ?, 1, ?)`
      ).run(userId, locId, station?.zone_name || 'Primary Station', now);
    }

    db.prepare(
      `INSERT INTO alert_preferences
         (user_id, threshold_aqi, sensitivity_profile, spike_warning_enabled, commute_brief_enabled, weekly_digest_enabled, updated_at)
       VALUES (?, ?, 'Sensitive / Asthma', ?, 1, 0, ?)`
    ).run(userId, optInAlerts ? 200 : 250, optInAlerts ? 1 : 0, now);

    if (optInAlerts && locId) {
      const station = db.prepare('SELECT zone_name FROM locations WHERE location_id = ?').get(locId);
      db.prepare(
        `INSERT INTO notifications (user_id, location_id, title, message, severity, is_read, created_at)
         VALUES (?, ?, ?, ?, 'Good', 0, ?)`
      ).run(
        userId,
        locId,
        'Welcome to SmogCast Lahore',
        `Smog alerts are enabled for ${station?.zone_name || 'your primary station'} when AI forecasts exceed 200 AQI.`,
        now
      );
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  const user = await hydrateUserProfile(userId);
  return { token: signToken(user), user };
}

export async function loginUser({ email, password }) {
  const cleanEmail = requireNonEmpty(email, 'Email address').toLowerCase();
  if (typeof password !== 'string' || password.length === 0) {
    throw new AppError('Password is required.', 400);
  }

  let row = null;
  if (isFirebaseConfigured()) {
    row = await findOneByField(COLLECTIONS.USERS, 'email', cleanEmail);
  } else {
    const db = getDb();
    row = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  }

  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    throw new AppError('Invalid email or password.', 401);
  }

  const user = await hydrateUserProfile(row.user_id);
  return { token: signToken(user), user };
}

export async function getProfile(userId) {
  const user = await hydrateUserProfile(userId);
  if (!user) throw new AppError('User not found.', 404);
  return user;
}

export async function updateProfile(userId, { name, email, primaryLocationId }) {
  const uid = Number(userId);

  if (isFirebaseConfigured()) {
    const current = await getDocById(COLLECTIONS.USERS, uid);
    if (!current) throw new AppError('User not found.', 404);

    const nextName = name !== undefined ? requireNonEmpty(name, 'Full name') : current.name;
    const nextEmail = email !== undefined ? requireNonEmpty(email, 'Email address').toLowerCase() : current.email;
    if (!isValidEmail(nextEmail)) throw new AppError('Please provide a valid email address.', 400);

    if (nextEmail !== current.email) {
      const dup = await findOneByField(COLLECTIONS.USERS, 'email', nextEmail);
      if (dup && Number(dup.user_id) !== uid) {
        throw new AppError('That email address is already registered.', 409);
      }
    }

    let nextPrimary = current.primary_location_id;
    if (primaryLocationId !== undefined && primaryLocationId !== null && primaryLocationId !== '') {
      const loc = await getDocById(COLLECTIONS.LOCATIONS, Number(primaryLocationId));
      if (!loc) throw new AppError('Selected station does not exist.', 400);
      nextPrimary = loc.location_id;

      const userSaved = await findByField(COLLECTIONS.SAVED_LOCATIONS, 'user_id', uid);
      let foundMatch = false;
      await Promise.all(
        userSaved.map((s) => {
          const isMatch = Number(s.location_id) === Number(loc.location_id);
          if (isMatch) foundMatch = true;
          return updateDocById(COLLECTIONS.SAVED_LOCATIONS, s.saved_id, { is_primary: isMatch ? 1 : 0 });
        })
      );
      if (!foundMatch) {
        await insertDoc(COLLECTIONS.SAVED_LOCATIONS, 'saved_id', {
          user_id: uid,
          location_id: loc.location_id,
          nickname: loc.zone_name,
          is_primary: 1,
          created_at: new Date().toISOString(),
        });
      }
    }

    await updateDocById(COLLECTIONS.USERS, uid, {
      name: nextName,
      email: nextEmail,
      primary_location_id: nextPrimary,
    });
    return hydrateUserProfile(uid);
  }

  // SQLite path
  const db = getDb();
  const current = db.prepare('SELECT * FROM users WHERE user_id = ?').get(uid);
  if (!current) throw new AppError('User not found.', 404);

  const nextName = name !== undefined ? requireNonEmpty(name, 'Full name') : current.name;
  const nextEmail = email !== undefined ? requireNonEmpty(email, 'Email address').toLowerCase() : current.email;
  if (!isValidEmail(nextEmail)) throw new AppError('Please provide a valid email address.', 400);

  if (nextEmail !== current.email) {
    const dup = db.prepare('SELECT user_id FROM users WHERE email = ? AND user_id != ?').get(nextEmail, uid);
    if (dup) throw new AppError('That email address is already registered.', 409);
  }

  let nextPrimary = current.primary_location_id;
  if (primaryLocationId !== undefined && primaryLocationId !== null && primaryLocationId !== '') {
    const loc = db.prepare('SELECT location_id, zone_name FROM locations WHERE location_id = ?').get(Number(primaryLocationId));
    if (!loc) throw new AppError('Selected station does not exist.', 400);
    nextPrimary = loc.location_id;

    db.prepare('UPDATE saved_locations SET is_primary = 0 WHERE user_id = ?').run(uid);
    const saved = db.prepare('SELECT saved_id FROM saved_locations WHERE user_id = ? AND location_id = ?').get(uid, loc.location_id);
    if (saved) {
      db.prepare('UPDATE saved_locations SET is_primary = 1 WHERE saved_id = ?').run(saved.saved_id);
    } else {
      db.prepare(
        `INSERT INTO saved_locations (user_id, location_id, nickname, is_primary, created_at)
         VALUES (?, ?, ?, 1, ?)`
      ).run(uid, loc.location_id, loc.zone_name, new Date().toISOString());
    }
  }

  db.prepare('UPDATE users SET name = ?, email = ?, primary_location_id = ? WHERE user_id = ?').run(
    nextName,
    nextEmail,
    nextPrimary,
    uid
  );
  return hydrateUserProfile(uid);
}
