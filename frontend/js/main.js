import { api } from './api.js';
import { appState } from './state.js';
import { showToast } from './toast.js';
import { createSchemaExplorer } from './schemaExplorer.js';
import { createSqlEditor } from './sqlEditor.js';
import { createResultsTable } from './resultsTable.js';
import { createChartEngine } from './chartEngine.js';
import { createHistoryPanel } from './historyPanel.js';
import { createCsvUploader } from './csvUploader.js';

/**
 * Main application orchestrator.
 */
async function initApp() {
  // DOM elements
  const dbStatusDot = document.getElementById('dbStatusDot');
  const dbStatusText = document.getElementById('dbStatusText');
  const schemaStatsText = document.getElementById('schemaStatsText');
  const aiStatusDot = document.getElementById('aiStatusDot');
  const aiStatusText = document.getElementById('aiStatusText');

  const sidebar = document.getElementById('sidebar');
  const sidebarBackdrop = document.getElementById('sidebarBackdrop');
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const refreshSchemaBtn = document.getElementById('refreshSchemaBtn');
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const themeIconSun = document.getElementById('themeIconSun');
  const themeIconMoon = document.getElementById('themeIconMoon');

  const nlForm = document.getElementById('nlForm');
  const nlInput = document.getElementById('nlInput');
  const nlGenerateBtn = document.getElementById('nlGenerateBtn');
  const nlAskRunBtn = document.getElementById('nlAskRunBtn');
  const quickPromptsBar = document.getElementById('quickPromptsBar');
  const aiBanner = document.getElementById('aiExplanationBanner');
  const aiExplanationText = document.getElementById('aiExplanationText');

  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabPanels = {
    table: document.getElementById('tabPanelTable'),
    chart: document.getElementById('tabPanelChart'),
    history: document.getElementById('tabPanelHistory'),
  };

  // Initialize UI modules
  const resultsTable = createResultsTable();
  const chartEngine = createChartEngine();

  let sqlEditor;
  let schemaExplorer;
  let historyPanel;

  function switchTab(tabName) {
    appState.activeTab = tabName;
    tabButtons.forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    Object.entries(tabPanels).forEach(([key, panel]) => {
      panel.classList.toggle('active', key === tabName);
    });
  }

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Theme management
  function applyTheme(theme) {
    appState.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('querylens-theme', theme);
    themeIconSun.classList.toggle('hidden', theme === 'light');
    themeIconMoon.classList.toggle('hidden', theme === 'dark');
    chartEngine.refreshTheme();
  }

  applyTheme(localStorage.getItem('querylens-theme') || 'dark');
  themeToggleBtn.addEventListener('click', () => {
    applyTheme(appState.theme === 'dark' ? 'light' : 'dark');
  });

  // Mobile sidebar drawer
  function toggleSidebar(forceOpen) {
    const isOpen = typeof forceOpen === 'boolean' ? forceOpen : !sidebar.classList.contains('open');
    sidebar.classList.toggle('open', isOpen);
    sidebarBackdrop.classList.toggle('visible', isOpen);
    mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
  }

  mobileMenuBtn.addEventListener('click', () => toggleSidebar());
  sidebarBackdrop.addEventListener('click', () => toggleSidebar(false));

  // Core data loaders
  async function refreshHealth() {
    try {
      const health = await api.getHealth();
      dbStatusDot.className = 'status-dot status-dot--ok';
      dbStatusText.textContent = 'SQLite Ready';
      schemaStatsText.textContent = `${health.tableCount} tables · ${health.totalRows.toLocaleString()} rows`;

      appState.geminiConfigured = Boolean(health.geminiConfigured);
      aiStatusDot.className = `status-dot ${health.geminiConfigured ? 'status-dot--ok' : 'status-dot--warn'}`;
      aiStatusText.textContent = health.geminiConfigured
        ? `Gemini (${health.geminiModel})`
        : 'Gemini Key Missing';
    } catch {
      dbStatusDot.className = 'status-dot status-dot--error';
      dbStatusText.textContent = 'Backend Offline';
      aiStatusDot.className = 'status-dot status-dot--error';
      aiStatusText.textContent = 'Disconnected';
    }
  }

  async function refreshSchema() {
    const res = await api.getSchema();
    appState.tables = res.tables || [];
    schemaExplorer.renderSchemaTree();
    await refreshHealth();
  }

  async function refreshHistory() {
    const res = await api.getHistory(50);
    appState.history = res.history || [];
    historyPanel.render();
  }

  function renderQuickPrompts(prompts) {
    quickPromptsBar.innerHTML = '';
    for (const p of prompts) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'prompt-chip';
      chip.textContent = p;
      chip.addEventListener('click', () => {
        nlInput.value = p;
        handleNaturalLanguage(true);
      });
      quickPromptsBar.appendChild(chip);
    }
  }

  // Run SQL Query
  async function runSqlQuery({
    source = 'manual',
    naturalLanguagePrompt = null,
    aiRecommendation = null,
    preferChartTab = false,
  } = {}) {
    const sql = sqlEditor.getValue().trim();
    if (!sql) {
      showToast('Enter a SQL query first.', 'error');
      return;
    }

    sqlEditor.hideError();
    sqlEditor.setLoading(true);

    try {
      const result = await api.executeQuery({ sql, source, naturalLanguagePrompt });
      appState.lastQueryResult = result;
      appState.lastAiRecommendation = aiRecommendation;

      resultsTable.render(result);
      const chartBuilt = chartEngine.update(result, aiRecommendation);

      if (preferChartTab && chartBuilt) {
        switchTab('chart');
      } else if (appState.activeTab === 'history') {
        switchTab('table');
      }

      await refreshHistory();
    } catch (err) {
      sqlEditor.showError(err.message);
      showToast(err.message, 'error');
      await refreshHistory();
    } finally {
      sqlEditor.setLoading(false);
    }
  }

  // Natural Language-to-SQL Flow
  async function handleNaturalLanguage(shouldExecute) {
    const prompt = nlInput.value.trim();
    if (!prompt) {
      showToast('Type a question in plain English first.', 'error');
      nlInput.focus();
      return;
    }

    nlGenerateBtn.disabled = true;
    nlAskRunBtn.disabled = true;
    nlAskRunBtn.querySelector('span').textContent = shouldExecute ? 'Analyzing...' : 'Ask & Visualize';
    nlGenerateBtn.textContent = !shouldExecute ? 'Generating...' : 'Generate SQL';
    sqlEditor.hideError();

    try {
      const aiRes = await api.generateSql(prompt, false);
      sqlEditor.setValue(aiRes.sql);
      aiExplanationText.textContent = aiRes.explanation;
      aiBanner.classList.remove('hidden');

      if (shouldExecute) {
        await runSqlQuery({
          source: 'nl2sql',
          naturalLanguagePrompt: prompt,
          aiRecommendation: aiRes.chartRecommendation,
          preferChartTab: Boolean(aiRes.chartRecommendation?.shouldChart),
        });
      } else {
        showToast('SQL generated by Gemini AI. Review and click Run Query.', 'success');
      }
    } catch (err) {
      showToast(err.message, 'error', 4500);
      sqlEditor.showError(err.message);
    } finally {
      nlGenerateBtn.disabled = false;
      nlAskRunBtn.disabled = false;
      nlAskRunBtn.querySelector('span').textContent = 'Ask & Visualize';
      nlGenerateBtn.textContent = 'Generate SQL';
    }
  }

  nlForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleNaturalLanguage(true);
  });

  nlGenerateBtn.addEventListener('click', () => handleNaturalLanguage(false));

  // Wire modules
  sqlEditor = createSqlEditor({
    onRunQuery: () => runSqlQuery({ source: 'manual' }),
  });

  schemaExplorer = createSchemaExplorer({
    onLoadDataset: async (key) => {
      try {
        const res = await api.loadSampleDataset(key);
        appState.activeDatasetKey = key;
        renderQuickPrompts(res.dataset.suggestedPrompts || []);
        await refreshSchema();
        const firstTable = res.dataset.tables?.[0];
        if (firstTable) {
          sqlEditor.setValue(`SELECT *\nFROM ${firstTable}\nLIMIT 25;`);
          await runSqlQuery({ source: 'manual' });
        }
        toggleSidebar(false);
        showToast(res.message, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    onPreviewTable: async (tableName) => {
      sqlEditor.setValue(`SELECT *\nFROM ${tableName}\nLIMIT 50;`);
      toggleSidebar(false);
      await runSqlQuery({ source: 'manual' });
    },
    onDropTable: async (tableName) => {
      if (!window.confirm(`Drop table "${tableName}" permanently from SQLite?`)) return;
      try {
        await api.dropTable(tableName);
        await refreshSchema();
        showToast(`Dropped table "${tableName}".`, 'info');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    onInsertColumn: (colName) => {
      sqlEditor.insertText(colName);
    },
  });

  historyPanel = createHistoryPanel({
    onLoadHistorySql: async (sqlText, runNow) => {
      sqlEditor.setValue(sqlText);
      if (runNow) {
        await runSqlQuery({ source: 'manual' });
      }
    },
    onDeleteItem: async (id) => {
      try {
        await api.deleteHistoryItem(id);
        await refreshHistory();
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    onClearAll: async () => {
      if (!window.confirm('Clear all query history?')) return;
      try {
        await api.clearHistory();
        await refreshHistory();
        showToast('Query history cleared.', 'info');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
  });

  createCsvUploader({
    onImportSuccess: async (tableName) => {
      schemaExplorer.expandTable(tableName);
      await refreshSchema();
      sqlEditor.setValue(`SELECT *\nFROM ${tableName}\nLIMIT 50;`);
      await runSqlQuery({ source: 'manual' });
    },
  });

  refreshSchemaBtn.addEventListener('click', () => {
    refreshSchema().then(() => showToast('Schema refreshed.', 'info', 1800));
  });

  // Initial bootstrap load
  try {
    const [samplesRes] = await Promise.all([
      api.listSampleDatasets(),
      refreshSchema(),
      refreshHistory(),
    ]);

    appState.sampleDatasets = samplesRes.datasets || [];
    schemaExplorer.renderSampleDatasets();

    const defaultDs = appState.sampleDatasets.find((d) => d.key === 'ecommerce') || appState.sampleDatasets[0];
    if (defaultDs?.suggestedPrompts) {
      renderQuickPrompts(defaultDs.suggestedPrompts);
    }

    // Run an initial showcase query if ecommerce orders table exists
    if (appState.tables.some((t) => t.name === 'orders' && appState.tables.some((p) => p.name === 'products'))) {
      sqlEditor.setValue(
        `SELECT p.category,\n       COUNT(o.order_id) AS order_count,\n       ROUND(SUM(o.total_amount), 2) AS total_revenue\nFROM orders o\nJOIN products p ON o.product_id = p.product_id\nGROUP BY p.category\nORDER BY total_revenue DESC;`
      );
      await runSqlQuery({ source: 'manual' });
    }
  } catch (err) {
    showToast(`Initialization warning: ${err.message}`, 'error', 5000);
    await refreshHealth();
  }
}

document.addEventListener('DOMContentLoaded', initApp);
