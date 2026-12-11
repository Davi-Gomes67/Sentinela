import { migrateDatabase, openDatabase } from './postgres.mjs';

if (!process.env.DATABASE_URL) throw new Error('Configure DATABASE_URL no ambiente do servidor.');
const db = await openDatabase(process.env.DATABASE_URL);
try {
  await migrateDatabase(db);
  console.log('Tabelas de contas prontas.');
} finally {
  await db.close();
}
