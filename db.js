'use strict';

/**
 * Camada de banco de dados usando sql.js (SQLite em WebAssembly).
 * Mantém a mesma API síncrona usada pelo servidor (prepare/run/get/all/exec),
 * com persistência automática do arquivo em data/spidershop.db.
 *
 * Observação: em produção, prefira um driver SQLite nativo ou Postgres
 * com pool de conexões. Aqui usamos sql.js para funcionar sem compilação.
 */

const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_FILE = path.join(__dirname, '..', 'data', 'spidershop.db');
// Na Vercel (serverless) o sistema de arquivos é somente leitura:
// usamos apenas memória. Em produção real, troque por Postgres/Supabase.
const IS_SERVERLESS = !!process.env.VERCEL || !!process.env.NOW;

let SQL = null;
let database = null;

/** Inicializa o sql.js e carrega/cria o banco. */
async function init() {
  SQL = await initSqlJs();
  if (!IS_SERVERLESS && fs.existsSync(DB_FILE)) {
    const bytes = fs.readFileSync(DB_FILE);
    database = new SQL.Database(new Uint8Array(bytes));
  } else {
    database = new SQL.Database();
  }
  database.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS stores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS pix_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      pix_key_encrypted TEXT NOT NULL,
      pix_key_type TEXT NOT NULL,
      merchant_name TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      price REAL NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      customer_name TEXT NOT NULL,
      amount REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'pendente',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
  persist();
}

/** Grava o banco em disco (WAL não é necessário: persistimos cada escrita). */
function persist() {
  if (!database || IS_SERVERLESS) return;
  try {
    const data = database.export();
    fs.writeFileSync(DB_FILE, Buffer.from(data));
  } catch (_) {
    // ambiente sem permissao de escrita: mantem so em memoria
  }
}

/** Converte resultados do sql.js em objetos JavaScript. */
function rowsToObjects(stmt) {
  const out = [];
  while (stmt.step()) out.push(stmt.getAsObject());
  return out;
}

function bindParams(params) {
  // sql.js aceita arrays de valores; converte undefined em null.
  return params.map((v) => (v === undefined ? null : v));
}

/**
 * Wrapper compatível com better-sqlite3:
 *   db.prepare(sql).run(...params) -> { changes, lastInsertRowid }
 *   db.prepare(sql).get(...params) -> objeto | undefined
 *   db.prepare(sql).all(...params) -> array de objetos
 */
function prepare(sql) {
  return {
    run(...params) {
      const stmt = database.prepare(sql);
      stmt.bind(bindParams(params));
      stmt.step();
      stmt.free();
      const changes = database.getRowsModified();
      let lastInsertRowid = 0;
      // sql.js não expõe last_insert_rowid diretamente em todas as versões;
      // consultamos via SQL (seguro porque é a mesma conexão).
      try {
        const r = rowsToObjects(database.prepare('SELECT last_insert_rowid() AS id'))[0];
        lastInsertRowid = r ? Number(r.id) : 0;
      } catch (_) {}
      persist();
      return { changes, lastInsertRowid };
    },
    get(...params) {
      const stmt = database.prepare(sql);
      stmt.bind(bindParams(params));
      const row = stmt.step() ? stmt.getAsObject() : undefined;
      stmt.free();
      return row;
    },
    all(...params) {
      const stmt = database.prepare(sql);
      stmt.bind(bindParams(params));
      const rows = rowsToObjects(stmt);
      stmt.free();
      return rows;
    },
  };
}

function exec(sql) {
  database.run(sql);
  persist();
}

function pragma(_name) {
  // sql.js roda em memória, sem WAL: nada a fazer.
  return [];
}

module.exports = { init, prepare, exec, pragma };
