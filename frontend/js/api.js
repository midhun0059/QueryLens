/**
 * REST API client for the SQL & Data Sandbox backend.
 * Works both when served directly by Express (same origin) and when hosted on a static dev server.
 */
const resolveApiBase = () => {
  if (window.APP_CONFIG?.API_BASE_URL) {
    return window.APP_CONFIG.API_BASE_URL.replace(/\/$/, '');
  }
  const { protocol, hostname, port } = window.location;
  if (protocol === 'file:' || (port && port !== '3001' && hostname === 'localhost')) {
    return 'http://localhost:3001/api';
  }
  return '/api';
};

const API_BASE = resolveApiBase();

async function request(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = isFormData
    ? { ...(options.headers || {}) }
    : { 'Content-Type': 'application/json', ...(options.headers || {}) };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success === false) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export const api = {
  getHealth: () => request('/health'),
  getSchema: () => request('/schema'),
  previewTable: (tableName, limit = 50) =>
    request(`/tables/${encodeURIComponent(tableName)}/preview?limit=${limit}`),
  dropTable: (tableName) =>
    request(`/tables/${encodeURIComponent(tableName)}`, { method: 'DELETE' }),

  executeQuery: (payload) =>
    request('/query/execute', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  generateSql: (prompt, execute = false) =>
    request('/ai/nl-to-sql', {
      method: 'POST',
      body: JSON.stringify({ prompt, execute }),
    }),

  uploadCsv: (formData) =>
    request('/upload/csv', {
      method: 'POST',
      body: formData,
    }),

  listSampleDatasets: () => request('/datasets/samples'),
  loadSampleDataset: (key) =>
    request(`/datasets/samples/${encodeURIComponent(key)}`, { method: 'POST' }),

  getHistory: (limit = 50) => request(`/history?limit=${limit}`),
  deleteHistoryItem: (id) => request(`/history/${id}`, { method: 'DELETE' }),
  clearHistory: () => request('/history', { method: 'DELETE' }),
};
