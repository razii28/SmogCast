import { createApp } from './app.js';
import { env } from './config/env.js';
import { getDb } from './config/database.js';
import { getFirestoreDb, isFirebaseConfigured } from './config/firebase.js';
import { seedDatabase } from './db/seed.js';
import { seedFirestore } from './db/seedFirestore.js';

async function bootstrap() {
  if (isFirebaseConfigured()) {
    console.log(`[SmogCast Backend] DB_DRIVER=firebase detected — connecting to Cloud Firestore (${env.firebase.projectId})...`);
    getFirestoreDb();
    await seedFirestore({ silent: false });
  } else {
    getDb();
    seedDatabase({ silent: false });
    console.log(`[SmogCast Backend] SQLite DB ready at ${env.dbPath}`);
  }

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[SmogCast Backend] Running on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[SmogCast Startup Error]', err.message);
  process.exit(1);
});
