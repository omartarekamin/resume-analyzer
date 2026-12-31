import { z } from 'zod';

export const MAX_RESUME_BYTES = 20 * 1024 * 1024;
export const COMPANY_NAME_MAX_LENGTH = 120;
export const JOB_TITLE_MAX_LENGTH = 120;
export const JOB_DESCRIPTION_MIN_LENGTH = 20;
export const JOB_DESCRIPTION_MAX_LENGTH = 20_000;

export type NewAnalysisField = 'companyName' | 'jobTitle' | 'jobDescription' | 'resume';

export interface NewAnalysisValues {
  companyName: string;
  jobTitle: string;
  jobDescription: string;
}

export interface NewAnalysisFieldErrors {
  companyName?: string;
  jobTitle?: string;
  jobDescription?: string;
  resume?: string;
}

export type NewAnalysisValidation =
  | {
      success: true;
      data: NewAnalysisValues & { resume: File };
    }
  | {
      success: false;
      fieldErrors: NewAnalysisFieldErrors;
    };

const newAnalysisSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(1, 'Enter the company name.')
    .max(COMPANY_NAME_MAX_LENGTH, 'Company name must be 120 characters or fewer.'),
  jobTitle: z
    .string()
    .trim()
    .min(1, 'Enter the job title.')
    .max(JOB_TITLE_MAX_LENGTH, 'Job title must be 120 characters or fewer.'),
  jobDescription: z
    .string()
    .trim()
    .min(1, 'Enter the job description.')
    .min(JOB_DESCRIPTION_MIN_LENGTH, 'Job description must be at least 20 characters.')
    .max(JOB_DESCRIPTION_MAX_LENGTH, 'Job description must be 20,000 characters or fewer.'),
});

export function validateResumeFile(file: File | null): string | undefined {
  if (!file) {
    return 'Choose a PDF or .docx resume.';
  }

  const fileName = file.name.toLowerCase();
  const hasAcceptedExtension = fileName.endsWith('.pdf') || fileName.endsWith('.docx');
  if (!hasAcceptedExtension) {
    return 'Upload a PDF or .docx resume.';
  }

  if (file.size > MAX_RESUME_BYTES) {
    return 'Resume must be 20 MB or smaller.';
  }

  return undefined;
}

export function validateNewAnalysis(
  values: NewAnalysisValues,
  resume: File | null,
): NewAnalysisValidation {
  const parsed = newAnalysisSchema.safeParse(values);
  const fieldErrors: NewAnalysisFieldErrors = {};

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (
        (field === 'companyName' || field === 'jobTitle' || field === 'jobDescription') &&
        !fieldErrors[field]
      ) {
        fieldErrors[field] = issue.message;
      }
    }
  }

  const resumeError = validateResumeFile(resume);
  if (resumeError) {
    fieldErrors.resume = resumeError;
  }

  if (!parsed.success || !resume || Object.keys(fieldErrors).length > 0) {
    return { success: false, fieldErrors };
  }

  return {
    success: true,
    data: {
      companyName: parsed.data.companyName,
      jobTitle: parsed.data.jobTitle,
      jobDescription: parsed.data.jobDescription,
      resume,
    },
  };
}
