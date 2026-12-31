import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getDocumentProxy: vi.fn(),
  extractText: vi.fn(),
  extractRawText: vi.fn(),
}));

vi.mock('unpdf', () => ({
  getDocumentProxy: mocks.getDocumentProxy,
  extractText: mocks.extractText,
}));

vi.mock('mammoth', () => ({
  default: {
    extractRawText: mocks.extractRawText,
  },
}));

import {
  DOCX_MIME_TYPE,
  extractResumeText,
  MAX_RESUME_BYTES,
  PDF_MIME_TYPE,
  validateResumeFile,
} from './resume.js';

const ENGLISH_RESUME =
  'Jordan Lee is a senior frontend engineer with React and TypeScript experience.';

function docxBytes(entry = 'word/document.xml'): Uint8Array {
  return new Uint8Array(Buffer.from(`PK\x03\x04archive-entry:${entry}`, 'latin1'));
}

function pdfBytes(): Uint8Array {
  return new Uint8Array(Buffer.from('%PDF-1.7 resume bytes', 'latin1'));
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('validateResumeFile', () => {
  it('accepts a PDF with a matching name, MIME type and signature', () => {
    expect(
      validateResumeFile({
        bytes: pdfBytes(),
        fileName: 'Jordan-Lee.PDF',
        mimeType: PDF_MIME_TYPE,
      }),
    ).toEqual({ extension: 'pdf', mimeType: PDF_MIME_TYPE });
  });

  it('accepts a docx archive that contains word/document.xml', () => {
    expect(
      validateResumeFile({
        bytes: docxBytes(),
        fileName: 'resume.docx',
        mimeType: `${DOCX_MIME_TYPE}; charset=binary`,
      }),
    ).toEqual({ extension: 'docx', mimeType: DOCX_MIME_TYPE });
  });

  it('rejects unsupported extensions, MIME mismatches and bad signatures', () => {
    const cases = [
      { bytes: pdfBytes(), fileName: 'resume.doc', mimeType: 'application/msword' },
      { bytes: pdfBytes(), fileName: 'resume.pdf', mimeType: DOCX_MIME_TYPE },
      {
        bytes: new Uint8Array(Buffer.from('not a pdf', 'latin1')),
        fileName: 'resume.pdf',
        mimeType: PDF_MIME_TYPE,
      },
      { bytes: docxBytes('other/file.xml'), fileName: 'resume.docx', mimeType: DOCX_MIME_TYPE },
      {
        bytes: new Uint8Array(Buffer.from('PK\x03\x04', 'latin1')),
        fileName: 'resume.docx',
        mimeType: DOCX_MIME_TYPE,
      },
    ];

    for (const input of cases) {
      expect(() => validateResumeFile(input)).toThrowError(
        expect.objectContaining({ status: 422, code: 'UNSUPPORTED_FILE' }),
      );
    }
  });

  it('rejects files over 20 MB', () => {
    const bytes = new Uint8Array(MAX_RESUME_BYTES + 1);
    bytes.set(Buffer.from('%PDF-', 'latin1'));

    expect(() =>
      validateResumeFile({ bytes, fileName: 'resume.pdf', mimeType: PDF_MIME_TYPE }),
    ).toThrowError(expect.objectContaining({ status: 413, code: 'FILE_TOO_LARGE' }));
  });
});

describe('extractResumeText', () => {
  it('extracts and normalizes PDF and docx text', async () => {
    const pdf = { numPages: 1 };
    mocks.getDocumentProxy.mockResolvedValue(pdf);
    mocks.extractText.mockResolvedValue({ text: `  ${ENGLISH_RESUME}\n\n  Skills ` });

    await expect(extractResumeText(pdfBytes(), PDF_MIME_TYPE)).resolves.toBe(
      `${ENGLISH_RESUME} Skills`,
    );
    expect(mocks.extractText).toHaveBeenCalledWith(pdf, { mergePages: true });

    mocks.extractRawText.mockResolvedValue({ value: `\n ${ENGLISH_RESUME}\t ` });
    await expect(extractResumeText(docxBytes(), DOCX_MIME_TYPE)).resolves.toBe(ENGLISH_RESUME);
  });

  it('rejects unreadable or scanned resumes without text', async () => {
    mocks.getDocumentProxy.mockResolvedValue({});
    mocks.extractText.mockResolvedValue({ text: '  \n ' });

    await expect(extractResumeText(pdfBytes(), PDF_MIME_TYPE)).rejects.toMatchObject({
      status: 422,
      code: 'UNREADABLE_RESUME',
    });
  });

  it('maps extraction library errors to an unreadable resume', async () => {
    mocks.getDocumentProxy.mockRejectedValue(new Error('corrupt pdf'));

    await expect(extractResumeText(pdfBytes(), PDF_MIME_TYPE)).rejects.toMatchObject({
      status: 422,
      code: 'UNREADABLE_RESUME',
    });
  });

  it('rejects non-English text and resumes over 50,000 characters', async () => {
    mocks.getDocumentProxy.mockResolvedValue({});
    mocks.extractText.mockResolvedValue({
      text: 'مهندس واجهات أمامية بخبرة في تطوير تطبيقات الويب الحديثة',
    });
    await expect(extractResumeText(pdfBytes(), PDF_MIME_TYPE)).rejects.toMatchObject({
      status: 422,
      code: 'NON_ENGLISH_RESUME',
    });

    mocks.extractText.mockResolvedValue({ text: 'a'.repeat(50_001) });
    await expect(extractResumeText(pdfBytes(), PDF_MIME_TYPE)).rejects.toMatchObject({
      status: 422,
      code: 'RESUME_TOO_LONG',
    });
  });
});
