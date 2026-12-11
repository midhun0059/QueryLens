import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(backendRoot, '.env') });

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const config = {
  port: parsePositiveInt(process.env.PORT, 3001),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  backendRoot,
  frontendDir: path.resolve(backendRoot, '../frontend'),
  dbPath: path.resolve(backendRoot, process.env.DB_PATH || './data/sandbox.sqlite'),
  uploadsDir: path.resolve(backendRoot, './uploads'),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  maxQueryRows: parsePositiveInt(process.env.MAX_QUERY_ROWS, 1000),
  maxCsvSizeBytes: parsePositiveInt(process.env.MAX_CSV_SIZE_MB, 10) * 1024 * 1024,
};
