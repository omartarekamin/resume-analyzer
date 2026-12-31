import { Buffer } from 'node:buffer';
import mammoth from 'mammoth';
import { extractText, getDocumentProxy } from 'unpdf';
import { AppError } from '../lib/app-error.js';

export const MAX_RESUME_BYTES = 20 * 1024 * 1024;
export const MAX_RESUME_TEXT_LENGTH = 50_000;

export const PDF_MIME_TYPE = 'application/pdf';
export const DOCX_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export type ResumeMimeType = typeof PDF_MIME_TYPE | typeof DOCX_MIME_TYPE;
export type ResumeExtension = 'pdf' | 'docx';

export interface ResumeFileInput {
  bytes: Uint8Array;
  fileName: string;
  mimeType: string;
}

export interface ValidatedResumeFile {
  extension: ResumeExtension;
  mimeType: ResumeMimeType;
}

const UNSUPPORTED_FILE_MESSAGE = 'Upload a PDF or .docx resume.';
const UNREADABLE_RESUME_MESSAGE =
  'No readable text was found in this resume. Upload a text-based PDF or .docx file.';
const NON_ENGLISH_RESUME_MESSAGE = 'Only English resumes are supported.';
const RESUME_TOO_LONG_MESSAGE = 'Resume text must be 50,000 characters or fewer.';

const DOCX_ENTRY = Buffer.from('word/document.xml', 'utf8');

function hasPdfSignature(bytes: Uint8Array): boolean {
  return Buffer.from(bytes.subarray(0, 5)).toString('latin1') === '%PDF-';
}

function hasDocxSignature(bytes: Uint8Array): boolean {
  if (
    bytes.length < 4 ||
    bytes[0] !== 0x50 ||
    bytes[1] !== 0x4b ||
    bytes[2] !== 0x03 ||
    bytes[3] !== 0x04
  ) {
    return false;
  }
  return Buffer.from(bytes).includes(DOCX_ENTRY);
}

function detectExtension(fileName: string): ResumeExtension | null {
  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith('.pdf')) {
    return 'pdf';
  }
  if (lowerName.endsWith('.docx')) {
    return 'docx';
  }
  return null;
}

function expectedMimeType(extension: ResumeExtension): ResumeMimeType {
  return extension === 'pdf' ? PDF_MIME_TYPE : DOCX_MIME_TYPE;
}

function normalizeMimeType(mimeType: string): string {
  const [type] = mimeType.split(';');
  return (type ?? '').trim().toLowerCase();
}

export function validateResumeFile(input: ResumeFileInput): ValidatedResumeFile {
  if (input.bytes.byteLength > MAX_RESUME_BYTES) {
    throw new AppError(413, 'FILE_TOO_LARGE', 'Resume must be 20 MB or smaller.');
  }

  const extension = detectExtension(input.fileName);
  if (!extension) {
    throw new AppError(422, 'UNSUPPORTED_FILE', UNSUPPORTED_FILE_MESSAGE);
  }

  const mimeType = expectedMimeType(extension);
  if (normalizeMimeType(input.mimeType) !== mimeType) {
    throw new AppError(422, 'UNSUPPORTED_FILE', UNSUPPORTED_FILE_MESSAGE);
  }

  const signatureValid =
    extension === 'pdf' ? hasPdfSignature(input.bytes) : hasDocxSignature(input.bytes);
  if (!signatureValid) {
    throw new AppError(422, 'UNSUPPORTED_FILE', UNSUPPORTED_FILE_MESSAGE);
  }

  return { extension, mimeType };
}

async function readPdfText(bytes: Uint8Array): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const { text } = await extractText(pdf, { mergePages: true });
  return text;
}

async function readDocxText(bytes: Uint8Array): Promise<string> {
  const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
  return result.value;
}

async function extractRawText(bytes: Uint8Array, mimeType: ResumeMimeType): Promise<string> {
  try {
    return mimeType === PDF_MIME_TYPE ? await readPdfText(bytes) : await readDocxText(bytes);
  } catch {
    throw new AppError(422, 'UNREADABLE_RESUME', UNREADABLE_RESUME_MESSAGE);
  }
}

function isMeaningfulText(text: string): boolean {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  return text.length >= 20 && letters >= 10;
}

function isEnglishText(text: string): boolean {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) {
    return false;
  }
  const latinLetters = text.match(/\p{Script=Latin}/gu) ?? [];
  return latinLetters.length / letters.length >= 0.7;
}

export async function extractResumeText(
  bytes: Uint8Array,
  mimeType: ResumeMimeType,
): Promise<string> {
  const rawText = await extractRawText(bytes, mimeType);
  const normalized = rawText.replace(/\s+/g, ' ').trim();

  if (!isMeaningfulText(normalized)) {
    throw new AppError(422, 'UNREADABLE_RESUME', UNREADABLE_RESUME_MESSAGE);
  }
  if (!isEnglishText(normalized)) {
    throw new AppError(422, 'NON_ENGLISH_RESUME', NON_ENGLISH_RESUME_MESSAGE);
  }
  if (normalized.length > MAX_RESUME_TEXT_LENGTH) {
    throw new AppError(422, 'RESUME_TOO_LONG', RESUME_TOO_LONG_MESSAGE);
  }

  return normalized;
}
