import { redirect } from 'next/navigation';
import { ApiError, getSubmission } from '@/lib/api-client';
import { auth } from '@/lib/auth/server';
import type { SubmissionDetail } from '@/lib/schemas';

const FALLBACK_ERROR_MESSAGE = 'Could not load this review. Try again.';

export interface SubmissionPageData {
  displayName: string;
  submission: SubmissionDetail | null;
  error: string | null;
  notFound: boolean;
}

export async function loadSubmissionData(id: string): Promise<SubmissionPageData> {
  const [{ data: sessionData }, { data: tokenData }] = await Promise.all([
    auth.getSession(),
    auth.token(),
  ]);
  if (!sessionData?.session || !tokenData?.token) {
    redirect('/login');
  }

  const displayName = sessionData.user.name?.trim() || sessionData.user.email;

  try {
    const response = await getSubmission(id, tokenData.token);
    return { displayName, submission: response.data, error: null, notFound: false };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect('/login');
    }
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
      return { displayName, submission: null, error: null, notFound: true };
    }
    return {
      displayName,
      submission: null,
      error: error instanceof ApiError ? error.message : FALLBACK_ERROR_MESSAGE,
      notFound: false,
    };
  }
}
