import type { Request, Response } from 'express';
import { AppError } from '../lib/app-error.js';
import {
  createSubmissionFieldsSchema,
  listSubmissionsQuerySchema,
  submissionIdParamsSchema,
} from '../schemas/submissions.js';
import {
  analyzeSubmissionForUser,
  createSubmissionForUser,
  deleteSubmissionForUser,
  getSubmissionFileForUser,
  getSubmissionForUser,
  listSubmissionsForUser,
} from '../services/submissions.js';

function requireUserId(res: Response): string {
  const userId: unknown = res.locals.userId;
  if (typeof userId !== 'string' || userId.length === 0) {
    throw new AppError(401, 'UNAUTHORIZED', 'Log in to continue.');
  }
  return userId;
}

function buildContentDisposition(fileName: string): string {
  const safeFileName = fileName.replace(/[\r\n"\\]/g, '_');
  return `inline; filename="${safeFileName}"`;
}

export async function listSubmissions(req: Request, res: Response): Promise<void> {
  const query = listSubmissionsQuerySchema.parse(req.query);
  const userId = requireUserId(res);

  const data = await listSubmissionsForUser(userId, query);
  res.json({ data });
}

export async function createSubmission(req: Request, res: Response): Promise<void> {
  const userId = requireUserId(res);
  const fields = createSubmissionFieldsSchema.parse(req.body);
  if (!req.file) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Choose a PDF or .docx resume.');
  }

  const data = await createSubmissionForUser(userId, {
    ...fields,
    resume: {
      bytes: req.file.buffer,
      fileName: req.file.originalname,
      mimeType: req.file.mimetype,
    },
  });
  res.status(201).json({ data });
}

export async function analyzeSubmission(req: Request, res: Response): Promise<void> {
  const params = submissionIdParamsSchema.parse(req.params);
  const userId = requireUserId(res);

  const data = await analyzeSubmissionForUser(userId, params.id);
  res.json({ data });
}

export async function getSubmission(req: Request, res: Response): Promise<void> {
  const params = submissionIdParamsSchema.parse(req.params);
  const userId = requireUserId(res);

  const data = await getSubmissionForUser(userId, params.id);
  res.json({ data });
}

export async function deleteSubmission(req: Request, res: Response): Promise<void> {
  const params = submissionIdParamsSchema.parse(req.params);
  const userId = requireUserId(res);

  await deleteSubmissionForUser(userId, params.id);
  res.json({ data: { id: params.id } });
}

export async function getSubmissionFile(req: Request, res: Response): Promise<void> {
  const params = submissionIdParamsSchema.parse(req.params);
  const userId = requireUserId(res);

  const file = await getSubmissionFileForUser(userId, params.id);
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Content-Disposition', buildContentDisposition(file.fileName));
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(200).send(Buffer.from(file.bytes));
}
