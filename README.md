# QueryLens AI — Interactive SQL & Data Sandbox with Natural Language-to-Chart

A full-stack interactive SQL sandbox and AI analytics dashboard built with **Node.js**, **Express**, **SQLite (`sql.js`)**, **Google Gemini AI**, **Chart.js**, and modular **HTML/CSS/JavaScript**.

## Features

1. **Responsive Analytics Dashboard** — Dark/light theme support, collapsible mobile schema drawer, sticky top metrics bar, and tabbed output workspace.
2. **Interactive SQL Query Editor** — Line numbers, `Ctrl/Cmd + Enter` execution shortcut, SQL formatting, clipboard copy, and clear error reporting.
3. **CSV File Upload** — Drag-and-drop or file-picker CSV import with automatic column sanitization and SQLite type inference (`INTEGER`, `REAL`, `TEXT`).
4. **Persistent SQLite Integration** — Real SQLite 3 database persisted to `backend/data/sandbox.sqlite` with live schema explorer, table preview, and safe table deletion.
5. **Natural Language-to-SQL (Gemini AI)** — Converts plain-English questions into validated read-only SQLite queries using live schema context and sample rows.
6. **Automatic Chart Generation (Chart.js)** — Automatically infers chart type (`bar`, `line`, `pie`, `doughnut`, `scatter`), X-axis, and numeric Y-axes (or applies Gemini's chart recommendation), plus PNG export.
7. **Query History** — Persists executed SQL and NL2SQL queries in SQLite (`_query_history`) with one-click replay and deletion.
8. **Built-in Sample Datasets** — Switch anytime between *E-Commerce Retail Analytics*, *SaaS Growth & MRR Metrics*, and *Global Workforce & Compensation*.

## Setup & Running Locally

### 1. Configure Backend Environment

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` and add your Google Gemini API key:

```env
PORT=3001
GEMINI_API_KEY=your_actual_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
```

### 2. Install Backend Dependencies & Start Server

```bash
cd backend
npm install
npm start
```

The backend initializes SQLite, seeds the default E-Commerce sample dataset if the database is empty, and serves both the API (`/api/*`) and the `frontend/` application at:

- **App & API:** `http://localhost:3001`

*(Optional)* You can also serve `frontend/` separately on another port (e.g., `npx serve frontend`); `frontend/js/api.js` automatically targets `http://localhost:3001/api` when running on a separate localhost port.

## API Overview

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check, table/row counts, Gemini config status |
| `GET` | `/api/schema` | Lists all user tables, columns, types, and row counts |
| `GET` | `/api/tables/:name/preview` | Returns preview rows for a specific table |
| `DELETE` | `/api/tables/:name` | Safely drops a user table |
| `POST` | `/api/query/execute` | Validates and executes read-only SQL, logs to history |
| `POST` | `/api/ai/nl-to-sql` | Converts natural language prompt into SQL + chart suggestion |
| `POST` | `/api/upload/csv` | Parses CSV upload and creates/replaces a SQLite table |
| `GET` | `/api/datasets/samples` | Lists built-in sample datasets |
| `POST` | `/api/datasets/samples/:key` | Loads a sample dataset into SQLite |
| `GET` | `/api/history` | Fetches recent query execution history |
| `DELETE` | `/api/history/:id` | Deletes a single history item |
| `DELETE` | `/api/history` | Clears all query history |
