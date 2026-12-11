import { config } from '../config/env.js';
import { getSchemaContextForAI } from '../db/schemaManager.js';
import { validateReadOnlyQuery } from '../utils/sqlValidator.js';

/**
 * Checks whether a Gemini API key is configured.
 */
export function isGeminiConfigured() {
  return Boolean(
    config.geminiApiKey &&
      config.geminiApiKey.trim() &&
      config.geminiApiKey.trim() !== 'your_gemini_api_key_here'
  );
}

/**
 * Safely extracts JSON from model output even if wrapped in markdown fences.
 * @param {string} rawText
 */
function parseModelJson(rawText) {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  return JSON.parse(cleaned);
}

/**
 * Converts a natural-language question into a validated SQLite query + Chart.js recommendation
 * using the Google Gemini API.
 * @param {string} prompt
 */
export async function generateSqlFromNaturalLanguage(prompt) {
  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    const err = new Error('Please enter a natural language question.');
    err.statusCode = 400;
    throw err;
  }

  if (!isGeminiConfigured()) {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add your Gemini API key to backend/.env and restart the server.'
    );
    err.statusCode = 503;
    throw err;
  }

  const schemaContext = getSchemaContextForAI();

  const systemInstruction = `You are a senior data engineer and SQLite SQL expert.
Convert the user's natural language question into a single valid, read-only SQLite SELECT (or WITH ... SELECT) query using ONLY the tables and columns in the provided schema.

Rules:
1. Output strictly valid JSON with this exact shape:
{
  "sql": "SELECT ...",
  "explanation": "1-2 concise sentences explaining what the query computes.",
  "chartRecommendation": {
    "shouldChart": true,
    "chartType": "bar" | "line" | "pie" | "doughnut" | "scatter",
    "xAxis": "column_name_or_null",
    "yAxes": ["numeric_column_name"],
    "title": "Short chart title"
  }
}
2. Use SQLite-compatible syntax (e.g., strftime, ROUND, COALESCE, LIMIT).
3. Never generate INSERT, UPDATE, DELETE, DROP, ALTER, CREATE, or multiple statements.
4. Always give aggregated expressions clear, readable aliases (e.g., total_revenue, order_count, avg_salary).
5. If the question asks for a trend over time/months/dates, prefer chartType "line" ordered chronologically.
6. If the question asks for proportions/share across <= 8 categories, prefer "doughnut" or "pie"; for comparisons/rankings, prefer "bar".
7. Only use exact column aliases returned by your SELECT clause in xAxis and yAxes.`;

  const userPrompt = `Database Schema:
${schemaContext}

User Question:
"${prompt.trim()}"`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.geminiModel
  )}:generateContent`;

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.geminiApiKey.trim(),
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
      signal: AbortSignal.timeout(25000),
    });
  } catch (networkErr) {
    const err = new Error(`Failed to reach Gemini API: ${networkErr.message}`);
    err.statusCode = 502;
    throw err;
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const apiMessage = payload?.error?.message || `Gemini API returned status ${response.status}`;
    const err = new Error(`Gemini API Error: ${apiMessage}`);
    err.statusCode = response.status >= 400 && response.status < 500 ? response.status : 502;
    throw err;
  }

  const candidateText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!candidateText) {
    const err = new Error('Gemini API returned an empty response.');
    err.statusCode = 502;
    throw err;
  }

  let parsed;
  try {
    parsed = parseModelJson(candidateText);
  } catch {
    const err = new Error('Gemini API returned invalid JSON. Please rephrase your question and try again.');
    err.statusCode = 502;
    throw err;
  }

  if (!parsed?.sql || typeof parsed.sql !== 'string') {
    const err = new Error('Gemini API did not produce a valid SQL query.');
    err.statusCode = 502;
    throw err;
  }

  const validation = validateReadOnlyQuery(parsed.sql);
  if (!validation.valid) {
    const err = new Error(`Generated SQL failed safety validation: ${validation.error}`);
    err.statusCode = 400;
    throw err;
  }

  const allowedChartTypes = new Set(['bar', 'line', 'pie', 'doughnut', 'scatter']);
  const rec = parsed.chartRecommendation || {};
  const chartType = allowedChartTypes.has(rec.chartType) ? rec.chartType : 'bar';

  return {
    sql: validation.normalizedSql,
    explanation: String(parsed.explanation || 'Query generated from your natural language prompt.'),
    chartRecommendation: {
      shouldChart: Boolean(rec.shouldChart ?? true),
      chartType,
      xAxis: typeof rec.xAxis === 'string' ? rec.xAxis : null,
      yAxes: Array.isArray(rec.yAxes) ? rec.yAxes.filter((y) => typeof y === 'string') : [],
      title: typeof rec.title === 'string' ? rec.title : 'Query Visualization',
    },
    model: config.geminiModel,
  };
}
