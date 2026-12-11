import { Router } from 'express';
import { getDatabaseSchema } from '../db/schemaManager.js';
import { isGeminiConfigured } from '../services/geminiService.js';
import { config } from '../config/env.js';

const router = Router();

router.get('/', (_req, res) => {
  const tables = getDatabaseSchema();
  const totalRows = tables.reduce((sum, t) => sum + t.rowCount, 0);

  res.json({
    success: true,
    status: 'ok',
    database: 'sqlite',
    tableCount: tables.length,
    totalRows,
    geminiConfigured: isGeminiConfigured(),
    geminiModel: config.geminiModel,
    timestamp: new Date().toISOString(),
  });
});

export default router;
