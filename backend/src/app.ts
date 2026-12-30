import express from 'express';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { cors } from './middleware/cors.js';
import { accountRouter } from './routes/account.js';
import { healthRouter } from './routes/health.js';
import { submissionsRouter } from './routes/submissions.js';

export const app = express();

app.disable('x-powered-by');
app.use(cors);
app.use(healthRouter);
app.use('/api/v1/submissions', submissionsRouter);
app.use('/api/v1/account', accountRouter);
app.use(notFoundHandler);
app.use(errorHandler);
