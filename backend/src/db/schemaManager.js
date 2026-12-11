import { queryAll, queryOne, runStatement } from './sqliteClient.js';
import { isValidUserTableName, quoteIdentifier } from '../utils/sqlValidator.js';

/**
 * Lists all user-created tables along with their columns, types, and row counts.
 * Internal tables (prefixed with '_' or 'sqlite_') are excluded.
 * @returns {Array<{ name: string, rowCount: number, columns: Array<{ name: string, type: string, notNull: boolean, primaryKey: boolean }> }>}
 */
export function getDatabaseSchema() {
  const { rows: tableRows } = queryAll(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
      AND name NOT LIKE 'sqlite_%'
      AND name NOT LIKE '\\_%' ESCAPE '\\'
    ORDER BY name ASC;
  `);

  const tables = [];

  for (const row of tableRows) {
    const tableName = String(row.name);
    const quoted = quoteIdentifier(tableName);

    const { rows: colRows } = queryAll(`PRAGMA table_info(${quoted});`);
    const countRow = queryOne(`SELECT COUNT(*) AS cnt FROM ${quoted};`);

    tables.push({
      name: tableName,
      rowCount: countRow ? Number(countRow.cnt) : 0,
      columns: colRows.map((col) => ({
        name: String(col.name),
        type: String(col.type || 'TEXT').toUpperCase(),
        notNull: Boolean(col.notnull),
        primaryKey: Number(col.pk) > 0,
      })),
    });
  }

  return tables;
}

/**
 * Formats the database schema + sample rows into a concise prompt context for Gemini AI.
 * @returns {string}
 */
export function getSchemaContextForAI() {
  const tables = getDatabaseSchema();
  if (tables.length === 0) {
    return 'No user tables currently exist in the database.';
  }

  const sections = tables.map((table) => {
    const colDefs = table.columns
      .map((c) => {
        const flags = [];
        if (c.primaryKey) flags.push('PRIMARY KEY');
        if (c.notNull) flags.push('NOT NULL');
        return `  - ${c.name} (${c.type}${flags.length ? ', ' + flags.join(' ') : ''})`;
      })
      .join('\n');

    const quoted = quoteIdentifier(table.name);
    const { rows: samples } = queryAll(`SELECT * FROM ${quoted} LIMIT 3;`);
    const sampleText = samples.length > 0 ? JSON.stringify(samples) : '[]';

    return `Table: ${table.name} (${table.rowCount} rows)\nColumns:\n${colDefs}\nSample rows: ${sampleText}`;
  });

  return sections.join('\n\n');
}

/**
 * Returns preview rows from a user table.
 * @param {string} tableName
 * @param {number} limit
 */
export function getTablePreview(tableName, limit = 50) {
  if (!isValidUserTableName(tableName)) {
    const err = new Error(`Invalid or protected table name: "${tableName}".`);
    err.statusCode = 400;
    throw err;
  }

  const exists = queryOne(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?;`,
    [tableName]
  );
  if (!exists) {
    const err = new Error(`Table "${tableName}" does not exist.`);
    err.statusCode = 404;
    throw err;
  }

  const safeLimit = Math.min(Math.max(1, Number(limit) || 50), 500);
  const quoted = quoteIdentifier(tableName);
  return queryAll(`SELECT * FROM ${quoted} LIMIT ?;`, [safeLimit]);
}

/**
 * Drops a user table safely.
 * @param {string} tableName
 */
export function dropUserTable(tableName) {
  if (!isValidUserTableName(tableName)) {
    const err = new Error(`Cannot drop invalid or protected table: "${tableName}".`);
    err.statusCode = 400;
    throw err;
  }

  const exists = queryOne(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?;`,
    [tableName]
  );
  if (!exists) {
    const err = new Error(`Table "${tableName}" does not exist.`);
    err.statusCode = 404;
    throw err;
  }

  const quoted = quoteIdentifier(tableName);
  runStatement(`DROP TABLE ${quoted};`);
  return { dropped: tableName };
}
