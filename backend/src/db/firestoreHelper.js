import { getFirestoreDb } from '../config/firebase.js';

export const COLLECTIONS = {
  LOCATIONS: 'locations',
  USERS: 'users',
  SAVED_LOCATIONS: 'saved_locations',
  READINGS: 'air_quality_readings',
  FORECASTS: 'forecasts',
  ALERT_PREFERENCES: 'alert_preferences',
  NOTIFICATIONS: 'notifications',
  PIPELINE_LOGS: 'pipeline_logs',
  COUNTERS: '_counters',
};

export async function getNextId(collectionName) {
  const db = getFirestoreDb();
  const counterRef = db.collection(COLLECTIONS.COUNTERS).doc(collectionName);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(counterRef);
    const current = snap.exists ? Number(snap.data().seq || 0) : 0;
    const next = current + 1;
    tx.set(counterRef, { seq: next, updated_at: new Date().toISOString() });
    return next;
  });
}

export async function setCounter(collectionName, value) {
  const db = getFirestoreDb();
  await db
    .collection(COLLECTIONS.COUNTERS)
    .doc(collectionName)
    .set({ seq: Number(value), updated_at: new Date().toISOString() });
}

export async function getAllDocs(collectionName) {
  const db = getFirestoreDb();
  const snap = await db.collection(collectionName).get();
  return snap.docs.map((doc) => doc.data());
}

export async function getDocById(collectionName, id) {
  if (id === null || id === undefined || id === '') return null;
  const db = getFirestoreDb();
  const snap = await db.collection(collectionName).doc(String(id)).get();
  return snap.exists ? snap.data() : null;
}

export async function setDocWithId(collectionName, id, data) {
  const db = getFirestoreDb();
  await db.collection(collectionName).doc(String(id)).set(data);
  return data;
}

export async function insertDoc(collectionName, idField, data) {
  const id = await getNextId(collectionName);
  const record = { ...data, [idField]: id };
  await setDocWithId(collectionName, id, record);
  return record;
}

export async function updateDocById(collectionName, id, patch) {
  const db = getFirestoreDb();
  const ref = db.collection(collectionName).doc(String(id));
  await ref.update(patch);
  const updated = await ref.get();
  return updated.exists ? updated.data() : null;
}

export async function deleteDocById(collectionName, id) {
  const db = getFirestoreDb();
  await db.collection(collectionName).doc(String(id)).delete();
  return { deletedId: Number(id) || id };
}

export async function findByField(collectionName, field, value) {
  const db = getFirestoreDb();
  const snap = await db.collection(collectionName).where(field, '==', value).get();
  return snap.docs.map((doc) => doc.data());
}

export async function findOneByField(collectionName, field, value) {
  const db = getFirestoreDb();
  const snap = await db.collection(collectionName).where(field, '==', value).limit(1).get();
  if (snap.empty) return null;
  return snap.docs[0].data();
}

export async function commitBatches(operations) {
  const db = getFirestoreDb();
  const chunkSize = 400; // Firestore max batch size is 500
  for (let i = 0; i < operations.length; i += chunkSize) {
    const batch = db.batch();
    const slice = operations.slice(i, i + chunkSize);
    for (const op of slice) {
      const ref = db.collection(op.collection).doc(String(op.id));
      batch.set(ref, op.data);
    }
    await batch.commit();
  }
}
