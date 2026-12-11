import { Router } from 'express';
import {
  getQueryHistory,
  deleteHistoryItem,
  clearQueryHistory,
} from '../services/historyService.js';

const router = Router();

router.get('/', (req, res, next) => {
  try {
    const limit = req.query.limit ? Number(req.query.limit) : 50;
    const history = getQueryHistory(limit);
    res.json({ success: true, history });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', (req, res, next) => {
  try {
    const result = deleteHistoryItem(req.params.id);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.delete('/', (_req, res, next) => {
  try {
    const result = clearQueryHistory();
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

export default router;
