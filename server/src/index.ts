import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './lib/env.js';
import { connectDB } from './lib/db.js';
import { errorMiddleware } from './middleware/error.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { treeRouter } from './routes/tree.js';
import { subjectsRouter } from './routes/subjects.js';
import { unitsRouter } from './routes/units.js';
import { topicsRouter } from './routes/topics.js';
import { settingsRouter } from './routes/settings.js';
import { pagesRouter } from './routes/pages.js';
import { qaRouter } from './routes/qa.js';
import { uploadsRouter } from './routes/uploads.js';
import { sharesRouter } from './routes/shares.js';
import { sharedRouter } from './routes/shared.js';
import { searchRouter } from './routes/search.js';
import { trashRouter } from './routes/trash.js';
import { calendarRouter } from './routes/calendar.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'same-site' },
    }),
  );
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(cookieParser());

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/tree', treeRouter);
  app.use('/api/subjects', subjectsRouter);
  app.use('/api/units', unitsRouter);
  app.use('/api/topics', topicsRouter);
  app.use('/api/topics', pagesRouter);
  app.use('/api/topics', qaRouter);
  app.use('/api/uploads', uploadsRouter);
  app.use('/api/shares', sharesRouter);
  app.use('/api/shared', sharedRouter);
  app.use('/api/search', searchRouter);
  app.use('/api/trash', trashRouter);
  app.use('/api/calendar', calendarRouter);
  app.use('/api/settings', settingsRouter);

  app.use(errorMiddleware);
  return app;
}

async function start() {
  await connectDB();
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`InkBook server listening on http://localhost:${env.PORT}`);
  });
}

if (env.NODE_ENV !== 'test') {
  start().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
