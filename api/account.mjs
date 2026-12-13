import { createHandler } from '../server/account.mjs';
import { openDatabase } from '../server/postgres.mjs';

let handlerPromise;

export async function POST(request) {
  if (!process.env.DATABASE_URL) {
    return Response.json({ error: 'Serviço de contas ainda não configurado.' }, { status: 503 });
  }
  handlerPromise ??= openDatabase(process.env.DATABASE_URL).then(createHandler);
  return (await handlerPromise)(request);
}

export function OPTIONS() {
  return new Response(null, { status: 204 });
}
