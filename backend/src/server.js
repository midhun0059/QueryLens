import { config } from './config/env.js';
import { initDatabase } from './db/sqliteClient.js';
import { seedDefaultDatasetIfEmpty } from './db/sampleDatasets.js';
import { createApp } from './app.js';

async function bootstrap() {
  try {
    await initDatabase();
    seedDefaultDatasetIfEmpty();

    const app = createApp();
    app.listen(config.port, () => {
      console.log(`SQL & Data Sandbox API running at http://localhost:${config.port}`);
      console.log(`SQLite storage: ${config.dbPath}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

bootstrap();
