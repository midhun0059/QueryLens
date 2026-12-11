import { Router } from 'express';
import { generateSqlFromNaturalLanguage, isGeminiConfigured } from '../services/geminiService.js';
import { executeSqlQuery } from '../services/queryService.js';

const router = Router();

router.get('/status', (_req, res) => {
  res.json({
    success: true,
    configured: isGeminiConfigured(),
  });
});

router.post('/nl-to-sql', async (req, res, next) => {
  try {
    const { prompt, execute = false } = req.body || {};
    const aiResult = await generateSqlFromNaturalLanguage(prompt);

    if (!execute) {
      return res.json({
        success: true,
        ...aiResult,
      });
    }

    const queryResult = executeSqlQuery({
      sql: aiResult.sql,
      source: 'nl2sql',
      naturalLanguagePrompt: prompt.trim(),
    });

    return res.json({
      success: true,
      ...aiResult,
      queryResult,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
