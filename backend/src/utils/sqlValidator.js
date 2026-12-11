const INTERNAL_TABLES = new Set(['_query_history', 'sqlite_sequence']);

const RESERVED_SQL_WORDS = new Set([
  'SELECT', 'FROM', 'WHERE', 'GROUP', 'ORDER', 'BY', 'HAVING', 'JOIN',
  'LEFT', 'RIGHT', 'INNER', 'OUTER', 'ON', 'AS', 'AND', 'OR', 'NOT',
  'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'ALTER', 'TABLE',
  'INDEX', 'VIEW', 'VALUES', 'INTO', 'SET', 'NULL', 'TRUE', 'FALSE',
  'LIMIT', 'OFFSET', 'DISTINCT', 'UNION', 'WITH', 'CASE', 'WHEN', 'THEN',
  'ELSE', 'END', 'IN', 'IS', 'LIKE', 'BETWEEN', 'EXISTS', 'PRAGMA',
]);

/**
 * Sanitizes an arbitrary string (e.g., CSV filename or header) into a safe SQLite identifier.
 * @param {string} raw
 * @param {string} fallback
 * @returns {string}
 */
export function sanitizeIdentifier(raw, fallback = 'column') {
  let cleaned = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (!cleaned) {
    cleaned = fallback;
  }

  if (/^[0-9]/.test(cleaned)) {
    cleaned = `col_${cleaned}`;
  }

  if (RESERVED_SQL_WORDS.has(cleaned.toUpperCase())) {
    cleaned = `${cleaned}_col`;
  }

  if (cleaned.startsWith('_')) {
    cleaned = `tbl${cleaned}`;
  }

  return cleaned.slice(0, 64);
}

/**
 * Checks whether a table name is a valid, non-internal SQLite identifier.
 * @param {string} name
 * @returns {boolean}
 */
export function isValidUserTableName(name) {
  if (typeof name !== 'string' || !name.trim()) return false;
  if (INTERNAL_TABLES.has(name) || name.startsWith('sqlite_') || name.startsWith('_')) {
    return false;
  }
  return /^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(name);
}

/**
 * Wraps an identifier in double quotes, escaping any internal double quotes.
 * @param {string} identifier
 * @returns {string}
 */
export function quoteIdentifier(identifier) {
  return `"${String(identifier).replace(/"/g, '""')}"`;
}

/**
 * Strips SQL comments and string literals for structural inspection.
 * @param {string} sql
 * @returns {string}
 */
function stripCommentsAndStrings(sql) {
  let out = '';
  let i = 0;
  const len = sql.length;

  while (i < len) {
    const ch = sql[i];
    const next = sql[i + 1];

    // Line comment -- ...
    if (ch === '-' && next === '-') {
      i += 2;
      while (i < len && sql[i] !== '\n') i++;
      out += ' ';
      continue;
    }

    // Block comment /* ... */
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < len && !(sql[i] === '*' && sql[i + 1] === '/')) i++;
      i += 2;
      out += ' ';
      continue;
    }

    // Single-quoted string literal
    if (ch === "'") {
      i++;
      while (i < len) {
        if (sql[i] === "'" && sql[i + 1] === "'") {
          i += 2;
        } else if (sql[i] === "'") {
          i++;
          break;
        } else {
          i++;
        }
      }
      out += " '' ";
      continue;
    }

    // Double-quoted identifier
    if (ch === '"') {
      out += ch;
      i++;
      while (i < len) {
        out += sql[i];
        if (sql[i] === '"' && sql[i + 1] === '"') {
          out += sql[i + 1];
          i += 2;
        } else if (sql[i] === '"') {
          i++;
          break;
        } else {
          i++;
        }
      }
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

/**
 * Validates that a user-submitted SQL query is a single, safe, read-only analytical query.
 * @param {string} rawSql
 * @returns {{ valid: boolean, normalizedSql?: string, error?: string }}
 */
export function validateReadOnlyQuery(rawSql) {
  if (typeof rawSql !== 'string' || !rawSql.trim()) {
    return { valid: false, error: 'SQL query cannot be empty.' };
  }

  const trimmed = rawSql.trim();
  // Allow a single trailing semicolon, remove it for clean execution/limit wrapping
  const withoutTrailingSemi = trimmed.replace(/;\s*$/, '').trim();

  if (!withoutTrailingSemi) {
    return { valid: false, error: 'SQL query cannot be empty.' };
  }

  const stripped = stripCommentsAndStrings(withoutTrailingSemi).trim();

  if (!stripped) {
    return { valid: false, error: 'SQL query contains only comments.' };
  }

  // Block multiple statements (any remaining semicolon outside string literals)
  if (stripped.includes(';')) {
    return {
      valid: false,
      error: 'Multiple SQL statements are not allowed in a single execution.',
    };
  }

  const firstWordMatch = stripped.match(/^([a-zA-Z]+)/);
  const firstKeyword = firstWordMatch ? firstWordMatch[1].toUpperCase() : '';

  const allowedStarts = new Set(['SELECT', 'WITH', 'EXPLAIN', 'PRAGMA']);
  if (!allowedStarts.has(firstKeyword)) {
    return {
      valid: false,
      error: `Only read-only queries (SELECT, WITH, EXPLAIN, PRAGMA) are permitted in the query runner. Received: "${firstKeyword || 'UNKNOWN'}".`,
    };
  }

  // Block dangerous PRAGMAs
  if (firstKeyword === 'PRAGMA') {
    const allowedPragma = /^PRAGMA\s+(table_info|table_xinfo|index_list|foreign_key_list|database_list)\b/i;
    if (!allowedPragma.test(stripped)) {
      return {
        valid: false,
        error: 'Only read-only schema PRAGMA statements (e.g. PRAGMA table_info) are permitted.',
      };
    }
  }

  // Block references to internal metadata tables
  if (/\b_query_history\b/i.test(stripped)) {
    return {
      valid: false,
      error: 'Direct queries against internal system table "_query_history" are not allowed.',
    };
  }

  // Defense in depth: block mutating keywords even inside CTEs or subqueries
  const forbiddenKeywords = /\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|ATTACH|DETACH|VACUUM|REINDEX)\b/i;
  if (forbiddenKeywords.test(stripped)) {
    return {
      valid: false,
      error: 'Write or schema-mutation keywords (INSERT, UPDATE, DELETE, DROP, ALTER, CREATE, etc.) are not allowed in the query runner.',
    };
  }

  return { valid: true, normalizedSql: withoutTrailingSemi };
}
