import fs from 'fs';
import path from 'path';
import initSqlJs from 'sql.js';
import { config } from '../config/env.js';

let SQL = null;
let dbInstance = null;

/**
 * Ensures the directory for the SQLite file exists.
 */
function ensureDbDirectory() {
  const dir = path.dirname(config.dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/**
 * Persists the in-memory SQLite database buffer to disk.
 */
export function persistDatabase() {
  if (!dbInstance) return;
  ensureDbDirectory();
  const binaryArray = dbInstance.export();
  const buffer = Buffer.from(binaryArray);
  fs.writeFileSync(config.dbPath, buffer);
}

/**
 * Initializes the SQLite database (loading existing file if present) and creates internal tables.
 * @returns {Promise<void>}
 */
export async function initDatabase() {
  if (dbInstance) return;

  SQL = await initSqlJs();
  ensureDbDirectory();

  if (fs.existsSync(config.dbPath)) {
    const fileBuffer = fs.readFileSync(config.dbPath);
    dbInstance = new SQL.Database(fileBuffer);
  } else {
    dbInstance = new SQL.Database();
  }

  // Create internal query history table
  dbInstance.run(`
    CREATE TABLE IF NOT EXISTS _query_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source TEXT NOT NULL DEFAULT 'manual',
      natural_language_prompt TEXT,
      sql_text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'success',
      row_count INTEGER DEFAULT 0,
      execution_time_ms REAL DEFAULT 0,
      error_message TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  persistDatabase();
}

/**
 * Returns the active database instance.
 */
function getDb() {
  if (!dbInstance) {
    throw new Error('SQLite database has not been initialized. Call initDatabase() first.');
  }
  return dbInstance;
}

/**
 * Executes a SELECT/PRAGMA query and returns columns and array-of-objects rows.
 * @param {string} sql
 * @param {Array} params
 * @returns {{ columns: string[], rows: Array<Record<string, unknown>> }}
 */
export function queryAll(sql, params = []) {
  const db = getDb();
  const stmt = db.prepare(sql);
  try {
    if (params.length > 0) {
      stmt.bind(params);
    }
    const columns = stmt.getColumnNames();
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    return { columns, rows };
  } finally {
    stmt.free();
  }
}

/**
 * Executes a query and returns the first row or null.
 * @param {string} sql
 * @param {Array} params
 * @returns {Record<string, unknown> | null}
 */
export function queryOne(sql, params = []) {
  const { rows } = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Executes a single parameterized DML/DDL statement and persists changes.
 * @param {string} sql
 * @param {Array} params
 * @param {boolean} shouldPersist
 * @returns {{ changes: number, lastInsertRowid: number | null }}
 */
export function runStatement(sql, params = [], shouldPersist = true) {
  const db = getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.run(params);
  } finally {
    stmt.free();
  }

  const changes = db.getRowsModified();
  const lastIdResult = queryOne('SELECT last_insert_rowid() AS id');
  const lastInsertRowid = lastIdResult ? Number(lastIdResult.id) : null;

  if (shouldPersist) {
    persistDatabase();
  }

  return { changes, lastInsertRowid };
}

/**
 * Executes raw SQL script (e.g., multiple CREATE/INSERT statements during seeding).
 * @param {string} sqlScript
 * @param {boolean} shouldPersist
 */
export function execScript(sqlScript, shouldPersist = true) {
  const db = getDb();
  db.exec(sqlScript);
  if (shouldPersist) {
    persistDatabase();
  }
}

/**
 * Runs a callback inside an explicit SQLite transaction and persists once at commit.
 * @param {Function} fn
 */
export function runTransaction(fn) {
  const db = getDb();
  db.run('BEGIN TRANSACTION;');
  try {
    const result = fn({
      run: (sql, params = []) => runStatement(sql, params, false),
      exec: (sql) => execScript(sql, false),
      queryAll,
      queryOne,
    });
    db.run('COMMIT;');
    persistDatabase();
    return result;
  } catch (err) {
    try {
      db.run('ROLLBACK;');
    } catch {
      // Ignore rollback errors if transaction already closed
    }
    throw err;
  }
}
