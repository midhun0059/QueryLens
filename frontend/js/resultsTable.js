/**
 * Renders SQL query results into a responsive, scrollable HTML table with CSV export.
 */
export function createResultsTable() {
  const emptyStateEl = document.getElementById('resultsEmptyState');
  const wrapperEl = document.getElementById('resultsTableWrapper');
  const theadEl = document.getElementById('resultsThead');
  const tbodyEl = document.getElementById('resultsTbody');
  const rowCountBadgeEl = document.getElementById('rowCountBadge');
  const execTimeBadgeEl = document.getElementById('execTimeBadge');
  const exportCsvBtn = document.getElementById('exportCsvBtn');

  let currentColumns = [];
  let currentRows = [];

  function render(result) {
    if (!result || !Array.isArray(result.columns)) {
      clear();
      return;
    }

    currentColumns = result.columns;
    currentRows = result.rows || [];

    rowCountBadgeEl.textContent = String(result.rowCount ?? currentRows.length);

    if (typeof result.executionTimeMs === 'number') {
      execTimeBadgeEl.textContent = `${result.executionTimeMs.toFixed(1)} ms`;
      execTimeBadgeEl.classList.remove('hidden');
    }

    if (currentColumns.length === 0 || currentRows.length === 0) {
      wrapperEl.classList.add('hidden');
      exportCsvBtn.classList.add('hidden');
      emptyStateEl.classList.remove('hidden');
      emptyStateEl.querySelector('h3').textContent = 'Query Returned 0 Rows';
      emptyStateEl.querySelector('p').textContent =
        'The query executed successfully, but no matching rows were returned.';
      return;
    }

    emptyStateEl.classList.add('hidden');
    wrapperEl.classList.remove('hidden');
    exportCsvBtn.classList.remove('hidden');

    // Header
    theadEl.innerHTML = '';
    const trHead = document.createElement('tr');
    for (const col of currentColumns) {
      const th = document.createElement('th');
      th.textContent = col;
      trHead.appendChild(th);
    }
    theadEl.appendChild(trHead);

    // Body
    const frag = document.createDocumentFragment();
    for (const row of currentRows) {
      const tr = document.createElement('tr');
      for (const col of currentColumns) {
        const td = document.createElement('td');
        const val = row[col];

        if (val === null || val === undefined) {
          td.textContent = 'NULL';
          td.className = 'cell-null';
        } else if (typeof val === 'number') {
          td.textContent = Number.isInteger(val) ? val.toLocaleString() : val.toLocaleString(undefined, { maximumFractionDigits: 4 });
          td.className = 'cell-number';
        } else {
          td.textContent = String(val);
          td.title = String(val);
        }
        tr.appendChild(td);
      }
      frag.appendChild(tr);
    }

    tbodyEl.innerHTML = '';
    tbodyEl.appendChild(frag);
  }

  function clear() {
    currentColumns = [];
    currentRows = [];
    theadEl.innerHTML = '';
    tbodyEl.innerHTML = '';
    rowCountBadgeEl.textContent = '0';
    execTimeBadgeEl.classList.add('hidden');
    wrapperEl.classList.add('hidden');
    exportCsvBtn.classList.add('hidden');
    emptyStateEl.classList.remove('hidden');
  }

  function exportCsv() {
    if (!currentColumns.length || !currentRows.length) return;

    const escapeCell = (val) => {
      if (val === null || val === undefined) return '';
      const str = String(val);
      if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const lines = [
      currentColumns.map(escapeCell).join(','),
      ...currentRows.map((row) => currentColumns.map((c) => escapeCell(row[c])).join(',')),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `query-results-${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  exportCsvBtn.addEventListener('click', exportCsv);

  return { render, clear };
}
