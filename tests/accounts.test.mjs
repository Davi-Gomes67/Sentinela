import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { createHandler } from '../server/account.mjs';
import { migrateDatabase } from '../server/postgres.mjs';

let db;
let handle;
const email = 'qa@example.test';
const password = 'segredo de teste';
const signup = { name: 'Teste Sentinela', email, password };

before(async () => {
  db = await PGlite.create();
  await migrateDatabase(db);
  await migrateDatabase(db);
  handle = createHandler(db);
});
after(async () => db?.close());

async function call(action, body = {}, { token, cookie } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;
  const response = await handle(new Request('https://sentinela.example.test/api/account', {
    method: 'POST', headers, body: JSON.stringify({ ...body, action }),
  }));
  return { status: response.status, cookie: response.headers.get('set-cookie'), data: await response.json() };
}

test('cadastro, senha protegida, login e sessão web/celular', async () => {
  assert.equal((await call('signup', { ...signup, password: 'curta' })).status, 400);
  assert.equal((await call('signup', signup)).status, 201);
  assert.equal((await call('signup', { ...signup, name: 'Outra pessoa', password: 'senha diferente' })).status, 201);
  const { rows } = await db.query('SELECT email, name, password_hash FROM sentinela_accounts');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, signup.name);
  assert.match(rows[0].password_hash, /^[a-f0-9]{32}:[a-f0-9]{128}$/);
  assert.equal((await call('login', { email, password: 'senha errada' })).status, 401);
  const native = await call('login', { email, password });
  assert.equal(native.status, 200);
  assert.equal(native.data.profile.coins, 100);
  assert.equal(typeof native.data.token, 'string');
  assert.equal((await call('profile')).status, 401);
  assert.equal((await call('profile', {}, { token: native.data.token })).data.email, email);

  const web = await call('login', { email, password, web: true });
  assert.equal(web.status, 200);
  assert.match(web.cookie, /HttpOnly; SameSite=Lax; Path=\/; Max-Age=\d+; Secure/);
  assert.equal(web.data.token, undefined);
  const cookie = web.cookie.split(';')[0];
  assert.equal((await call('profile', {}, { cookie })).data.id, native.data.profile.id);
  assert.equal((await call('logout', {}, { cookie })).status, 200);
  assert.equal((await call('profile', {}, { cookie })).status, 401);
  assert.equal((await call('profile', {}, { token: native.data.token })).status, 200);
});

test('catálogo fechado, compra simultânea, saldo e isolamento entre contas', async () => {
  const native = await call('login', { email, password });
  const session = { token: native.data.token };
  assert.equal((await call('equip', { itemId: 'vigilante' }, session)).status, 403);
  assert.equal((await call('buy', { itemId: 'upload-livre', price: 0 }, session)).status, 404);
  const buys = await Promise.all([
    call('buy', { itemId: 'vigilante', price: 0 }, session),
    call('buy', { itemId: 'vigilante' }, session),
  ]);
  assert.deepEqual(buys.map((r) => r.data.coins), [55, 55]);
  assert.equal((await call('buy', { itemId: 'radar' }, session)).status, 409);
  assert.equal((await call('equip', { itemId: 'vigilante' }, session)).data.avatar, 'vigilante');
  await call('buy', { itemId: 'aurora' }, session);
  assert.equal((await call('equip', { itemId: 'aurora' }, session)).data.banner, 'aurora');
  const { data: reentered } = await call('login', { email, password });
  assert.equal(reentered.profile.coins, 0);
  assert.equal(reentered.profile.banner, 'aurora');
  const secondEmail = 'outra@example.test';
  await call('signup', { ...signup, email: secondEmail });
  const other = await call('login', { email: secondEmail, password });
  const profile = await call('profile', { accountId: reentered.profile.id }, { token: other.data.token });
  assert.equal(profile.data.email, secondEmail);
  assert.equal(profile.data.avatar, 'escudo');
  assert.equal(profile.data.coins, 100);
});

test('resposta incorreta não rende moedas e acerto repetido paga uma única vez', async () => {
  const native = await call('login', { email, password });
  const session = { token: native.data.token };
  assert.equal((await call('reward', { challengeId: 0, answer: 'legitima' }, session)).data.earned, 0);
  const rewards = await Promise.all([
    call('reward', { challengeId: 0, answer: 'golpe' }, session),
    call('reward', { challengeId: 0, answer: 'golpe' }, session),
  ]);
  assert.deepEqual(rewards.map((r) => r.data.earned).sort(), [0, 10]);
  assert.equal((await call('profile', {}, session)).data.coins, 10);
  const oversized = await call('profile', { padding: 'x'.repeat(5000) }, session);
  assert.equal(oversized.status, 413);
});

test('coleção de fotos permite equipar o avatar gratuito e comprar os nove extras', async () => {
  const { default: catalog } = await import('../shared/catalog.json', { with: { type: 'json' } });
  const fotos = catalog.filter(item => item.id.startsWith('foto-'));
  assert.equal(fotos.length, 10);
  const email = 'colecao@example.test';
  await call('signup', { ...signup, email });
  const login = await call('login', { email, password });
  const session = { token: login.data.token };
  let coins = login.data.profile.coins;
  for (const item of fotos) {
    assert.equal(item.kind, 'avatar');
    if (item.price) {
      assert.equal((await call('equip', { itemId: item.id }, session)).status, 403);
      const result = await call('buy', { itemId: item.id }, session);
      coins -= item.price;
      assert.equal(result.data.coins, coins);
    }
    const equipped = await call('equip', { itemId: item.id }, session);
    assert.equal(equipped.data.avatar, item.id);
  }
  const final = (await call('login', { email, password })).data.profile;
  assert.equal(final.coins, 10);
  assert.equal(final.avatar, fotos.at(-1).id);
  assert.ok(fotos.every(item => final.owned.includes(item.id)));
});
