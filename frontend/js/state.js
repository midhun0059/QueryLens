/**
 * Centralized application state for the SQL & Data Sandbox frontend.
 */
export const appState = {
  tables: [],
  sampleDatasets: [],
  activeDatasetKey: 'ecommerce',
  history: [],
  lastQueryResult: null,
  lastAiRecommendation: null,
  activeTab: 'table',
  geminiConfigured: false,
  theme: 'dark',
};
