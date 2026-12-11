import { performance } from 'perf_hooks';
import { queryAll } from '../db/sqliteClient.js';
import { config } from '../config/env.js';
import { validateReadOnlyQuery } from '../utils/sqlValidator.js';
import { recordQuery } from './historyService.js';

const ISO_DATE_RE = /^\d{4}-\d{2}(-\d{2})?([T ]\d{2}:\d{2}(:\d{2})?)?/;

/**
 * Infers result column types for frontend table formatting & automatic Chart.js generation.
 * @param {string[]} columns
 * @param {Array<Record<string, unknown>>} rows
 */
function analyzeResultColumns(columns, rows) {
  return columns.map((name) => {
    let numericCount = 0;
    let dateCount = 0;
    let nonNullCount = 0;

    for (const row of rows.slice(0, 100)) {
      const val = row[name];
      if (val === null || val === undefined || val === '') continue;
      nonNullCount++;

      if (typeof val === 'number' && Number.isFinite(val)) {
        numericCount++;
      } else if (typeof val === 'string' && ISO_DATE_RE.test(val.trim())) {
        dateCount++;
      }
    }

    let kind = 'string';
    if (nonNullCount > 0) {
      if (numericCount === nonNullCount) {
        kind = 'number';
      } else if (dateCount === nonNullCount) {
        kind = 'date';
      }
    }

    return { name, kind };
  });
}

/**
 * Validates and executes a read-only SQL query against SQLite, logging it to history.
 * @param {{ sql: string, source?: string, naturalLanguagePrompt?: string | null }} payload
 */
export function executeSqlQuery({ sql, source = 'manual', naturalLanguagePrompt = null }) {
  const validation = validateReadOnlyQuery(sql);
  if (!validation.valid) {
    recordQuery({
      source,
      naturalLanguagePrompt,
      sqlText: typeof sql === 'string' ? sql : '',
      status: 'error',
      errorMessage: validation.error,
    });

    const err = new Error(validation.error);
    err.statusCode = 400;
    throw err;
  }

  const normalizedSql = validation.normalizedSql;
  const start = performance.now();

  try {
    const { columns, rows } = queryAll(normalizedSql);
    const executionTimeMs = performance.now() - start;

    const totalRowCount = rows.length;
    const truncated = totalRowCount > config.maxQueryRows;
    const limitedRows = truncated ? rows.slice(0, config.maxQueryRows) : rows;
    const columnMeta = analyzeResultColumns(columns, limitedRows);

    const historyId = recordQuery({
      source,
      naturalLanguagePrompt,
      sqlText: normalizedSql,
      status: 'success',
      rowCount: totalRowCount,
      executionTimeMs,
    });

    return {
      historyId,
      sql: normalizedSql,
      columns,
      columnMeta,
      rows: limitedRows,
      rowCount: totalRowCount,
      returnedCount: limitedRows.length,
      truncated,
      executionTimeMs: Math.round(executionTimeMs * 100) / 100,
    };
  } catch (dbErr) {
    const executionTimeMs = performance.now() - start;
    recordQuery({
      source,
      naturalLanguagePrompt,
      sqlText: normalizedSql,
      status: 'error',
      executionTimeMs,
      errorMessage: dbErr.message,
    });

    const err = new Error(`SQL Execution Error: ${dbErr.message}`);
    err.statusCode = 400;
    throw err;
  }
}
