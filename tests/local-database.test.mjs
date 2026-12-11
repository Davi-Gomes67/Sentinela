import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import challenges from '../shared/challenges.json' with { type: 'json' };

const source = (await readFile(new URL('../src/database.js', import.meta.url), 'utf8'))
  .replace(/^import .*;$/gm, '');

function loadWithSQLite(handle, failOpeningOnce = false) {
  let opens = 0;
  const db = {
    execAsync: async (sql) => handle.exec(sql),
    getAllAsync: async (sql, ...params) => handle.prepare(sql).all(...params),
    getFirstAsync: async (sql, ...params) => handle.prepare(sql).get(...params),
    runAsync: async (sql, ...params) => {
      const result = handle.prepare(sql).run(...params);
      return { lastInsertRowId: Number(result.lastInsertRowid), changes: result.changes };
    },
    closeAsync: async () => {},
    async withTransactionAsync(callback) {
      handle.exec('BEGIN');
      try { await callback(); handle.exec('COMMIT'); }
      catch (error) { handle.exec('ROLLBACK'); throw error; }
    },
  };
  const SQLite = {
    async openDatabaseAsync() {
      opens++;
      if (failOpeningOnce && opens === 1) throw new Error('Falha temporária');
      return db;
    },
  };
  const build = new Function('SQLite', 'examples',
    source.replaceAll('export ', '') + '\nreturn {database, listSimulations, saveAnswer, stats};');
  return { ...build(SQLite, challenges), opens: () => opens };
}

test('SQLite abre com retry e sem duplicar os dados iniciais', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    const game = loadWithSQLite(db, true);
    await assert.rejects(game.database(), /Falha temporária/);
    await Promise.all([game.database(), game.database(), game.listSimulations()]);
    assert.equal(game.opens(), 2);
    assert.equal((await game.listSimulations()).length, 8);
    const simulation = (await game.listSimulations())[0];
    await game.saveAnswer(simulation.id, true, 'A');
    await game.saveAnswer(simulation.id, false, 'B');
    assert.equal((await game.stats('A')).pontos, 10);
    assert.equal((await game.stats('B')).pontos, 0);
    assert.equal((await game.stats('B')).recomendada.id, simulation.categoria_id);
  } finally {
    db.close();
  }
});

test('migração do SQLite preserva os registros anteriores e separa novas contas', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(`
      CREATE TABLE categoria (id INTEGER PRIMARY KEY, nome TEXT NOT NULL);
      CREATE TABLE simulacao (id INTEGER PRIMARY KEY, categoria_id INTEGER, nivel INTEGER);
      CREATE TABLE resposta (id INTEGER PRIMARY KEY, simulacao_id INTEGER, acertou INTEGER, pontos INTEGER);
      INSERT INTO categoria VALUES (10, 'Existente');
      INSERT INTO simulacao VALUES (30, 10, 1);
      INSERT INTO resposta VALUES (1, 30, 1, 10);
    `);
    const game = loadWithSQLite(db);
    await game.database();
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM categoria').get().count, 1);
    assert.equal((await game.stats()).pontos, 10);
    assert.equal((await game.stats('nova')).pontos, 0);
    await game.saveAnswer(30, true, 'nova');
    assert.equal((await game.stats('nova')).pontos, 10);
    assert.equal((await game.stats()).pontos, 10);
  } finally {
    db.close();
  }
});
