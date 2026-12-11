import { appState } from './state.js';

/**
 * Renders the Sample Datasets switcher and interactive SQLite Schema Explorer.
 */
export function createSchemaExplorer({
  onLoadDataset,
  onPreviewTable,
  onDropTable,
  onInsertColumn,
}) {
  const datasetsListEl = document.getElementById('sampleDatasetsList');
  const schemaTreeEl = document.getElementById('schemaTree');
  const filterInputEl = document.getElementById('schemaFilterInput');
  const expandedTables = new Set();

  function renderSampleDatasets() {
    if (!appState.sampleDatasets.length) {
      datasetsListEl.innerHTML = '<p class="muted-empty">No sample datasets available.</p>';
      return;
    }

    datasetsListEl.innerHTML = '';
    for (const ds of appState.sampleDatasets) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dataset-item';
      btn.title = `Load ${ds.name}`;

      const title = document.createElement('span');
      title.className = 'dataset-item-title';
      title.textContent = ds.name;

      const desc = document.createElement('span');
      desc.className = 'dataset-item-desc';
      desc.textContent = ds.description;

      btn.append(title, desc);
      btn.addEventListener('click', () => onLoadDataset(ds.key));
      datasetsListEl.appendChild(btn);
    }
  }

  function renderSchemaTree() {
    const filter = (filterInputEl.value || '').trim().toLowerCase();
    const tables = appState.tables.filter((table) => {
      if (!filter) return true;
      if (table.name.toLowerCase().includes(filter)) return true;
      return table.columns.some((col) => col.name.toLowerCase().includes(filter));
    });

    if (tables.length === 0) {
      schemaTreeEl.innerHTML = `<p class="muted-empty">${
        filter ? 'No matching tables or columns.' : 'No tables found. Upload a CSV or load a sample dataset.'
      }</p>`;
      return;
    }

    // Auto-expand first 2 tables on initial load
    if (expandedTables.size === 0 && tables.length > 0) {
      tables.slice(0, 2).forEach((t) => expandedTables.add(t.name));
    }

    schemaTreeEl.innerHTML = '';

    for (const table of tables) {
      const isExpanded = expandedTables.has(table.name) || Boolean(filter);
      const card = document.createElement('div');
      card.className = 'schema-table-card';

      const header = document.createElement('div');
      header.className = 'schema-table-header';

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'schema-table-toggle';
      toggleBtn.innerHTML = `<span>${isExpanded ? '▾' : '▸'}</span>`;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'schema-table-name';
      nameSpan.textContent = table.name;
      toggleBtn.appendChild(nameSpan);

      toggleBtn.addEventListener('click', () => {
        if (expandedTables.has(table.name)) {
          expandedTables.delete(table.name);
        } else {
          expandedTables.add(table.name);
        }
        renderSchemaTree();
      });

      const meta = document.createElement('div');
      meta.className = 'schema-table-meta';

      const rowPill = document.createElement('span');
      rowPill.className = 'row-pill';
      rowPill.textContent = `${table.rowCount}`;
      rowPill.title = `${table.rowCount} rows`;

      const previewBtn = document.createElement('button');
      previewBtn.type = 'button';
      previewBtn.className = 'table-action-btn';
      previewBtn.textContent = 'View';
      previewBtn.title = `Preview ${table.name}`;
      previewBtn.addEventListener('click', () => onPreviewTable(table.name));

      const dropBtn = document.createElement('button');
      dropBtn.type = 'button';
      dropBtn.className = 'table-action-btn table-action-btn--danger';
      dropBtn.textContent = '✕';
      dropBtn.title = `Drop table ${table.name}`;
      dropBtn.addEventListener('click', () => onDropTable(table.name));

      meta.append(rowPill, previewBtn, dropBtn);
      header.append(toggleBtn, meta);
      card.appendChild(header);

      if (isExpanded) {
        const colsContainer = document.createElement('div');
        colsContainer.className = 'schema-columns';

        for (const col of table.columns) {
          const row = document.createElement('div');
          row.className = 'schema-column-row';
          row.title = 'Click to insert column name into SQL editor';
          row.style.cursor = 'pointer';

          const colName = document.createElement('span');
          colName.className = 'schema-col-name';
          colName.textContent = col.primaryKey ? `🔑 ${col.name}` : col.name;

          const colType = document.createElement('span');
          colType.className = 'schema-col-type';
          colType.textContent = col.type;

          row.append(colName, colType);
          row.addEventListener('click', () => onInsertColumn(col.name));
          colsContainer.appendChild(row);
        }

        card.appendChild(colsContainer);
      }

      schemaTreeEl.appendChild(card);
    }
  }

  filterInputEl.addEventListener('input', renderSchemaTree);

  return {
    renderSampleDatasets,
    renderSchemaTree,
    expandTable: (tableName) => expandedTables.add(tableName),
  };
}
