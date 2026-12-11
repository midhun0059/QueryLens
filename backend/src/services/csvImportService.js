import { parse } from 'csv-parse/sync';
import { runTransaction } from '../db/sqliteClient.js';
import { sanitizeIdentifier, quoteIdentifier } from '../utils/sqlValidator.js';
import { inferColumnTypes, coerceValue } from '../utils/typeInference.js';

/**
 * Deduplicates sanitized column names so every SQLite column is unique.
 * @param {string[]} rawHeaders
 * @returns {Array<{ raw: string, sqlName: string }>}
 */
function buildColumnMapping(rawHeaders) {
  const used = new Set();
  return rawHeaders.map((raw, idx) => {
    let base = sanitizeIdentifier(raw, `column_${idx + 1}`);
    let candidate = base;
    let suffix = 2;
    while (used.has(candidate)) {
      candidate = `${base}_${suffix}`;
      suffix++;
    }
    used.add(candidate);
    return { raw, sqlName: candidate };
  });
}

/**
 * Parses a CSV buffer, infers schema, creates/replaces the SQLite table, and inserts all rows.
 * @param {{ buffer: Buffer, originalName: string, tableName?: string, replaceExisting?: boolean }} params
 */
export function importCsvToTable({ buffer, originalName, tableName, replaceExisting = true }) {
  const csvText = buffer.toString('utf8').replace(/^\uFEFF/, '');
  if (!csvText.trim()) {
    const err = new Error('Uploaded CSV file is empty.');
    err.statusCode = 400;
    throw err;
  }

  let records;
  try {
    records = parse(csvText, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    });
  } catch (parseErr) {
    const err = new Error(`Failed to parse CSV: ${parseErr.message}`);
    err.statusCode = 400;
    throw err;
  }

  if (!Array.isArray(records) || records.length === 0) {
    const err = new Error('CSV must include a header row and at least one data row.');
    err.statusCode = 400;
    throw err;
  }

  const rawHeaders = Object.keys(records[0]);
  if (rawHeaders.length === 0) {
    const err = new Error('CSV header row contains no valid columns.');
    err.statusCode = 400;
    throw err;
  }

  const rawBaseName = (tableName && tableName.trim()) || originalName.replace(/\.csv$/i, '');
  const safeTableName = sanitizeIdentifier(rawBaseName, 'uploaded_dataset');
  const quotedTable = quoteIdentifier(safeTableName);

  const columnMapping = buildColumnMapping(rawHeaders);
  const inferredRawTypes = inferColumnTypes(rawHeaders, records);

  const columnsWithTypes = columnMapping.map((col) => ({
    raw: col.raw,
    name: col.sqlName,
    type: inferredRawTypes[col.raw] || 'TEXT',
  }));

  runTransaction((tx) => {
    if (replaceExisting) {
      tx.exec(`DROP TABLE IF EXISTS ${quotedTable};`);
    }

    const colDefs = columnsWithTypes
      .map((c) => `${quoteIdentifier(c.name)} ${c.type}`)
      .join(', ');

    tx.exec(`CREATE TABLE ${quotedTable} (${colDefs});`);

    const colNamesSql = columnsWithTypes.map((c) => quoteIdentifier(c.name)).join(', ');
    const placeholders = columnsWithTypes.map(() => '?').join(', ');
    const insertSql = `INSERT INTO ${quotedTable} (${colNamesSql}) VALUES (${placeholders});`;

    for (const row of records) {
      const values = columnsWithTypes.map((c) => coerceValue(row[c.raw], c.type));
      tx.run(insertSql, values);
    }
  });

  return {
    tableName: safeTableName,
    rowCount: records.length,
    columns: columnsWithTypes.map(({ name, type }) => ({ name, type })),
  };
}
