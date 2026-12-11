import multer from 'multer';
import { config } from '../config/env.js';

const storage = multer.memoryStorage();

export const csvUpload = multer({
  storage,
  limits: {
    fileSize: config.maxCsvSizeBytes,
  },
  fileFilter: (_req, file, cb) => {
    const isCsvMime =
      file.mimetype === 'text/csv' ||
      file.mimetype === 'application/csv' ||
      file.mimetype === 'application/vnd.ms-excel' ||
      file.mimetype === 'text/plain';
    const hasCsvExt = /\.csv$/i.test(file.originalname || '');

    if (isCsvMime || hasCsvExt) {
      cb(null, true);
    } else {
      const err = new Error('Only .csv files are accepted.');
      err.statusCode = 400;
      cb(err, false);
    }
  },
});
