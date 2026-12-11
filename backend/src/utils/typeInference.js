/**
 * Infers SQLite column types (INTEGER, REAL, TEXT) from parsed CSV rows
 * and coerces cell values cleanly.
 */

const INTEGER_REGEX = /^[+-]?\d+$/;
const REAL_REGEX = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

/**
 * Checks if a trimmed string represents a null/empty CSV value.
 * @param {unknown} val
 * @returns {boolean}
 */
export function isEmptyValue(val) {
  if (val === null || val === undefined) return true;
  const str = String(val).trim();
  return str === '' || str.toLowerCase() === 'null' || str.toLowerCase() === 'n/a';
}

/**
 * Infers the most specific SQLite affinity for each column across sample rows.
 * @param {string[]} headers
 * @param {Array<Record<string, string>>} rows
 * @returns {Record<string, 'INTEGER' | 'REAL' | 'TEXT'>}
 */
export function inferColumnTypes(headers, rows) {
  const types = {};
  const sampleLimit = Math.min(rows.length, 500);

  for (const header of headers) {
    let seenNonEmpty = false;
    let allInt = true;
    let allReal = true;

    for (let i = 0; i < sampleLimit; i++) {
      const raw = rows[i][header];
      if (isEmptyValue(raw)) continue;

      seenNonEmpty = true;
      const trimmed = String(raw).trim();

      if (!INTEGER_REGEX.test(trimmed)) {
        allInt = false;
      }
      if (!REAL_REGEX.test(trimmed)) {
        allReal = false;
        break;
      }
    }

    if (!seenNonEmpty) {
      types[header] = 'TEXT';
    } else if (allInt) {
      types[header] = 'INTEGER';
    } else if (allReal) {
      types[header] = 'REAL';
    } else {
      types[header] = 'TEXT';
    }
  }

  return types;
}

/**
 * Converts a raw CSV value into a SQLite-compatible JS primitive based on inferred type.
 * @param {unknown} raw
 * @param {'INTEGER' | 'REAL' | 'TEXT'} colType
 * @returns {number | string | null}
 */
export function coerceValue(raw, colType) {
  if (isEmptyValue(raw)) return null;
  const trimmed = String(raw).trim();

  if (colType === 'INTEGER') {
    const n = Number.parseInt(trimmed, 10);
    return Number.isSafeInteger(n) ? n : trimmed;
  }

  if (colType === 'REAL') {
    const n = Number.parseFloat(trimmed);
    return Number.isFinite(n) ? n : trimmed;
  }

  return trimmed;
}
