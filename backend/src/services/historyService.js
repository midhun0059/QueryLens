import { queryAll, runStatement } from '../db/sqliteClient.js';

/**
 * Records an executed SQL query (success or error) into _query_history.
 */
export function recordQuery({
  source = 'manual',
  naturalLanguagePrompt = null,
  sqlText,
  status = 'success',
  rowCount = 0,
  executionTimeMs = 0,
  errorMessage = null,
}) {
  const { lastInsertRowid } = runStatement(
    `
    INSERT INTO _query_history (
      source,
      natural_language_prompt,
      sql_text,
      status,
      row_count,
      execution_time_ms,
      error_message
    ) VALUES (?, ?, ?, ?, ?, ?, ?);
    `,
    [
      source,
      naturalLanguagePrompt || null,
      sqlText,
      status,
      rowCount,
      Math.round(executionTimeMs * 100) / 100,
      errorMessage || null,
    ]
  );

  return lastInsertRowid;
}

/**
 * Fetches recent query history entries, newest first.
 * @param {number} limit
 */
export function getQueryHistory(limit = 50) {
  const safeLimit = Math.min(Math.max(1, Number(limit) || 50), 200);
  const { rows } = queryAll(
    `
    SELECT
      id,
      source,
      natural_language_prompt AS naturalLanguagePrompt,
      sql_text AS sqlText,
      status,
      row_count AS rowCount,
      execution_time_ms AS executionTimeMs,
      error_message AS errorMessage,
      created_at AS createdAt
    FROM _query_history
    ORDER BY id DESC
    LIMIT ?;
    `,
    [safeLimit]
  );

  return rows;
}

/**
 * Deletes a single query history entry by ID.
 * @param {number} id
 */
export function deleteHistoryItem(id) {
  const numericId = Number.parseInt(id, 10);
  if (!Number.isFinite(numericId) || numericId <= 0) {
    const err = new Error('Invalid history item ID.');
    err.statusCode = 400;
    throw err;
  }

  const { changes } = runStatement('DELETE FROM _query_history WHERE id = ?;', [numericId]);
  if (changes === 0) {
    const err = new Error(`History entry #${numericId} not found.`);
    err.statusCode = 404;
    throw err;
  }

  return { deletedId: numericId };
}

/**
 * Clears all query history records.
 */
export function clearQueryHistory() {
  runStatement('DELETE FROM _query_history;');
  return { cleared: true };
}
