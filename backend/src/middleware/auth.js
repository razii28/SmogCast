import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getDb } from '../config/database.js';
import { isFirebaseConfigured } from '../config/firebase.js';
import { COLLECTIONS, getDocById } from '../db/firestoreHelper.js';

export async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please log in to continue.',
    });
  }

  const token = header.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Missing authentication token.',
    });
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    let user = null;

    if (isFirebaseConfigured()) {
      const doc = await getDocById(COLLECTIONS.USERS, payload.sub);
      if (doc) {
        const { password_hash, ...safeUser } = doc;
        user = safeUser;
      }
    } else {
      const db = getDb();
      user = db
        .prepare(
          'SELECT user_id, name, email, role, primary_location_id, created_at FROM users WHERE user_id = ?'
        )
        .get(payload.sub);
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Account not found or session expired.',
      });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired session token. Please sign in again.',
    });
  }
}
