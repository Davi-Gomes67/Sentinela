import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import catalog from '../shared/catalog.json' with { type: 'json' };
import challenges from '../shared/challenges.json' with { type: 'json' };

const derive = promisify(scrypt);
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const scryptOptions = { N: 2 ** 17, r: 8, p: 1, maxmem: 160 * 1024 * 1024 };
const dummySalt = Buffer.alloc(16);
const catalogById = new Map(catalog.map((item) => [item.id, item]));

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function bodyFields(body, signup) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new RequestError(400, 'Informe um e-mail válido.');
  }
  const passwordLength = [...password].length;
  if (!passwordLength || passwordLength > 128 || (signup && passwordLength < 10)) {
    throw new RequestError(400, signup ? 'Use de 10 a 128 caracteres na senha.' : 'Confira a senha digitada.');
  }
  if (signup && (name.length < 2 || name.length > 60)) {
    throw new RequestError(400, 'Informe um nome de 2 a 60 caracteres.');
  }
  return { email, password, name };
}

async function limit(db, scope, maximum) {
  const result = await db.query(`
    INSERT INTO sentinela_auth_limits (scope, hits, reset_at)
    VALUES ($1, 1, now() + interval '10 minutes')
    ON CONFLICT (scope) DO UPDATE SET
      hits = CASE WHEN sentinela_auth_limits.reset_at <= now() THEN 1 ELSE sentinela_auth_limits.hits + 1 END,
      reset_at = CASE WHEN sentinela_auth_limits.reset_at <= now() THEN EXCLUDED.reset_at ELSE sentinela_auth_limits.reset_at END
    RETURNING hits
  `, [scope]);
  if (scope === 'global' && result.rows[0].hits === 1) {
    await db.query("DELETE FROM sentinela_auth_limits WHERE reset_at <= now()");
    await db.query("DELETE FROM sentinela_sessions WHERE expires_at <= now()");
  }
  if (result.rows[0].hits > maximum) throw new RequestError(429, 'Houve muitas tentativas. Aguarde alguns minutos.');
}

async function profile(db, accountId) {
  const { rows } = await db.query(`
    SELECT id, name, email, coins, avatar, banner,
      ARRAY(SELECT item_id FROM sentinela_purchases WHERE account_id = $1 ORDER BY item_id) AS purchased
    FROM sentinela_accounts WHERE id = $1
  `, [accountId]);
  const account = rows[0];
  if (!account) throw new RequestError(401, 'Sua sessão expirou. Entre novamente.');
  return { ...account, owned: [...catalog.filter((item) => item.price === 0).map((item) => item.id), ...account.purchased] };
}

async function updateItem(db, id, action, itemId, quotedPrice) {
  const item = catalogById.get(itemId);
  if (!item) throw new RequestError(404, 'Item indisponível.');
  return db.transaction(async (tx) => {
    const { rows } = await tx.query('SELECT coins FROM sentinela_accounts WHERE id = $1 FOR UPDATE', [id]);
    if (!rows.length) throw new RequestError(401, 'Sua sessão expirou. Entre novamente.');
    if (item.price > 0) {
      const purchase = await tx.query('SELECT 1 FROM sentinela_purchases WHERE account_id = $1 AND item_id = $2', [id, item.id]);
      if (!purchase.rows.length) {
        if (action === 'equip') throw new RequestError(403, 'Adquira o item para usar no perfil.');
        if (item.rarity && quotedPrice !== item.price) throw new RequestError(409, 'O preço mudou. Atualize o app e confira o valor na loja.');
        if (rows[0].coins < item.price) throw new RequestError(409, 'Você ainda não tem moedas suficientes.');
        await tx.query('INSERT INTO sentinela_purchases (account_id, item_id) VALUES ($1, $2)', [id, item.id]);
        await tx.query('UPDATE sentinela_accounts SET coins = coins - $2 WHERE id = $1', [id, item.price]);
      }
    }
    if (action === 'equip') {
      const sql = item.kind === 'avatar' ? 'UPDATE sentinela_accounts SET avatar = $2 WHERE id = $1' : 'UPDATE sentinela_accounts SET banner = $2 WHERE id = $1';
      await tx.query(sql, [id, item.id]);
    }
    return profile(tx, id);
  });
}

async function reward(db, id, challengeId, answer) {
  const challenge = Number.isInteger(challengeId) ? challenges[challengeId] : undefined;
  if (!challenge || answer !== challenge[2]) return { earned: 0 };
  const { rows } = await db.query(`
    WITH inserted AS (
      INSERT INTO sentinela_rewards (account_id, challenge_id, reward_day) VALUES ($1, $2, (now() AT TIME ZONE 'America/Sao_Paulo')::date)
      ON CONFLICT (account_id, challenge_id) DO UPDATE SET reward_day = EXCLUDED.reward_day
      WHERE sentinela_rewards.reward_day < EXCLUDED.reward_day
      RETURNING account_id
    )
    UPDATE sentinela_accounts SET coins = coins + 10
    WHERE id IN (SELECT account_id FROM inserted)
    RETURNING coins
  `, [id, challengeId]);
  return { earned: rows.length ? 10 : 0 };
}

export function createHandler(db, { secureCookies = true } = {}) {
  let passwordTasks = 0;
  const deriveKey = async (password, salt) => {
    if (passwordTasks >= 2) throw new RequestError(503, 'Tente entrar novamente em alguns segundos.');
    passwordTasks++;
    try { return await derive(password, salt, 64, scryptOptions); }
    finally { passwordTasks--; }
  };
  const cookie = (token, maxAge) =>
    `sentinela_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secureCookies ? '; Secure' : ''}`;
  const headers = {
    'Cache-Control': 'no-store',
  };
  const reply = (value, status = 200, extra = {}) => Response.json(value, { status, headers: { ...headers, ...extra } });

  return async (request) => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return reply({ error: 'Método inválido.' }, 405);
    try {
      if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) {
        throw new RequestError(415, 'Envie os dados em JSON.');
      }
      const reader = request.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let size = 0;
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > 4096) {
            await reader.cancel();
            throw new RequestError(413, 'Os dados enviados são muito grandes.');
          }
          buffer += decoder.decode(value, { stream: true });
        }
      }
      let body;
      try { body = JSON.parse(buffer + decoder.decode()); }
      catch { throw new RequestError(400, 'Solicitação inválida.'); }
      if (!body || typeof body !== 'object') throw new RequestError(400, 'Solicitação inválida.');
      const action = body.action;
      if (action === 'signup' || action === 'login') {
        const { name, email, password } = bodyFields(body, action === 'signup');
        await limit(db, 'global', 120);
        await limit(db, sha256(email), 10);
        if (action === 'signup') {
          const salt = randomBytes(16);
          const key = await deriveKey(password, salt);
          await db.query(`
            INSERT INTO sentinela_accounts (id, name, email, password_hash) VALUES ($1, $2, $3, $4)
            ON CONFLICT (email) DO NOTHING
          `, [randomUUID(), name, email, `${salt.toString('hex')}:${key.toString('hex')}`]);
          return reply({ registered: true }, 201);
        }
        const { rows } = await db.query('SELECT id, password_hash FROM sentinela_accounts WHERE email = $1', [email]);
        const entry = rows[0];
        const [salt, expected] = entry ? entry.password_hash.split(':').map((part) => Buffer.from(part, 'hex')) : [dummySalt, Buffer.alloc(64)];
        const actual = await deriveKey(password, salt);
        if (!timingSafeEqual(actual, expected) || !entry) throw new RequestError(401, 'E-mail ou senha incorretos.');
        const token = randomBytes(32).toString('base64url');
        await db.transaction(async (tx) => {
          await tx.query('SELECT id FROM sentinela_accounts WHERE id = $1 FOR UPDATE', [entry.id]);
          await tx.query('DELETE FROM sentinela_sessions WHERE account_id = $1 AND expires_at <= now()', [entry.id]);
          await tx.query("INSERT INTO sentinela_sessions (token_hash, account_id, expires_at) VALUES ($1, $2, now() + interval '30 days')", [sha256(token), entry.id]);
        });
        const current = await profile(db, entry.id);
        return body.web === true
          ? reply({ profile: current }, 200, { 'Set-Cookie': cookie(token, 30 * 86400) })
          : reply({ token, profile: current });
      }

      const authorization = request.headers.get('authorization') || '';
      const token = authorization.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1]
        || (request.headers.get('cookie') || '').match(/(?:^|;\s*)sentinela_session=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];
      if (!token) throw new RequestError(401, 'Entre para continuar.');
      const tokenHash = sha256(token);
      const session = await db.query('SELECT account_id FROM sentinela_sessions WHERE token_hash = $1 AND expires_at > now()', [tokenHash]);
      const id = session.rows[0]?.account_id;
      if (!id) throw new RequestError(401, 'Sua sessão expirou. Entre novamente.');
      if (action === 'logout') {
        await db.query('DELETE FROM sentinela_sessions WHERE token_hash = $1', [tokenHash]);
        return reply({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
      }
      if (action === 'profile') return reply(await profile(db, id));
      if (action === 'buy' || action === 'equip') return reply(await updateItem(db, id, action, body.itemId, body.quotedPrice));
      if (action === 'reward') return reply(await reward(db, id, body.challengeId, body.answer));
      throw new RequestError(400, 'Operação inválida.');
    } catch (error) {
      if (error instanceof RequestError) return reply({ error: error.message }, error.status);
      console.error('Falha na operação de conta:', error.code || error.name);
      return reply({ error: 'Serviço de contas indisponível. Tente novamente.' }, 503);
    }
  };
}
