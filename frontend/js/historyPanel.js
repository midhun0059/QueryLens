import { appState } from './state.js';

/**
 * Renders persisted query history items with replay and delete actions.
 */
export function createHistoryPanel({ onLoadHistorySql, onDeleteItem, onClearAll }) {
  const listEl = document.getElementById('historyList');
  const countBadgeEl = document.getElementById('historyCountBadge');
  const clearBtn = document.getElementById('clearHistoryBtn');

  function render() {
    const items = appState.history || [];
    countBadgeEl.textContent = String(items.length);

    if (items.length === 0) {
      listEl.innerHTML = '<p class="muted-empty">No queries executed yet.</p>';
      return;
    }

    listEl.innerHTML = '';

    for (const item of items) {
      const card = document.createElement('div');
      card.className = 'history-item';

      const top = document.createElement('div');
      top.className = 'history-item-top';

      const badges = document.createElement('div');
      badges.className = 'history-badges';

      const sourceBadge = document.createElement('span');
      sourceBadge.className = `badge ${item.source === 'nl2sql' ? 'badge--nl' : 'badge--manual'}`;
      sourceBadge.textContent = item.source === 'nl2sql' ? 'AI NL2SQL' : 'SQL';

      const statusBadge = document.createElement('span');
      statusBadge.className = `badge ${item.status === 'success' ? 'badge--ok' : 'badge--err'}`;
      statusBadge.textContent =
        item.status === 'success'
          ? `${item.rowCount} rows · ${Number(item.executionTimeMs).toFixed(1)} ms`
          : 'Error';

      const timeSpan = document.createElement('span');
      timeSpan.className = 'muted-text';
      timeSpan.textContent = item.createdAt;

      badges.append(sourceBadge, statusBadge, timeSpan);

      const actions = document.createElement('div');
      actions.style.display = 'flex';
      actions.style.gap = '6px';

      const loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'btn btn-secondary btn-sm';
      loadBtn.textContent = 'Load & Run';
      loadBtn.addEventListener('click', () => onLoadHistorySql(item.sqlText, true));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-ghost btn-sm btn-danger-text';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => onDeleteItem(item.id));

      actions.append(loadBtn, delBtn);
      top.append(badges, actions);
      card.appendChild(top);

      if (item.naturalLanguagePrompt) {
        const promptEl = document.createElement('div');
        promptEl.className = 'history-prompt';
        promptEl.textContent = `"${item.naturalLanguagePrompt}"`;
        card.appendChild(promptEl);
      }

      const sqlEl = document.createElement('pre');
      sqlEl.className = 'history-sql';
      sqlEl.textContent = item.sqlText;
      card.appendChild(sqlEl);

      listEl.appendChild(card);
    }
  }

  clearBtn.addEventListener('click', onClearAll);

  return { render };
}
