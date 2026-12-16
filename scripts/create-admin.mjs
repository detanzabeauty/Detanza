// Create an owner account, or reset its password if the email already exists.
// Usage (reads MONGODB_URI from .env.local):  node scripts/create-admin.mjs you@example.com "Your Name"
import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { cleanEmail, getDb, isEmail, passwordRecord } from '../api/_lib.js';

process.loadEnvFile(new URL('../.env.local', import.meta.url));
const email = cleanEmail(process.argv[2]);
const name = process.argv[3] || email.split('@')[0];
let password = process.env.NEW_ADMIN_PASSWORD;
if (!password) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  password = await rl.question('Password (8+ characters): ');
  rl.close();
}
if (!isEmail(email) || password.length < 8) {
  console.error('Give a valid email and a password of at least 8 characters.');
  process.exit(1);
}

const db = await getDb();
const users = db.collection('users');
await users.createIndex({ email: 1 }, { unique: true });
const { upsertedCount } = await users.updateOne(
  { email },
  { $set: { name, role: 'owner', active: true, ...passwordRecord(password) }, $setOnInsert: { _id: crypto.randomBytes(12).toString('hex'), createdAt: new Date() } },
  { upsert: true }
);
console.log(`${upsertedCount ? 'Created' : 'Updated'} owner ${email}`);
process.exit(0);
