import fs from 'fs';
import express from 'express';
import cors from 'cors';
import { config } from './config/env.js';
import healthRoutes from './routes/healthRoutes.js';
import schemaRoutes from './routes/schemaRoutes.js';
import queryRoutes from './routes/queryRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import datasetRoutes from './routes/datasetRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import historyRoutes from './routes/historyRoutes.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: config.corsOrigin === '*' ? '*' : config.corsOrigin.split(',').map((s) => s.trim()),
    })
  );
  app.use(express.json({ limit: '2mb' }));

  // API Routes
  app.use('/api/health', healthRoutes);
  app.use('/api', schemaRoutes);
  app.use('/api/query', queryRoutes);
  app.use('/api/upload', uploadRoutes);
  app.use('/api/datasets', datasetRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/history', historyRoutes);

  // Serve frontend static files when present (single-server convenience)
  if (fs.existsSync(config.frontendDir)) {
    app.use(express.static(config.frontendDir));
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      res.sendFile('index.html', { root: config.frontendDir });
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
