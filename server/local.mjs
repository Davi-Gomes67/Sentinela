import { createServer } from 'node:http';
import { PGlite } from '@electric-sql/pglite';
import { Readable } from 'node:stream';
import { createHandler } from './account.mjs';
import { migrateDatabase, openDatabase } from './postgres.mjs';

const db = process.env.DATABASE_URL
  ? await openDatabase(process.env.DATABASE_URL)
  : await PGlite.create(process.env.SENTINELA_DATA_DIR || '.sentinela-data');
await migrateDatabase(db);
const handler = createHandler(db, { secureCookies: false });
const port = Number(process.env.SENTINELA_API_PORT || 3001);
const host = process.env.SENTINELA_API_HOST || '127.0.0.1';

createServer(async (req, res) => {
  try {
    if (req.url !== '/api/account') {
      res.writeHead(404).end();
      return;
    }
    const body = req.method === 'POST' ? Readable.toWeb(req) : undefined;
    const result = await handler(new Request('http://localhost/api/account', {
      method: req.method, headers: req.headers, body, duplex: 'half',
    }));
    res.writeHead(result.status, Object.fromEntries(result.headers));
    res.end(Buffer.from(await result.arrayBuffer()));
  } catch {
    if (!res.headersSent) res.writeHead(400);
    res.end();
  }
}).listen(port, host, () => console.log(`API Sentinela: http://${host}:${port}/api/account`));
