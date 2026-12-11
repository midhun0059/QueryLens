import { Router } from 'express';
import { listSampleDatasets, loadSampleDataset } from '../db/sampleDatasets.js';

const router = Router();

router.get('/samples', (_req, res, next) => {
  try {
    const datasets = listSampleDatasets();
    res.json({ success: true, datasets });
  } catch (err) {
    next(err);
  }
});

router.post('/samples/:key', (req, res, next) => {
  try {
    const dataset = loadSampleDataset(req.params.key);
    res.json({
      success: true,
      message: `Loaded "${dataset.name}" sample dataset.`,
      dataset,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
