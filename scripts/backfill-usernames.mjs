/**
 * Script idempotente para asignar `username` único a usuarios existentes sin `username`
 * y asegurar el índice único parcial en MongoDB.
 *
 * Uso: node scripts/backfill-usernames.mjs
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import mongoose from 'mongoose';

function loadEnv(envPath) {
  try {
    const content = readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  } catch {
    // .env opcional si las variables ya están en el entorno
  }
}

function sanitizeBase(email, names, lastNames) {
  const raw =
    (typeof email === 'string' && email.includes('@')
      ? email.split('@')[0]
      : `${names || ''}.${lastNames || ''}`) || 'usuario';

  let clean = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 26);

  if (clean.length < 3) clean = `${clean || 'usr'}001`;
  return clean;
}

loadEnv(resolve(process.cwd(), '.env'));

const uri = process.env.CLUSTER_URI_MONGO;
const dbName = process.env.CLUSTER_DB_NAME_MONGO;
if (!uri || !dbName) {
  console.error('Faltan CLUSTER_URI_MONGO o CLUSTER_DB_NAME_MONGO.');
  process.exit(1);
}

await mongoose.connect(uri, { dbName });
const users = mongoose.connection.db.collection('users');

const existingDocs = await users
  .find({ username: { $type: 'string' } }, { projection: { username: 1 } })
  .toArray();
const taken = new Set(existingDocs.map((d) => String(d.username).toLowerCase()));

const missing = await users
  .find({
    $or: [{ username: { $exists: false } }, { username: null }, { username: '' }],
  })
  .toArray();

let updated = 0;
for (const doc of missing) {
  const base = sanitizeBase(doc.email, doc.names, doc.lastNames);
  let candidate = base;
  let seq = 1;
  while (taken.has(candidate)) {
    candidate = `${base.slice(0, 26)}${seq++}`;
  }
  taken.add(candidate);

  await users.updateOne(
    { _id: doc._id },
    { $set: { username: candidate, updatedAt: new Date() } },
  );
  updated++;
  console.log(`  ✔ ${doc.email ?? doc.names} -> @${candidate}`);
}

await users.createIndex(
  { username: 1 },
  {
    unique: true,
    partialFilterExpression: { username: { $type: 'string' } },
  },
);

console.log(`Migración completada. Usuarios actualizados: ${updated}`);
await mongoose.disconnect();
