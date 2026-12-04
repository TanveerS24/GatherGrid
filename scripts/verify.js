import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import {
  loadEnvFiles,
  parseSafeMongoTarget,
  ALL_MODELS,
  UserModel,
} from './_db.js';

const DEMO_ACCOUNTS = [
  { email: 'participant@gathergrid.com', password: 'UserPass123!', expectedRole: 'participant' },
  { email: 'host.sarah@bayareaoutdoors.com', password: 'HostPass123!', expectedRole: 'organizer' },
  { email: 'admin@gathergrid.com', password: 'AdminPass123!', expectedRole: 'admin' },
];

async function verify() {
  loadEnvFiles();
  const uri = process.env.MONGODB_URI;
  const target = parseSafeMongoTarget(uri);

  console.log(`[verify] Target host: ${target.host}, database: ${target.dbName}`);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log('[verify] Connected to MongoDB.');

  console.log('\n[verify] Collection counts:');
  for (const { name, model } of ALL_MODELS) {
    const count = await model.countDocuments();
    console.log(`  - ${name} (${model.collection.collectionName}): ${count}`);
  }

  console.log('\n[verify] Demo user password verification:');
  let allPassed = true;
  for (const account of DEMO_ACCOUNTS) {
    const user = await UserModel.findOne({ email: account.email.toLowerCase() });
    if (!user) {
      console.error(`  FAIL: ${account.email} — user not found`);
      allPassed = false;
      continue;
    }
    const roleOk = user.role === account.expectedRole;
    const passwordOk = await bcrypt.compare(account.password, user.passwordHash);
    if (roleOk && passwordOk) {
      console.log(`  PASS: ${account.email} (role=${user.role}, id=${user._id.toString()})`);
    } else {
      console.error(`  FAIL: ${account.email} (roleOk=${roleOk}, passwordOk=${passwordOk})`);
      allPassed = false;
    }
  }

  await mongoose.disconnect();

  if (!allPassed) {
    process.exit(1);
  }
  console.log('\n[verify] All database checks passed.');
}

verify().catch((err) => {
  console.error('[verify] Failed:', err.message);
  process.exit(1);
});
