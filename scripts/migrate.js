import mongoose from 'mongoose';
import { loadEnvFiles, parseSafeMongoTarget, ALL_MODELS } from './_db.js';

async function migrate() {
  loadEnvFiles();
  const uri = process.env.MONGODB_URI;
  const target = parseSafeMongoTarget(uri);

  console.log(`[migrate] Target host: ${target.host}, database: ${target.dbName}`);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log('[migrate] Connected to MongoDB.');

  for (const { name, model } of ALL_MODELS) {
    const dropped = await model.syncIndexes();
    const indexes = await model.collection.indexes();
    console.log(
      `[migrate] ${name} (${model.collection.collectionName}): synced ${indexes.length} indexes` +
        (dropped.length ? ` (dropped stale: ${dropped.join(', ')})` : ''),
    );
  }

  await mongoose.disconnect();
  console.log('[migrate] Done.');
}

migrate().catch((err) => {
  console.error('[migrate] Failed:', err.message);
  process.exit(1);
});
