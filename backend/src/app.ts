import express from 'express';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { cors } from './middleware/cors.js';
import { accountRouter } from './routes/account.js';
import { healthRouter } from './routes/health.js';
import { submissionsRouter } from './routes/submissions.js';

export const app = express();

app.disable('x-powered-by');
// Render terminates TLS at one proxy hop. Trusting exactly one hop makes req.ip
// the client address for the per-IP upload limit without accepting spoofed chains.
app.set('trust proxy', 1);
app.use(cors);
app.use(healthRouter);
app.use('/api/v1/submissions', submissionsRouter);
app.use('/api/v1/account', accountRouter);
app.use(notFoundHandler);
app.use(errorHandler);
