import { Router } from 'express';
import {
  getDatabaseSchema,
  getTablePreview,
  dropUserTable,
} from '../db/schemaManager.js';

const router = Router();

router.get('/schema', (_req, res, next) => {
  try {
    const tables = getDatabaseSchema();
    res.json({ success: true, tables });
  } catch (err) {
    next(err);
  }
});

router.get('/tables/:name/preview', (req, res, next) => {
  try {
    const { name } = req.params;
    const limit = req.query.limit ? Number(req.query.limit) : 50;
    const result = getTablePreview(name, limit);
    res.json({
      success: true,
      tableName: name,
      columns: result.columns,
      rows: result.rows,
      rowCount: result.rows.length,
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/tables/:name', (req, res, next) => {
  try {
    const { name } = req.params;
    const result = dropUserTable(name);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

export default router;
