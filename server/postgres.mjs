import { readFile } from 'node:fs/promises';
import pg from 'pg';

export async function openDatabase(url) {
  const pool = new pg.Pool({ connectionString: url, max: 3, connectionTimeoutMillis: 8000 });
  return {
    query: (sql, params = []) => pool.query(sql, params),
    async transaction(callback) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await callback(client);
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

export async function migrateDatabase(db) {
  const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  await db.transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock(892064700)');
    for (const statement of schema.split(';').map((part) => part.trim()).filter(Boolean)) {
      await tx.query(statement);
    }
  });
}
