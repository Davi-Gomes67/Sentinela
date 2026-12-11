import * as SQLite from 'expo-sqlite';

import examples from '../shared/challenges.json';

let opening;
const categories = [
 ['Falso aviso de banco','Mensagens que fingem ser do banco.'],
 ['Falsa entrega','Cobranças e avisos falsos sobre encomendas.'],
 ['Link suspeito','Links enganosos ou encurtados.'],
 ['Pedido de dados pessoais','Pedidos indevidos de documentos e códigos.'],
 ['Falso prêmio','Prêmios falsos para obter informações.'],
];

async function initializeDatabase() {
 const db = await SQLite.openDatabaseAsync('sentinela.db');
 try {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await db.withTransactionAsync(async () => {
   const existing = await db.getFirstAsync("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'categoria'");
   await db.execAsync(`
    CREATE TABLE IF NOT EXISTS categoria (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL UNIQUE, descricao TEXT);
    CREATE TABLE IF NOT EXISTS simulacao (id INTEGER PRIMARY KEY AUTOINCREMENT, categoria_id INTEGER NOT NULL, mensagem TEXT NOT NULL, tipo TEXT NOT NULL CHECK(tipo IN ('golpe','legitima')), nivel INTEGER NOT NULL DEFAULT 1 CHECK(nivel BETWEEN 1 AND 3), explicacao TEXT NOT NULL, FOREIGN KEY(categoria_id) REFERENCES categoria(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS resposta (id INTEGER PRIMARY KEY AUTOINCREMENT, simulacao_id INTEGER NOT NULL, acertou INTEGER NOT NULL CHECK(acertou IN (0,1)), pontos INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, conta_id TEXT, FOREIGN KEY(simulacao_id) REFERENCES simulacao(id) ON DELETE CASCADE);
    CREATE INDEX IF NOT EXISTS idx_simulacao_categoria_nivel ON simulacao(categoria_id,nivel);
    CREATE INDEX IF NOT EXISTS idx_resposta_simulacao ON resposta(simulacao_id);`);
   const columns = await db.getAllAsync('PRAGMA table_info(resposta)');
   if (!columns.some((column) => column.name === 'conta_id')) {
    await db.execAsync('ALTER TABLE resposta ADD COLUMN conta_id TEXT');
   }
   await db.execAsync('CREATE INDEX IF NOT EXISTS idx_resposta_conta_simulacao ON resposta(conta_id,simulacao_id);');
   if (existing) return;
   const ids = [];
   for (const [nome, descricao] of categories) {
    const result = await db.runAsync('INSERT INTO categoria (nome, descricao) VALUES (?, ?)', nome, descricao);
    ids.push(result.lastInsertRowId);
   }
   for (const [category, ...item] of examples) {
    await db.runAsync('INSERT INTO simulacao (categoria_id,mensagem,tipo,nivel,explicacao) VALUES (?,?,?,?,?)', ids[category - 1], ...item);
   }
  });
  return db;
 } catch (error) {
  await db.closeAsync().catch(() => {});
  throw error;
 }
}

export async function database() {
 if (!opening) {
  opening = initializeDatabase().catch((error) => {
   opening = undefined;
   throw error;
  });
 }
 return opening;
}

export const listCategories = async () => (await database()).getAllAsync('SELECT * FROM categoria ORDER BY nome');
export const listSimulations = async (category=null, level=null) => {
 const db=await database();
 return db.getAllAsync('SELECT s.*,c.nome AS categoria FROM simulacao s JOIN categoria c ON c.id=s.categoria_id WHERE (? IS NULL OR s.categoria_id=?) AND (? IS NULL OR s.nivel=?) ORDER BY c.nome,s.nivel,s.id',category,category,level,level);
};
export const randomSimulation = async (category=null,level=null) => {
 const db=await database();
 return db.getFirstAsync('SELECT s.*, c.nome AS categoria FROM simulacao s JOIN categoria c ON c.id=s.categoria_id WHERE (? IS NULL OR s.categoria_id=?) AND (? IS NULL OR s.nivel=?) ORDER BY RANDOM() LIMIT 1',category,category,level,level);
};
export async function saveAnswer(simulationId, correct, accountId = null) {
 const db=await database();
 const points=correct ? 10 : 0;
 await db.runAsync('INSERT INTO resposta (simulacao_id,acertou,pontos,conta_id) VALUES (?,?,?,?)',simulationId,correct ? 1 : 0,points,accountId);
 return points;
}
export async function stats(accountId = null) {
 const db=await database();
 const overall=await db.getFirstAsync('SELECT COUNT(*) AS total, COALESCE(SUM(acertou),0) AS acertos, COALESCE(SUM(pontos),0) AS pontos FROM resposta WHERE conta_id IS ?', accountId);
 const categories=await db.getAllAsync(`SELECT c.id,c.nome,COUNT(r.id) AS tentativas,COALESCE(SUM(CASE WHEN r.acertou=0 THEN 1 ELSE 0 END),0) AS erros,COALESCE(SUM(r.acertou),0) AS acertos FROM categoria c LEFT JOIN simulacao s ON s.categoria_id=c.id LEFT JOIN resposta r ON r.simulacao_id=s.id AND r.conta_id IS ? GROUP BY c.id,c.nome ORDER BY erros DESC,c.nome`, accountId);
 return { ...overall, categories, nivel: Math.floor(overall.pontos/100)+1, progresso: overall.pontos%100, recomendada:categories.find(c=>c.erros>0) || null };
}
export async function saveCategory(data) {
 const db=await database();
 if(data.id) return db.runAsync('UPDATE categoria SET nome=?,descricao=? WHERE id=?',data.nome.trim(),data.descricao.trim(),data.id);
 return db.runAsync('INSERT INTO categoria (nome,descricao) VALUES (?,?)',data.nome.trim(),data.descricao.trim());
}
export async function deleteCategory(id){return (await database()).runAsync('DELETE FROM categoria WHERE id=?',id);}
export async function saveSimulation(data){
 const db=await database();
 const values=[Number(data.categoria_id),data.mensagem.trim(),data.tipo,Number(data.nivel),data.explicacao.trim()];
 if(data.id)return db.runAsync('UPDATE simulacao SET categoria_id=?, mensagem=?, tipo=?, nivel=?, explicacao=? WHERE id=?',...values,data.id);
 return db.runAsync('INSERT INTO simulacao (categoria_id,mensagem,tipo,nivel,explicacao) VALUES (?,?,?,?,?)',...values);
}
export async function deleteSimulation(id){return (await database()).runAsync('DELETE FROM simulacao WHERE id=?',id);}
