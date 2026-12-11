import { Router } from 'express';
import { csvUpload } from '../middleware/uploadMiddleware.js';
import { importCsvToTable } from '../services/csvImportService.js';

const router = Router();

router.post('/csv', csvUpload.single('file'), (req, res, next) => {
  try {
    if (!req.file) {
      const err = new Error('Please attach a CSV file using the "file" field.');
      err.statusCode = 400;
      throw err;
    }

    const tableName = req.body?.tableName;
    const replaceExisting = req.body?.replaceExisting !== 'false';

    const result = importCsvToTable({
      buffer: req.file.buffer,
      originalName: req.file.originalname,
      tableName,
      replaceExisting,
    });

    res.status(201).json({
      success: true,
      message: `Imported ${result.rowCount} rows into table "${result.tableName}".`,
      ...result,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
