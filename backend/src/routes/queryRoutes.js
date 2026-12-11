import { Router } from 'express';
import { executeSqlQuery } from '../services/queryService.js';

const router = Router();

router.post('/execute', (req, res, next) => {
  try {
    const { sql, source = 'manual', naturalLanguagePrompt = null } = req.body || {};
    const result = executeSqlQuery({ sql, source, naturalLanguagePrompt });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

export default router;
