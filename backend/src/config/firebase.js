import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { env } from './env.js';

let firestoreInstance = null;
let initError = null;

function normalizePrivateKey(rawKey) {
  if (!rawKey) return '';
  let key = String(rawKey).trim();
  // Remove trailing comma copied from JSON
  while (key.endsWith(',')) key = key.slice(0, -1).trim();
  // Remove surrounding quotes
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
    key = key.slice(1, -1);
  }
  key = key.replace(/\\n/g, '\n').trim();
  // Extract valid PEM block if extra leading/trailing chars remain
  const start = key.indexOf('-----BEGIN PRIVATE KEY-----');
  const end = key.indexOf('-----END PRIVATE KEY-----');
  if (start !== -1 && end !== -1) {
    key = key.slice(start, end + '-----END PRIVATE KEY-----'.length) + '\n';
  }
  return key;
}

export function isFirebaseConfigured() {
  return (
    env.dbDriver === 'firebase' &&
    Boolean(env.firebase.projectId) &&
    Boolean(env.firebase.clientEmail) &&
    Boolean(env.firebase.privateKey)
  );
}

export function isFirestoreActive() {
  return isFirebaseConfigured() && !initError;
}

export function getFirestoreDb() {
  if (firestoreInstance) return firestoreInstance;
  if (!isFirebaseConfigured()) {
    throw new Error(
      'Firebase Firestore is not configured. Check DB_DRIVER=firebase and FIREBASE_* values in backend/.env.'
    );
  }

  try {
    if (getApps().length === 0) {
      initializeApp({
        credential: cert({
          projectId: env.firebase.projectId.trim(),
          clientEmail: env.firebase.clientEmail.trim(),
          privateKey: normalizePrivateKey(env.firebase.privateKey),
        }),
      });
    }
    firestoreInstance = getFirestore();
    firestoreInstance.settings({ ignoreUndefinedProperties: true });
    initError = null;
    return firestoreInstance;
  } catch (err) {
    initError = err.message;
    throw new Error(`Failed to initialize Firebase Admin SDK: ${err.message}`);
  }
}

export function getFirebaseStatus() {
  const configured = isFirebaseConfigured();
  return {
    configured,
    activeDriver: configured && !initError ? 'firebase' : 'sqlite',
    projectId: env.firebase.projectId || null,
    error: initError,
    note: configured
      ? initError
        ? `Firebase initialization error: ${initError}`
        : `Connected to Cloud Firestore (project: ${env.firebase.projectId}).`
      : 'Running on local normalized SQLite (8 tables, PK/FK enforced). Set DB_DRIVER=firebase in backend/.env to enable Firestore.',
  };
}
