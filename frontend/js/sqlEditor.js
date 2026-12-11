import { showToast } from './toast.js';

const SQL_KEYWORDS = [
  'SELECT',
  'FROM',
  'WHERE',
  'GROUP BY',
  'HAVING',
  'ORDER BY',
  'LEFT JOIN',
  'RIGHT JOIN',
  'INNER JOIN',
  'JOIN',
  'ON',
  'LIMIT',
  'UNION ALL',
  'UNION',
  'WITH',
];

/**
 * Interactive SQL editor with line numbers, formatting, keyboard shortcut, and error display.
 */
export function createSqlEditor({ onRunQuery }) {
  const textarea = document.getElementById('sqlTextarea');
  const lineNumbers = document.getElementById('lineNumbers');
  const errorBanner = document.getElementById('queryErrorBanner');
  const runBtn = document.getElementById('runSqlBtn');
  const formatBtn = document.getElementById('formatSqlBtn');
  const copyBtn = document.getElementById('copySqlBtn');
  const clearBtn = document.getElementById('clearSqlBtn');

  function updateLineNumbers() {
    const lines = Math.max(1, textarea.value.split('\n').length);
    lineNumbers.textContent = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
  }

  function getValue() {
    return textarea.value;
  }

  function setValue(sql) {
    textarea.value = sql || '';
    updateLineNumbers();
    hideError();
  }

  function insertText(text) {
    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? textarea.value.length;
    const before = textarea.value.slice(0, start);
    const after = textarea.value.slice(end);
    textarea.value = `${before}${text}${after}`;
    textarea.selectionStart = textarea.selectionEnd = start + text.length;
    textarea.focus();
    updateLineNumbers();
  }

  function showError(message) {
    errorBanner.textContent = message;
    errorBanner.classList.remove('hidden');
  }

  function hideError() {
    errorBanner.textContent = '';
    errorBanner.classList.add('hidden');
  }

  function formatSql() {
    let sql = textarea.value.trim();
    if (!sql) return;

    sql = sql.replace(/\s+/g, ' ');
    for (const kw of SQL_KEYWORDS) {
      const regex = new RegExp(`\\s+(${kw})\\b`, 'gi');
      sql = sql.replace(regex, `\n${kw}`);
    }
    sql = sql.replace(/^\s+/, '');
    setValue(sql);
  }

  textarea.addEventListener('input', updateLineNumbers);
  textarea.addEventListener('scroll', () => {
    lineNumbers.scrollTop = textarea.scrollTop;
  });

  textarea.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      onRunQuery();
    }
    // Insert 2 spaces on Tab
    if (e.key === 'Tab') {
      e.preventDefault();
      insertText('  ');
    }
  });

  runBtn.addEventListener('click', onRunQuery);
  formatBtn.addEventListener('click', formatSql);

  copyBtn.addEventListener('click', async () => {
    const sql = getValue().trim();
    if (!sql) return;
    try {
      await navigator.clipboard.writeText(sql);
      showToast('SQL copied to clipboard', 'success', 2000);
    } catch {
      showToast('Failed to copy SQL', 'error');
    }
  });

  clearBtn.addEventListener('click', () => {
    setValue('');
    textarea.focus();
  });

  updateLineNumbers();

  return {
    getValue,
    setValue,
    insertText,
    showError,
    hideError,
    setLoading: (loading) => {
      runBtn.disabled = loading;
      runBtn.querySelector('span').textContent = loading ? 'Running...' : 'Run Query';
    },
  };
}
